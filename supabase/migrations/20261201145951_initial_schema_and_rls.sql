-- 1. Schemas & Extensions
create schema if not exists extensions;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create extension if not exists postgis with schema extensions;

-- 2. Tables
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nickname text not null default '러너' check (char_length(trim(nickname)) between 1 and 24),
  region text not null default '서울 성동구' check (char_length(trim(region)) between 1 and 40),
  unit text not null default 'km' check (unit in ('km', 'mi')),
  weight_kg numeric(5, 1) check (weight_kg is null or (weight_kg > 20 and weight_kg < 300)),
  is_public boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.runs (
  id uuid primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  started_at timestamptz not null,
  ended_at timestamptz not null,
  moving_sec int not null check (moving_sec >= 0),
  distance_m int not null check (distance_m >= 0),
  avg_pace_sec_km int not null check (avg_pace_sec_km >= 0),
  calories int check (calories is null or calories >= 0),
  kind text not null default 'solo' check (kind in ('ghost', 'friend', 'solo', 'coaching')),
  route extensions.geography(LineString, 4326),
  raw_points_path text,
  source text not null check (source in ('ios', 'android', 'web')),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  check (ended_at >= started_at)
);

create index runs_user_started_idx on public.runs (user_id, started_at desc);
create index runs_user_updated_idx on public.runs (user_id, updated_at desc);
create index runs_active_started_idx on public.runs (started_at desc) where deleted_at is null;

create table public.run_laps (
  run_id uuid not null references public.runs (id) on delete cascade,
  lap_no int not null check (lap_no >= 1),
  distance_m int not null check (distance_m >= 0),
  duration_sec int not null check (duration_sec >= 0),
  primary key (run_id, lap_no)
);

create table public.weekly_stats (
  user_id uuid not null references public.profiles (id) on delete cascade,
  week_start date not null,
  run_count int not null default 0 check (run_count >= 0),
  distance_m int not null default 0 check (distance_m >= 0),
  moving_sec int not null default 0 check (moving_sec >= 0),
  primary key (user_id, week_start)
);

create table public.personal_bests (
  user_id uuid not null references public.profiles (id) on delete cascade,
  distance_km int not null check (distance_km in (1, 5, 10)),
  best_sec int not null check (best_sec > 0),
  run_id uuid not null references public.runs (id) on delete cascade,
  achieved_at timestamptz not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, distance_km)
);

create index personal_bests_leaderboard_idx on public.personal_bests (distance_km, best_sec asc);
create index personal_bests_run_id_idx on public.personal_bests (run_id);

create table public.friendships (
  user_id uuid not null references public.profiles (id) on delete cascade,
  friend_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'accepted' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  primary key (user_id, friend_id),
  check (user_id <> friend_id)
);

create index friendships_friend_id_idx on public.friendships (friend_id);

-- 3. Automatic profile creation & updated_at trigger
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nickname text;
  v_region text;
begin
  v_nickname := nullif(trim(coalesce(new.raw_user_meta_data ->> 'nickname', '')), '');
  if v_nickname is null then
    v_nickname := '러너_' || substr(replace(new.id::text, '-', ''), 1, 4);
  end if;

  v_region := nullif(trim(coalesce(new.raw_user_meta_data ->> 'region', '')), '');
  if v_region is null then
    v_region := '서울 성동구';
  end if;

  insert into public.profiles (id, nickname, region)
  values (new.id, left(v_nickname, 24), left(v_region, 40))
  on conflict (id) do nothing;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger set_profiles_updated_at
  before update on public.profiles
  for each row execute function private.set_updated_at();

-- 4. Explicit Grants (Data API exposure)
revoke all on public.profiles, public.runs, public.run_laps, public.weekly_stats, public.personal_bests, public.friendships from anon;
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.runs to authenticated;
grant select, insert, update, delete on public.run_laps to authenticated;
grant select on public.weekly_stats to authenticated;
grant select on public.personal_bests to authenticated;
grant select, insert, update, delete on public.friendships to authenticated;

-- 5. Row Level Security (works for both anonymous & permanent authenticated users)
alter table public.profiles enable row level security;
create policy profiles_select_own on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id);
create policy profiles_insert_own on public.profiles
  for insert to authenticated
  with check ((select auth.uid()) = id);
create policy profiles_update_own on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);
create policy profiles_delete_own on public.profiles
  for delete to authenticated
  using ((select auth.uid()) = id);

alter table public.runs enable row level security;
create policy runs_select_own on public.runs
  for select to authenticated
  using ((select auth.uid()) = user_id);
create policy runs_insert_own on public.runs
  for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy runs_update_own on public.runs
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy runs_delete_own on public.runs
  for delete to authenticated
  using ((select auth.uid()) = user_id);

alter table public.run_laps enable row level security;
create policy run_laps_select_own on public.run_laps
  for select to authenticated
  using (exists (
    select 1 from public.runs r
    where r.id = run_id and r.user_id = (select auth.uid())
  ));
create policy run_laps_insert_own on public.run_laps
  for insert to authenticated
  with check (exists (
    select 1 from public.runs r
    where r.id = run_id and r.user_id = (select auth.uid())
  ));
create policy run_laps_update_own on public.run_laps
  for update to authenticated
  using (exists (
    select 1 from public.runs r
    where r.id = run_id and r.user_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.runs r
    where r.id = run_id and r.user_id = (select auth.uid())
  ));
create policy run_laps_delete_own on public.run_laps
  for delete to authenticated
  using (exists (
    select 1 from public.runs r
    where r.id = run_id and r.user_id = (select auth.uid())
  ));

alter table public.weekly_stats enable row level security;
create policy weekly_stats_select_own on public.weekly_stats
  for select to authenticated
  using ((select auth.uid()) = user_id);

alter table public.personal_bests enable row level security;
create policy personal_bests_select_own on public.personal_bests
  for select to authenticated
  using ((select auth.uid()) = user_id);

alter table public.friendships enable row level security;
create policy friendships_select_own on public.friendships
  for select to authenticated
  using ((select auth.uid()) = user_id or (select auth.uid()) = friend_id);
create policy friendships_insert_own on public.friendships
  for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy friendships_update_own on public.friendships
  for update to authenticated
  using ((select auth.uid()) = user_id or (select auth.uid()) = friend_id)
  with check ((select auth.uid()) = user_id or (select auth.uid()) = friend_id);
create policy friendships_delete_own on public.friendships
  for delete to authenticated
  using ((select auth.uid()) = user_id or (select auth.uid()) = friend_id);
