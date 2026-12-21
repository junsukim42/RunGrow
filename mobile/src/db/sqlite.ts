import { Platform } from 'react-native';

export type SyncStatus = 'pending' | 'synced' | 'failed';
export type RunSource = 'ios' | 'android' | 'web';

export type RunLap = {
  lap_no: number;
  distance_m: number;
  duration_sec: number;
};

export type GpsPoint = {
  t: number;
  lat: number;
  lng: number;
  acc: number | null;
  alt: number | null;
  speed: number | null;
};

export type LocalRun = {
  id: string;
  user_id: string;
  started_at: string;
  ended_at: string | null;
  moving_sec: number;
  distance_m: number;
  avg_pace_sec_km: number;
  calories: number | null;
  route_wkt: string | null;
  laps_json: string;
  source: RunSource;
  sync_status: SyncStatus;
  retry_count: number;
  next_retry_at: number | null;
  updated_at: string;
};

export type CompleteRunInput = {
  id?: string;
  userId?: string;
  startedAt: string;
  endedAt?: string;
  movingSec: number;
  distanceM: number;
  calories?: number | null;
  laps?: RunLap[];
  points?: GpsPoint[];
};

type SqliteDb = {
  execute: (query: string, params?: (string | number | null)[]) => Promise<{ rows?: Record<string, unknown>[] }>;
};

const STORAGE_KEY_RUNS = 'rungrow_local_runs_v1';
const STORAGE_KEY_POINTS = 'rungrow_local_points_v1';
const BACKOFF_MS = [30_000, 120_000, 600_000, 3_600_000];

let nativeDb: SqliteDb | null = null;
let initialized = false;
let fallbackRuns: LocalRun[] = [];
let fallbackPoints: Record<string, GpsPoint[]> = {};

function hasWebStorage() {
  return Platform.OS === 'web' && typeof window !== 'undefined' && Boolean(window.localStorage);
}

function loadFallback() {
  if (!hasWebStorage()) return;
  try {
    const rawRuns = window.localStorage.getItem(STORAGE_KEY_RUNS);
    const rawPoints = window.localStorage.getItem(STORAGE_KEY_POINTS);
    fallbackRuns = rawRuns ? (JSON.parse(rawRuns) as LocalRun[]) : [];
    fallbackPoints = rawPoints ? (JSON.parse(rawPoints) as Record<string, GpsPoint[]>) : {};
  } catch {
    fallbackRuns = [];
    fallbackPoints = {};
  }
}

function persistFallback() {
  if (!hasWebStorage()) return;
  try {
    window.localStorage.setItem(STORAGE_KEY_RUNS, JSON.stringify(fallbackRuns));
    window.localStorage.setItem(STORAGE_KEY_POINTS, JSON.stringify(fallbackPoints));
  } catch {
    // 저장 공간 초과 등 웹 테스트 환경 예외 무시
  }
}

