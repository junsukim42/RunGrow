import NetInfo from '@react-native-community/netinfo';
import { AppState } from 'react-native';
import pako from 'pako';
import {
  getPendingRuns,
  getPointsForRun,
  markRunFailed,
  markRunSynced,
  type RunLap,
} from '../db/sqlite';
import { supabase } from '../lib/supabase';

let isSyncing = false;

export type SyncResult = { synced: number; failed: number };

function parseLaps(raw: string): RunLap[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as RunLap[]) : [];
  } catch {
    return [];
  }
}

export async function syncPendingRuns(options?: {
  force?: boolean;
  onSynced?: () => void;
}): Promise<SyncResult> {
  if (isSyncing || !supabase) return { synced: 0, failed: 0 };

  const net = await NetInfo.fetch();
  if (net.isConnected !== true || net.isInternetReachable === false) {
    return { synced: 0, failed: 0 };
  }

  const { data: sessionData } = await supabase.auth.getSession();
  const session = sessionData.session;
  if (!session) return { synced: 0, failed: 0 };

  isSyncing = true;
  let synced = 0;
  let failed = 0;

  try {
    const pendingRuns = await getPendingRuns(Boolean(options?.force));

    for (const run of pendingRuns) {
      try {
        const { error: rpcError } = await supabase.rpc('upsert_run', {
          run: {
            id: run.id,
            started_at: run.started_at,
            ended_at: run.ended_at,
            moving_sec: run.moving_sec,
            distance_m: run.distance_m,
            avg_pace_sec_km: run.avg_pace_sec_km,
            calories: run.calories,
            source: run.source,
            updated_at: run.updated_at,
          },
          laps: parseLaps(run.laps_json),
          route: run.route_wkt,
        });
        if (rpcError) throw rpcError;

        const points = await getPointsForRun(run.id);
        if (points.length > 0) {
          const compressed = pako.gzip(JSON.stringify(points));
          const { error: storageError } = await supabase.storage
            .from('raw-points')
            .upload(`${session.user.id}/${run.id}.json.gz`, compressed.slice().buffer, {
              contentType: 'application/gzip',
              upsert: true,
            });
          if (storageError) throw storageError;
        }

        await markRunSynced(run.id);
        synced += 1;
      } catch (err) {
        console.warn(`Run ${run.id} 동기화 실패:`, err);
        await markRunFailed(run.id, run.retry_count);
        failed += 1;
      }
    }

    if (synced > 0) {
      options?.onSynced?.();
    }
  } finally {
    isSyncing = false;
  }

  return { synced, failed };
}

export function startSyncListener(onSynced?: () => void) {
  const unsubscribeNet = NetInfo.addEventListener((state) => {
    if (state.isConnected === true && state.isInternetReachable !== false) {
      void syncPendingRuns({ onSynced });
    }
  });

  const appStateSub = AppState.addEventListener('change', (nextState) => {
    if (nextState === 'active') {
      void syncPendingRuns({ onSynced });
    }
  });

  return () => {
    unsubscribeNet();
    appStateSub.remove();
  };
}
