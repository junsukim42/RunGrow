-- 1. Internal aggregation helpers (private schema, never exposed via Data API)
create or replace function private.refresh_weekly_stats(
  p_user_id uuid,
  p_week_start date
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count int;
  v_dist int;
  v_moving int;
begin
  select
    count(*)::int,
    coalesce(sum(distance_m), 0)::int,
    coalesce(sum(moving_sec), 0)::int
  into v_count, v_dist, v_moving
  from public.runs
  where user_id = p_user_id
    and deleted_at is null
    and date_trunc('week', started_at at time zone 'Asia/Seoul')::date = p_week_start;

  if v_count = 0 then
    delete from public.weekly_stats
    where user_id = p_user_id and week_start = p_week_start;
  else
    insert into public.weekly_stats (user_id, week_start, run_count, distance_m, moving_sec)
    values (p_user_id, p_week_start, v_count, v_dist, v_moving)
    on conflict (user_id, week_start) do update
      set run_count = excluded.run_count,
          distance_m = excluded.distance_m,
          moving_sec = excluded.moving_sec;
  end if;
end;
$$;

create or replace function private.refresh_personal_bests(
  p_user_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  with distances(distance_km) as (
    values (1), (5), (10)
  ),
  full_laps as (
    select
      r.id as run_id,
      r.started_at,
      l.duration_sec,
      row_number() over (partition by r.id order by l.lap_no asc) as rn
    from public.runs r
    join public.run_laps l on l.run_id = r.id
    where r.user_id = p_user_id
      and r.deleted_at is null
      and l.distance_m >= 1000
      and l.duration_sec > 0
  ),
  lap_candidates as (
    select
      1 as distance_km,
      fl.run_id,
      fl.started_at,
      min(fl.duration_sec)::int as best_sec
    from full_laps fl
    group by fl.run_id, fl.started_at
    union all
    select
      5 as distance_km,
      fl.run_id,
      fl.started_at,
      sum(fl.duration_sec)::int as best_sec
    from full_laps fl
    where fl.rn <= 5
    group by fl.run_id, fl.started_at
    having count(*) = 5
    union all
    select
      10 as distance_km,
      fl.run_id,
      fl.started_at,
      sum(fl.duration_sec)::int as best_sec
    from full_laps fl
    where fl.rn <= 10
    group by fl.run_id, fl.started_at
    having count(*) = 10
  ),
  fallback_candidates as (
    select
      d.distance_km,
      r.id as run_id,
      r.started_at,
      greatest(1, round((r.moving_sec::numeric * (d.distance_km * 1000)) / r.distance_m)::int) as best_sec
    from public.runs r
    cross join distances d
    where r.user_id = p_user_id
      and r.deleted_at is null
      and r.distance_m >= d.distance_km * 1000
      and r.moving_sec > 0
      and not exists (
        select 1 from lap_candidates lc
        where lc.run_id = r.id and lc.distance_km = d.distance_km
      )
  ),
  all_candidates as (
    select * from lap_candidates
    union all
    select * from fallback_candidates
  ),
  winners as (
    select distinct on (distance_km)
      distance_km,
      run_id,
      started_at,
      best_sec
    from all_candidates
    where best_sec > 0
    order by distance_km, best_sec asc, started_at asc
  )
  insert into public.personal_bests (user_id, distance_km, best_sec, run_id, achieved_at, updated_at)
  select p_user_id, w.distance_km, w.best_sec, w.run_id, w.started_at, now()
  from winners w
  on conflict (user_id, distance_km) do update
    set best_sec = excluded.best_sec,
        run_id = excluded.run_id,
        achieved_at = excluded.achieved_at,
        updated_at = now();

  delete from public.personal_bests pb
  where pb.user_id = p_user_id
    and not exists (
      select 1
      from public.runs r
      where r.user_id = p_user_id
        and r.deleted_at is null
        and (
          (r.distance_m >= pb.distance_km * 1000 and r.moving_sec > 0)
          or (
            select count(*) from public.run_laps l
            where l.run_id = r.id and l.distance_m >= 1000 and l.duration_sec > 0
          ) >= pb.distance_km
        )
    );
end;
$$;

-- 2. Public RPC: upsert_run (idempotent single-transaction upsert for run + laps + route)
create or replace function public.upsert_run(
  run jsonb,
  laps jsonb default '[]'::jsonb,
  route jsonb default '[]'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_run_id uuid;
  v_started_at timestamptz;
  v_ended_at timestamptz;
  v_moving_sec int;
  v_distance_m int;
  v_avg_pace int;
  v_calories int;
  v_kind text;
  v_source text;
  v_updated_at timestamptz;
  v_deleted_at timestamptz;
  v_route extensions.geography(LineString, 4326);
  v_existing record;
  v_new_week date;
  v_old_week date;
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if run is null or jsonb_typeof(run) <> 'object' then
    raise exception 'run payload must be a JSON object' using errcode = '22023';
  end if;

  v_run_id := (run ->> 'id')::uuid;
  v_started_at := coalesce(run ->> 'startedAt', run ->> 'started_at')::timestamptz;
  v_ended_at := coalesce(run ->> 'endedAt', run ->> 'ended_at')::timestamptz;
  v_moving_sec := coalesce(run ->> 'movingSec', run ->> 'moving_sec')::int;
  v_distance_m := coalesce(run ->> 'distanceM', run ->> 'distance_m')::int;
  v_avg_pace := coalesce(run ->> 'avgPaceSecKm', run ->> 'avg_pace_sec_km')::int;
  v_calories := nullif(run ->> 'calories', '')::int;
  v_kind := coalesce(nullif(run ->> 'kind', ''), 'solo');
  v_source := coalesce(nullif(run ->> 'source', ''), 'web');
  v_updated_at := coalesce(
    nullif(coalesce(run ->> 'updatedAt', run ->> 'updated_at'), '')::timestamptz,
    now()
  );
  v_deleted_at := nullif(coalesce(run ->> 'deletedAt', run ->> 'deleted_at'), '')::timestamptz;

  insert into public.profiles (id, nickname)
  values (v_uid, '러너_' || substr(replace(v_uid::text, '-', ''), 1, 4))
  on conflict (id) do nothing;

  select user_id, updated_at, deleted_at, started_at
  into v_existing
  from public.runs
  where id = v_run_id;

  if found then
    if v_existing.user_id <> v_uid then
      raise exception 'Forbidden: run belongs to another user' using errcode = '42501';
    end if;

    if v_existing.deleted_at is not null and v_deleted_at is null then
      return jsonb_build_object('id', v_run_id, 'status', 'ignored_deleted');
    end if;

    if v_deleted_at is null and v_existing.updated_at > v_updated_at then
      return jsonb_build_object('id', v_run_id, 'status', 'ignored_stale');
    end if;

    v_old_week := date_trunc('week', v_existing.started_at at time zone 'Asia/Seoul')::date;
  end if;

  if route is not null
     and jsonb_typeof(route) = 'array'
     and jsonb_array_length(route) >= 2 then
    select extensions.ST_SetSRID(
      extensions.ST_MakeLine(
        extensions.ST_MakePoint((pt ->> 0)::double precision, (pt ->> 1)::double precision)
        order by ord
      ),
      4326
    )::extensions.geography
    into v_route
    from jsonb_array_elements(route) with ordinality as t(pt, ord);
  else
    v_route := null;
  end if;

  insert into public.runs (
    id, user_id, started_at, ended_at, moving_sec, distance_m,
    avg_pace_sec_km, calories, kind, route, source, updated_at, deleted_at
  )
  values (
    v_run_id, v_uid, v_started_at, v_ended_at, v_moving_sec, v_distance_m,
    v_avg_pace, v_calories, v_kind, v_route, v_source, v_updated_at, v_deleted_at
  )
  on conflict (id) do update
    set started_at = excluded.started_at,
        ended_at = excluded.ended_at,
        moving_sec = excluded.moving_sec,
        distance_m = excluded.distance_m,
        avg_pace_sec_km = excluded.avg_pace_sec_km,
        calories = excluded.calories,
        kind = excluded.kind,
        route = coalesce(excluded.route, public.runs.route),
        source = excluded.source,
        updated_at = greatest(public.runs.updated_at, excluded.updated_at),
        deleted_at = coalesce(public.runs.deleted_at, excluded.deleted_at);

  delete from public.run_laps where run_id = v_run_id;

  if laps is not null and jsonb_typeof(laps) = 'array' and jsonb_array_length(laps) > 0 then
    insert into public.run_laps (run_id, lap_no, distance_m, duration_sec)
    select
      v_run_id,
      coalesce(elem ->> 'lapNo', elem ->> 'lap_no')::int,
      coalesce(elem ->> 'distanceM', elem ->> 'distance_m')::int,
      coalesce(elem ->> 'durationSec', elem ->> 'duration_sec')::int
    from jsonb_array_elements(laps) as elem
    on conflict (run_id, lap_no) do update
      set distance_m = excluded.distance_m,
          duration_sec = excluded.duration_sec;
  end if;

  v_new_week := date_trunc('week', v_started_at at time zone 'Asia/Seoul')::date;
  perform private.refresh_weekly_stats(v_uid, v_new_week);
  if v_old_week is not null and v_old_week <> v_new_week then
    perform private.refresh_weekly_stats(v_uid, v_old_week);
  end if;
  perform private.refresh_personal_bests(v_uid);

  return jsonb_build_object('id', v_run_id, 'status', 'upserted');
end;
$$;

revoke all on function public.upsert_run(jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.upsert_run(jsonb, jsonb, jsonb) to authenticated;

-- 3. Public RPC: monthly_stats (SECURITY INVOKER — RLS enforces caller ownership)
create or replace function public.monthly_stats(
  p_from date default null
)
returns table (
  month_start date,
  run_count int,
  distance_m int,
  moving_sec int,
  avg_pace_sec_km int
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    date_trunc('month', r.started_at at time zone 'Asia/Seoul')::date as month_start,
    count(*)::int as run_count,
    coalesce(sum(r.distance_m), 0)::int as distance_m,
    coalesce(sum(r.moving_sec), 0)::int as moving_sec,
    case
      when coalesce(sum(r.distance_m), 0) > 0
      then round((sum(r.moving_sec)::numeric / sum(r.distance_m)) * 1000)::int
      else 0
    end as avg_pace_sec_km
  from public.runs r
  where r.deleted_at is null
    and (p_from is null or (r.started_at at time zone 'Asia/Seoul')::date >= p_from)
  group by 1
  order by 1 desc;
$$;

revoke all on function public.monthly_stats(date) from public, anon;
grant execute on function public.monthly_stats(date) to authenticated;

-- 4. Public RPC: list_runs_since (SECURITY INVOKER — returns GeoJSON coordinates + laps cleanly for sync)
create or replace function public.list_runs_since(
  p_since timestamptz default null,
  p_limit int default 100
)
returns table (
  id uuid,
  started_at timestamptz,
  ended_at timestamptz,
  moving_sec int,
  distance_m int,
  avg_pace_sec_km int,
  calories int,
  kind text,
  source text,
  raw_points_path text,
  updated_at timestamptz,
  deleted_at timestamptz,
  route jsonb,
  laps jsonb
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    r.id,
    r.started_at,
    r.ended_at,
    r.moving_sec,
    r.distance_m,
    r.avg_pace_sec_km,
    r.calories,
    r.kind,
    r.source,
    r.raw_points_path,
    r.updated_at,
    r.deleted_at,
    coalesce(
      (extensions.ST_AsGeoJSON(r.route)::jsonb -> 'coordinates'),
      '[]'::jsonb
    ) as route,
    coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'lapNo', l.lap_no,
            'distanceM', l.distance_m,
            'durationSec', l.duration_sec
          )
          order by l.lap_no asc
        )
        from public.run_laps l
        where l.run_id = r.id
      ),
      '[]'::jsonb
    ) as laps
  from public.runs r
  where (p_since is null or r.updated_at > p_since)
  order by r.started_at desc
  limit least(greatest(coalesce(p_limit, 100), 1), 200);
$$;

revoke all on function public.list_runs_since(timestamptz, int) from public, anon;
grant execute on function public.list_runs_since(timestamptz, int) to authenticated;

-- 5. Public RPC: get_leaderboard (SECURITY DEFINER — exposes ONLY public leaderboard columns)
create or replace function public.get_leaderboard(
  p_scope text default 'all',
  p_distance_km int default 5,
  p_metric text default 'best_time',
  p_limit int default 50
)
returns table (
  rank bigint,
  user_id uuid,
  nickname text,
  region text,
  record_sec int,
  distance_m int,
  is_me boolean,
  total_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_my_region text;
  v_limit int := least(greatest(coalesce(p_limit, 50), 1), 100);
  v_month_start timestamptz := (date_trunc('month', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul');
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if p_scope not in ('all', 'friends', 'region') then
    raise exception 'Invalid scope: %', p_scope using errcode = '22023';
  end if;

  if p_metric not in ('best_time', 'monthly_distance') then
    raise exception 'Invalid metric: %', p_metric using errcode = '22023';
  end if;

  select p.region into v_my_region from public.profiles p where p.id = v_uid;

  if p_metric = 'best_time' then
    return query
    with eligible_users as (
      select p.id, p.nickname, p.region
      from public.profiles p
      where (p.is_public = true or p.id = v_uid)
        and (
          p_scope = 'all'
          or (p_scope = 'region' and p.region = coalesce(v_my_region, p.region))
          or (p_scope = 'friends' and (
            p.id = v_uid
            or exists (
              select 1 from public.friendships f
              where f.status = 'accepted'
                and ((f.user_id = v_uid and f.friend_id = p.id)
                  or (f.friend_id = v_uid and f.user_id = p.id))
            )
          ))
        )
    ),
    ranked as (
      select
        row_number() over (order by pb.best_sec asc, pb.achieved_at asc)::bigint as rk,
        eu.id as uid,
        eu.nickname,
        eu.region,
        pb.best_sec as rec_sec,
        (p_distance_km * 1000)::int as dist_m,
        (eu.id = v_uid) as me,
        count(*) over ()::bigint as total_cnt
      from eligible_users eu
      join public.personal_bests pb
        on pb.user_id = eu.id
       and pb.distance_km = p_distance_km
    )
    select r.rk, r.uid, r.nickname, r.region, r.rec_sec, r.dist_m, r.me, r.total_cnt
    from ranked r
    where r.rk <= v_limit or r.me = true
    order by r.rk asc;
  else
    return query
    with eligible_users as (
      select p.id, p.nickname, p.region
      from public.profiles p
      where (p.is_public = true or p.id = v_uid)
        and (
          p_scope = 'all'
          or (p_scope = 'region' and p.region = coalesce(v_my_region, p.region))
          or (p_scope = 'friends' and (
            p.id = v_uid
            or exists (
              select 1 from public.friendships f
              where f.status = 'accepted'
                and ((f.user_id = v_uid and f.friend_id = p.id)
                  or (f.friend_id = v_uid and f.user_id = p.id))
            )
          ))
        )
    ),
    monthly_totals as (
      select
        eu.id as uid,
        eu.nickname,
        eu.region,
        coalesce(sum(ru.distance_m), 0)::int as dist_m,
        coalesce(sum(ru.moving_sec), 0)::int as mov_sec
      from eligible_users eu
      join public.runs ru
        on ru.user_id = eu.id
       and ru.deleted_at is null
       and ru.started_at >= v_month_start
      group by eu.id, eu.nickname, eu.region
      having coalesce(sum(ru.distance_m), 0) > 0
    ),
    ranked as (
      select
        row_number() over (order by mt.dist_m desc, mt.mov_sec asc)::bigint as rk,
        mt.uid,
        mt.nickname,
        mt.region,
        mt.mov_sec as rec_sec,
        mt.dist_m,
        (mt.uid = v_uid) as me,
        count(*) over ()::bigint as total_cnt
      from monthly_totals mt
    )
    select r.rk, r.uid, r.nickname, r.region, r.rec_sec, r.dist_m, r.me, r.total_cnt
    from ranked r
    where r.rk <= v_limit or r.me = true
    order by r.rk asc;
  end if;
end;
$$;

revoke all on function public.get_leaderboard(text, int, text, int) from public, anon;
grant execute on function public.get_leaderboard(text, int, text, int) to authenticated;

-- 6. Storage: private raw-points bucket + per-user folder RLS (SELECT/INSERT/UPDATE/DELETE for upsert)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'raw-points',
  'raw-points',
  false,
  10485760,
  array['application/gzip', 'application/x-gzip', 'application/octet-stream', 'application/json']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy raw_points_select_own on storage.objects
  for select to authenticated
  using (
    bucket_id = 'raw-points'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy raw_points_insert_own on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'raw-points'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy raw_points_update_own on storage.objects
  for update to authenticated
  using (
    bucket_id = 'raw-points'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'raw-points'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy raw_points_delete_own on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'raw-points'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
