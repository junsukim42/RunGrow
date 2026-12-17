import { useCallback, useMemo, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { services } from '../core/services';
import type { LocalRun } from '../core/db/localDb';
import { findBests, type Bests } from '../core/run/stats';

// 기록 속의 나: 고른 거리(km)의 최고 기록 페이스로 함께 달린다
export type GhostTarget = {
  distanceKm: number;
  recordSec: number;
  paceSecKm: number;
  startedAt: string;
};

// 최고 기록을 계산하는 거리. 이 밖의 거리는 기록 속의 나가 없다.
export const BEST_DISTANCES = [1, 3, 5, 6, 10] as const;

export function ghostFor(bests: Bests, distanceKm: number): GhostTarget | null {
  if (!(BEST_DISTANCES as readonly number[]).includes(distanceKm)) return null;
  const best = bests[`km${distanceKm}` as keyof Bests];
  return best ? { distanceKm, recordSec: best.sec, paceSecKm: best.sec / distanceKm, startedAt: best.startedAt } : null;
}

export function useLocalRuns(): LocalRun[] {
  const [runs, setRuns] = useState<LocalRun[]>([]);
  useFocusEffect(useCallback(() => {
    let active = true;
    services.db.listRuns({ limit: 1000 }).then(result => { if (active) setRuns(result); }).catch(() => {});
    return () => { active = false; };
  }, []));
  return runs;
}

export function useMyRecords(distanceKm = 5): { runs: LocalRun[]; bests: Bests; ghost: GhostTarget | null } {
  const runs = useLocalRuns();
  return useMemo(() => {
    const bests = findBests(runs);
    return { runs, bests, ghost: ghostFor(bests, distanceKm) };
  }, [runs, distanceKm]);
}
