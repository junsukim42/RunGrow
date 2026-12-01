export type LeaderboardScope = 'all' | 'friends' | 'region';
export type LeaderboardMetric = 'best_time' | 'monthly_distance';

export type LeaderboardEntry = {
  rank: number;
  userId?: string;
  nickname: string;
  location: string;
  recordSec: number;
  distanceM?: number;
  isMe: boolean;
  totalCount?: number;
};

export interface SocialService {
  readonly isReal: boolean;
  getLeaderboard(
    scope: LeaderboardScope,
    distanceKm: number,
    metric?: LeaderboardMetric,
  ): Promise<LeaderboardEntry[]>;
}
