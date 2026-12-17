import type { SocialService } from '../contracts/social';

// 서버(Supabase)가 없을 때 쓰는 빈 순위 서비스. 순위 탭은 이때 이 기기의 내 기록만 보여 준다.
export function createMockSocial(): SocialService {
  return {
    isReal: false,
    async getLeaderboard() {
      return [];
    },
  };
}
