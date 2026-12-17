// Supabase: rpc upsert_run, storage raw-points
import type { GpsPoint, Lap } from './recorder';
import type { RunKind } from '../run/session';

export type RunSummary = {
  id: string; // UUID v7
  startedAt: string;
  endedAt: string;
  movingSec: number;
  distanceM: number;
  avgPaceSecKm: number;
  calories: number | null;
  kind?: RunKind;
  source: 'ios' | 'android' | 'web';
  updatedAt: string;
  deletedAt: string | null;
};

// [lng, lat]
export type RouteCoordinates = [lng: number, lat: number][];

export type UpsertRunInput = {
  run: RunSummary;
  laps: Lap[];
  route: RouteCoordinates;
};

export type RemoteRun = RunSummary & {
  kind: RunKind;
  laps: Lap[];
  route: RouteCoordinates;
  rawPointsPath: string | null;
};

export interface BackendClient {
  readonly isReal?: boolean;
  upsertRun(input: UpsertRunInput): Promise<void>;
  uploadRawPoints(runId: string, points: GpsPoint[]): Promise<string>;
  pullRuns?(since?: string): Promise<RemoteRun[]>;
}
