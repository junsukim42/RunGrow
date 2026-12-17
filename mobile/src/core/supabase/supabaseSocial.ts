import type { LeaderboardEntry, LeaderboardMetric, LeaderboardScope, SocialService } from '../contracts/social';
import { ensureSession } from './auth';
import { supabase } from './client';

type LeaderboardRow = {
  rank: number;
  user_id: string;
  nickname: string;
  region: string;
  record_sec: number;
  distance_m: number;
  is_me: boolean;
  total_count: number;
};

export function createSupabaseSocial(): SocialService {
  return {
    isReal: true,

    async getLeaderboard(
      scope: LeaderboardScope,
      distanceKm: number,
      metric: LeaderboardMetric = 'best_time',
    ): Promise<LeaderboardEntry[]> {
      if (!supabase) {
        throw new Error('Supabase client is not configured');
      }
      await ensureSession();

      const { data, error } = await supabase.rpc('get_leaderboard', {
        p_scope: scope,
        p_distance_km: distanceKm,
        p_metric: metric,
        p_limit: 50,
      });

      if (error) {
        throw new Error(`get_leaderboard failed: ${error.message}`);
      }

      const rows = (data ?? []) as LeaderboardRow[];
      return rows.map((row) => ({
        rank: Number(row.rank),
        userId: row.user_id,
        nickname: row.nickname,
        location: row.region,
        recordSec: Number(row.record_sec),
        distanceM: Number(row.distance_m),
        isMe: Boolean(row.is_me),
        totalCount: Number(row.total_count),
      }));
    },
  };
}