export function createRunId(): string {
  const ms = Date.now();
  const bytes = new Uint8Array(16);
  for (let i = 0; i < 16; i++) {
    bytes[i] = Math.floor(Math.random() * 256);
  }
  bytes[0] = Math.floor(ms / 2 ** 40) & 0xff;
  bytes[1] = Math.floor(ms / 2 ** 32) & 0xff;
  bytes[2] = Math.floor(ms / 2 ** 24) & 0xff;
  bytes[3] = Math.floor(ms / 2 ** 16) & 0xff;
  bytes[4] = Math.floor(ms / 2 ** 8) & 0xff;
  bytes[5] = ms & 0xff;
  bytes[6] = (bytes[6] & 0x0f) | 0x70; // UUID v7
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // variant
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function getPlatformSource(): RunSource {
  if (Platform.OS === 'ios') return 'ios';
  if (Platform.OS === 'android') return 'android';
  return 'web';
}

export function buildRouteWkt(points: GpsPoint[]): string | null {
  if (points.length < 2) return null;
  const coords = points.map((p) => `${p.lng} ${p.lat}`).join(', ');
  return `LINESTRING(${coords})`;
}

export async function initDatabase(): Promise<'sqlite' | 'fallback'> {
  if (initialized) return nativeDb ? 'sqlite' : 'fallback';
  initialized = true;

  if (Platform.OS === 'ios' || Platform.OS === 'android') {
    try {
      const sqlite = await import('@op-engineering/op-sqlite');
      const db = sqlite.open({ name: 'rungrow.db' }) as unknown as SqliteDb;
      await db.execute(`
        CREATE TABLE IF NOT EXISTS runs (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          started_at TEXT NOT NULL,
          ended_at TEXT,
          moving_sec INTEGER NOT NULL DEFAULT 0,
          distance_m INTEGER NOT NULL DEFAULT 0,
          avg_pace_sec_km INTEGER NOT NULL DEFAULT 0,
          calories INTEGER,
          route_wkt TEXT,
          laps_json TEXT NOT NULL DEFAULT '[]',
          source TEXT NOT NULL,
          sync_status TEXT NOT NULL DEFAULT 'pending',
          retry_count INTEGER NOT NULL DEFAULT 0,
          next_retry_at INTEGER,
          updated_at TEXT NOT NULL
        );
      `);
      await db.execute(`
        CREATE TABLE IF NOT EXISTS points (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          run_id TEXT NOT NULL,
          t INTEGER NOT NULL,
          lat REAL NOT NULL,
          lng REAL NOT NULL,
          acc REAL,
          alt REAL,
          speed REAL
        );
      `);
      nativeDb = db;
      return 'sqlite';
    } catch {
      nativeDb = null;
    }
  }

  loadFallback();
  return 'fallback';
}

export async function startSessionRun(userId = 'local-user'): Promise<LocalRun> {
  await initDatabase();
  const now = new Date().toISOString();
  const run: LocalRun = {
    id: createRunId(),
    user_id: userId,
    started_at: now,
    ended_at: null,
    moving_sec: 0,
    distance_m: 0,
    avg_pace_sec_km: 0,
    calories: null,
    route_wkt: null,
    laps_json: '[]',
    source: getPlatformSource(),
    sync_status: 'pending',
    retry_count: 0,
    next_retry_at: null,
    updated_at: now,
  };

  if (nativeDb) {
    await nativeDb.execute(
      `INSERT INTO runs (id, user_id, started_at, ended_at, moving_sec, distance_m, avg_pace_sec_km, calories, route_wkt, laps_json, source, sync_status, retry_count, next_retry_at, updated_at)
       VALUES (?, ?, ?, NULL, 0, 0, 0, NULL, NULL, '[]', ?, 'pending', 0, NULL, ?)`,
      [run.id, run.user_id, run.started_at, run.source, run.updated_at]
    );
  } else {
    fallbackRuns = [run, ...fallbackRuns];
    persistFallback();
  }
  return run;
}

export async function appendPoint(runId: string, point: GpsPoint): Promise<void> {
  await initDatabase();
  if (nativeDb) {
    await nativeDb.execute(
      `INSERT INTO points (run_id, t, lat, lng, acc, alt, speed) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [runId, point.t, point.lat, point.lng, point.acc, point.alt, point.speed]
    );
  } else {
    const list = fallbackPoints[runId] ?? [];
    list.push(point);
    fallbackPoints[runId] = list;
    persistFallback();
  }
}

export async function discardRun(runId: string): Promise<void> {
  await initDatabase();
  if (nativeDb) {
    await nativeDb.execute(`DELETE FROM points WHERE run_id = ?`, [runId]);
    await nativeDb.execute(`DELETE FROM runs WHERE id = ?`, [runId]);
  } else {
    fallbackRuns = fallbackRuns.filter((r) => r.id !== runId);
    delete fallbackPoints[runId];
    persistFallback();
  }
}

export async function saveCompletedRun(input: CompleteRunInput): Promise<LocalRun | null> {
  await initDatabase();
  const distanceM = Math.max(0, Math.round(input.distanceM));

  // 명세 규칙: 100m 미만 기록은 저장 전 폐기
  if (distanceM < 100) {
    if (input.id) await discardRun(input.id);
    return null;
  }

  const movingSec = Math.max(0, Math.round(input.movingSec));
  const avgPaceSecKm = distanceM > 0 ? Math.round((movingSec / distanceM) * 1000) : 0;
  const runId = input.id ?? createRunId();
  const existingPoints = input.points && input.points.length > 0 ? input.points : await getPointsForRun(runId);
  const now = new Date().toISOString();

  const run: LocalRun = {
    id: runId,
    user_id: input.userId ?? 'local-user',
    started_at: input.startedAt,
    ended_at: input.endedAt ?? now,
    moving_sec: movingSec,
    distance_m: distanceM,
    avg_pace_sec_km: avgPaceSecKm,
    calories: input.calories ?? null,
    route_wkt: buildRouteWkt(existingPoints),
    laps_json: JSON.stringify(input.laps ?? []),
    source: getPlatformSource(),
    sync_status: 'pending',
    retry_count: 0,
    next_retry_at: null,
    updated_at: now,
  };

  if (nativeDb) {
    await nativeDb.execute(
      `INSERT OR REPLACE INTO runs (id, user_id, started_at, ended_at, moving_sec, distance_m, avg_pace_sec_km, calories, route_wkt, laps_json, source, sync_status, retry_count, next_retry_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 0, NULL, ?)`,
      [
        run.id, run.user_id, run.started_at, run.ended_at,
        run.moving_sec, run.distance_m, run.avg_pace_sec_km,
        run.calories, run.route_wkt, run.laps_json, run.source, run.updated_at,
      ]
    );
    if (input.points && input.points.length > 0) {
      await nativeDb.execute(`DELETE FROM points WHERE run_id = ?`, [run.id]);
      for (const p of input.points) {
        await nativeDb.execute(
          `INSERT INTO points (run_id, t, lat, lng, acc, alt, speed) VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [run.id, p.t, p.lat, p.lng, p.acc, p.alt, p.speed]
        );
      }
    }
  } else {
    fallbackRuns = [run, ...fallbackRuns.filter((r) => r.id !== run.id)];
    if (input.points && input.points.length > 0) {
      fallbackPoints[run.id] = input.points;
    }
    persistFallback();
  }

  return run;
}

