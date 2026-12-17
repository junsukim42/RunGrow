import type { LocalRun } from '../db/localDb';

export type Period = '7일' | '월' | '연';

export type PeriodSummary = {
  caption: string;
  distanceM: number;
  count: number;
  movingSec: number;
  avgPaceSecKm: number | null;
  bars: number[];
  labels: string[];
};

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
const DAY_MS = 86_400_000;

const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());

export function summarizePeriod(runs: LocalRun[], period: Period, now: Date = new Date()): PeriodSummary {
  let from: Date;
  let to: Date;
  let labels: string[];
  let bucketOf: (date: Date) => number;
  let caption: string;

  if (period === '7일') {
    const today = startOfDay(now);
    from = new Date(today.getTime() - 6 * DAY_MS);
    to = new Date(today.getTime() + DAY_MS);
    labels = Array.from({ length: 7 }, (_, i) => WEEKDAYS[new Date(from.getTime() + i * DAY_MS).getDay()]);
    bucketOf = date => Math.round((startOfDay(date).getTime() - from.getTime()) / DAY_MS);
    caption = '최근 7일 동안 달린 거리';
  } else if (period === '월') {
    from = new Date(now.getFullYear(), now.getMonth(), 1);
    to = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    const days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    labels = Array.from({ length: Math.ceil(days / 7) }, (_, i) => `${i + 1}주`);
    bucketOf = date => Math.floor((date.getDate() - 1) / 7);
    caption = '이번 달 달린 거리';
  } else {
    from = new Date(now.getFullYear(), 0, 1);
    to = new Date(now.getFullYear() + 1, 0, 1);
    labels = Array.from({ length: 12 }, (_, i) => String(i + 1));
    bucketOf = date => date.getMonth();
    caption = '올해 달린 거리';
  }

  const barsM = labels.map(() => 0);
  let distanceM = 0;
  let movingSec = 0;
  let count = 0;
  for (const run of runs) {
    const started = new Date(run.startedAt);
    if (run.deletedAt !== null || started < from || started >= to) continue;
    count++;
    distanceM += run.distanceM;
    movingSec += run.movingSec;
    barsM[bucketOf(started)] += run.distanceM;
  }
  return {
    caption,
    distanceM,
    count,
    movingSec,
    avgPaceSecKm: distanceM > 0 ? (movingSec / distanceM) * 1000 : null,
    bars: barsM.map(m => Math.round(m / 100) / 10),
    labels,
  };
}

export type Best = { sec: number; runId: string; startedAt: string } | null;
export type Bests = { km1: Best; km3: Best; km5: Best; km6: Best; km10: Best };

// 1k = 가장 빠른 1km 랩, Nk = 앞 N개 랩 합
export function findBests(runs: LocalRun[]): Bests {
  const best = (sec: number, run: LocalRun, current: Best): Best =>
    current === null || sec < current.sec ? { sec, runId: run.id, startedAt: run.startedAt } : current;
  const bests: Bests = { km1: null, km3: null, km5: null, km6: null, km10: null };
  for (const run of runs) {
    if (run.deletedAt !== null) continue;
    const full = run.laps.filter(lap => lap.distanceM >= 1000);
    for (const lap of full) bests.km1 = best(lap.durationSec, run, bests.km1);
    for (const n of [3, 5, 6, 10] as const) {
      const key = `km${n}` as const;
      if (full.length >= n) bests[key] = best(full.slice(0, n).reduce((sum, lap) => sum + lap.durationSec, 0), run, bests[key]);
    }
  }
  return bests;
}
