import { gzipSync, strToU8 } from 'fflate';
import type { BackendClient, RemoteRun, RouteCoordinates, UpsertRunInput } from '../contracts/backend';
import type { GpsPoint, Lap } from '../contracts/recorder';
import type { RunKind } from '../run/session';
import { ensureSession } from './auth';
import { supabase } from './client';

type RemoteRunRow = {
  id: string;
  started_at: string;
  ended_at: string;
  moving_sec: number;
  distance_m: number;
  avg_pace_sec_km: number;
  calories: number | null;
  kind: RunKind;
  source: RemoteRun['source'];
  raw_points_path: string | null;
  updated_at: string;
  deleted_at: string | null;
  route: RouteCoordinates | null;
  laps: Lap[] | null;
};

function requireClient() {
  if (!supabase) {
    throw new Error('Supabase client is not configured');
  }
  return supabase;
}

export function createSupabaseBackend(): BackendClient {
  return {
    isReal: true,

    async upsertRun(input: UpsertRunInput): Promise<void> {
      const client = requireClient();
      await ensureSession();

      const { error } = await client.rpc('upsert_run', {
        run: input.run,
        laps: input.laps,
        route: input.route,
      });

      if (error) {
        throw new Error(`upsert_run failed: ${error.message}`);
      }
    },

    async uploadRawPoints(runId: string, points: GpsPoint[]): Promise<string> {
      const client = requireClient();
      const session = await ensureSession();
      const path = `${session.user.id}/${runId}.json.gz`;

      const compressed = gzipSync(strToU8(JSON.stringify(points)));
      const body = compressed.buffer.slice(
        compressed.byteOffset,
        compressed.byteOffset + compressed.byteLength,
      );
      const { error: uploadError } = await client.storage
        .from('raw-points')
        .upload(path, body, {
          contentType: 'application/gzip',
          upsert: true,
        });

      if (uploadError) {
        throw new Error(`raw-points upload failed: ${uploadError.message}`);
      }

      // Notify Edge Function to record raw_points_path on public.runs; fallback to direct RLS update if unreachable
      const { error: fnError } = await client.functions.invoke('process-raw', {
        body: { runId, path },
      });

      if (fnError) {
        const { error: fallbackError } = await client
          .from('runs')
          .update({ raw_points_path: path })
          .eq('id', runId)
          .eq('user_id', session.user.id);
        if (fallbackError) {
          throw new Error(`process-raw fallback failed: ${fallbackError.message}`);
        }
      }

      return path;
    },

    async pullRuns(since?: string): Promise<RemoteRun[]> {
      const client = requireClient();
      await ensureSession();

      const { data, error } = await client.rpc('list_runs_since', {
        p_since: since ?? null,
        p_limit: 100,
      });

      if (error) {
        throw new Error(`list_runs_since failed: ${error.message}`);
      }

      const rows = (data ?? []) as RemoteRunRow[];
      return rows.map((row) => ({
        id: row.id,
        startedAt: row.started_at,
        endedAt: row.ended_at,
        movingSec: row.moving_sec,
        distanceM: row.distance_m,
        avgPaceSecKm: row.avg_pace_sec_km,
        calories: row.calories,
        kind: row.kind ?? 'solo',
        source: row.source,
        rawPointsPath: row.raw_points_path,
        updatedAt: row.updated_at,
        deletedAt: row.deleted_at,
        route: Array.isArray(row.route) ? row.route : [],
        laps: Array.isArray(row.laps) ? row.laps : [],
      }));
    },
  };
}
