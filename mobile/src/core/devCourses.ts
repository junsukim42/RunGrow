// 개발·테스트 전용 RunSpot 코스. `npm run courses:runspot`으로 dev-data/에 받아 둔 경우에만 보인다.
// dev-data/는 Git·배포에 넣지 않는다(RunSpot 약관상 코스 권리는 등록한 이용자에게 있음).
export type LatLng = { latitude: number; longitude: number };
export type DevCourse = { id: string; title: string; source: string; distanceKm: number; climbM: number; loop: boolean; route: LatLng[] };

function load(): DevCourse[] {
  if (!__DEV__) return [];
  try {
    // 파일이 없으면 Metro가 빈 모듈로 두고 여기서 예외가 난다(선택 의존성).
    return require('../../dev-data/runspot/courses.json') as DevCourse[];
  } catch {
    return [];
  }
}

export const devCourses: DevCourse[] = load();
