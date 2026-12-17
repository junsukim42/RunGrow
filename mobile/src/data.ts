import type { RunKind } from './core/run/session';
import { devCourses, type LatLng } from './core/devCourses';

export type Course = {
  id: string; title: string; location: string; distance: string; elevation: string; minutes: string; tags: string; reason: string;
  route?: LatLng[]; // 실제 경로가 있으면 지도에 그린다
  source?: string; // 경로 출처 페이지
};

const baseCourses: Course[] = [
  { id: 'banpo', title: '반포 한강공원 왕복', location: '서울 서초구', distance: '6.0', elevation: '+8', minutes: '38', tags: '평지 · 강변 · 초보 추천', reason: '평지라서 오늘 가벼운 조깅에 알맞아요.' },
  { id: 'forest', title: '서울숲 순환', location: '서울 성동구', distance: '6.4', elevation: '+14', minutes: '41', tags: '평지 · 숲길 · 아침 추천', reason: '나무 그늘이 많아 아침에 달리기 좋아요.' },
  { id: 'namsan', title: '남산 북측순환로', location: '서울 중구', distance: '7.1', elevation: '+96', minutes: '49', tags: '언덕 · 숲길 · 중급 추천', reason: '가벼운 언덕으로 새로운 자극을 더해요.' },
];

// 개발 빌드에서 RunSpot GPX를 받아 두었으면 실제 경로가 있는 코스만 보여 주고, 없으면 경로 없는 기본 코스를 쓴다.
// 예상 시간은 6분/km로 잡는다.
const gpxCourses: Course[] = devCourses.map(course => ({
    id: course.id,
    title: course.title,
    location: 'RunSpot 코스 · 개발용',
    distance: course.distanceKm.toFixed(1),
    elevation: course.climbM > 0 ? `+${course.climbM}` : '-',
    minutes: String(Math.round(course.distanceKm * 6)),
    tags: `${course.loop ? '순환' : '편도'} · RunSpot · 개발용`,
    reason: '개발·테스트용으로 불러온 RunSpot 공개 코스예요.',
    route: course.route,
    source: course.source,
  }));
export const courses: Course[] = gpxCourses.length > 0 ? gpxCourses : baseCourses;
export type RunMode = RunKind;
export const runModes: { id: RunMode; title: string; description: string }[] = [
  { id: 'ghost', title: '기록 속의 나', description: '고른 거리의 내 최고 기록과 함께 달려요' },
  { id: 'friend', title: '친구와 1:1', description: '친구와 같은 거리를 달리며 겨뤄요' },
  { id: 'solo', title: '혼자 자유롭게', description: '경쟁 없이 내 기록만 남겨요' },
  { id: 'coaching', title: '오늘의 코칭', description: '10km 완주 플랜 4주 차 · 6km를 6′20″ 페이스로 가볍게' },
];
export const periods = {
  '7일': { distance: '18.4', caption: '최근 7일 동안 달린 거리', count: '4', time: '1:49:14', pace: '5′56″', bars: [4.1, 0, 5, 0, 3.1, 6.2, 0], labels: ['화', '수', '목', '금', '토', '일', '월'] },
  '월': { distance: '82.6', caption: '이번 달 달린 거리', count: '16', time: '8:12:36', pace: '5′58″', bars: [18.4, 22.1, 19.6, 22.5], labels: ['1주', '2주', '3주', '4주'] },
  '연': { distance: '186', caption: '올해 달린 거리', count: '41', time: '18:36:20', pace: '6′00″', bars: [0, 0, 0, 0, 0, 0, 0, 35.2, 68.2, 82.6, 0, 0], labels: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'] },
};