export async function getLocalRuns(): Promise<LocalRun[]> {
  await initDatabase();
  if (nativeDb) {
    const res = await nativeDb.execute(
      `SELECT * FROM runs WHERE ended_at IS NOT NULL ORDER BY started_at DESC`
    );
    return (res.rows ?? []) as unknown as LocalRun[];
  }
  return [...fallbackRuns]
    .filter((r) => r.ended_at !== null)
    .sort((a, b) => b.started_at.localeCompare(a.started_at));
}

export async function getUnfinishedRun(): Promise<LocalRun | null> {
  await initDatabase();
  if (nativeDb) {
    const res = await nativeDb.execute(
      `SELECT * FROM runs WHERE ended_at IS NULL ORDER BY started_at DESC LIMIT 1`
    );
    return ((res.rows?.[0] ?? null) as unknown as LocalRun | null);
  }
  return fallbackRuns.find((r) => r.ended_at === null) ?? null;
}

export async function getPendingRuns(force = false): Promise<LocalRun[]> {
  await initDatabase();
  const nowMs = Date.now();
  if (nativeDb) {
    const res = force
      ? await nativeDb.execute(
          `SELECT * FROM runs WHERE ended_at IS NOT NULL AND sync_status IN ('pending', 'failed') ORDER BY started_at ASC`
        )
      : await nativeDb.execute(
          `SELECT * FROM runs WHERE ended_at IS NOT NULL AND sync_status IN ('pending', 'failed') AND (next_retry_at IS NULL OR next_retry_at <= ?) ORDER BY started_at ASC`,
          [nowMs]
        );
    return (res.rows ?? []) as unknown as LocalRun[];
  }
  return fallbackRuns.filter(
    (r) =>
      r.ended_at !== null &&
      (r.sync_status === 'pending' || r.sync_status === 'failed') &&
      (force || r.next_retry_at === null || r.next_retry_at <= nowMs)
  );
}

export async function getPointsForRun(runId: string): Promise<GpsPoint[]> {
  await initDatabase();
  if (nativeDb) {
    const res = await nativeDb.execute(
      `SELECT t, lat, lng, acc, alt, speed FROM points WHERE run_id = ? ORDER BY t ASC`,
      [runId]
    );
    return (res.rows ?? []) as unknown as GpsPoint[];
  }
  return fallbackPoints[runId] ?? [];
}

export async function markRunSynced(runId: string): Promise<void> {
  await initDatabase();
  const now = new Date().toISOString();
  if (nativeDb) {
    await nativeDb.execute(
      `UPDATE runs SET sync_status = 'synced', next_retry_at = NULL, updated_at = ? WHERE id = ?`,
      [now, runId]
    );
  } else {
    fallbackRuns = fallbackRuns.map((r) =>
      r.id === runId ? { ...r, sync_status: 'synced', next_retry_at: null, updated_at: now } : r
    );
    persistFallback();
  }
}

export async function markRunFailed(runId: string, prevRetryCount: number): Promise<void> {
  await initDatabase();
  const retryCount = prevRetryCount + 1;
  const delay = BACKOFF_MS[Math.min(prevRetryCount, BACKOFF_MS.length - 1)];
  const nextRetryAt = Date.now() + delay;
  const now = new Date().toISOString();

  if (nativeDb) {
    await nativeDb.execute(
      `UPDATE runs SET sync_status = 'failed', retry_count = ?, next_retry_at = ?, updated_at = ? WHERE id = ?`,
      [retryCount, nextRetryAt, now, runId]
    );
  } else {
    fallbackRuns = fallbackRuns.map((r) =>
      r.id === runId
        ? { ...r, sync_status: 'failed', retry_count: retryCount, next_retry_at: nextRetryAt, updated_at: now }
        : r
    );
    persistFallback();
  }
}
