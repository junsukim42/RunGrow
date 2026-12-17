# 앱 구조

## 폴더

```
src/
  app/              라우트 (Expo Router)
  screens/          화면
  components/       CourseRouteMap(코스 지도), RouteSketch(경로 선), PaceChart(구간 페이스), LiveTrack, RecoveryCard
  hooks/            useMyRecords (저장된 기록, 최고 기록)
  stores/runStore   러닝 세션 상태 (Zustand)
  core/
    contracts/      recorder(GPS 모듈), backend(Supabase), social(순위)
    run/            session(상태 머신), geo(거리·경로 간소화·포맷), stats(기간 합계·최고 기록)
    db/             LocalDb 인터페이스, sqliteDb(expo-sqlite), memoryDb(웹), schema
    sync/           동기화 큐
    supabase/       클라이언트·인증·백엔드·순위 구현체
    mocks/          가짜 GPS(웹·Expo Go), 빈 순위(서버 없을 때)
    devCourses      개발 빌드 전용 RunSpot 코스 로더
    nativeRecorder  modules/rungrow-gps 어댑터
    services        구현체 연결
```

## 구현 상태

| 항목 | 현재 | 예정 |
| --- | --- | --- |
| GPS | 네이티브 모듈이 있으면 사용, 없으면(웹·Expo Go) 가짜 GPS | 네이티브 API 확장 후 어댑터 교체 |
| 로컬 저장 | expo-sqlite (웹은 메모리) | |
| 서버 | Supabase (`mobile/.env.local`의 URL·publishable 키). 키가 없으면 업로드 없이 기기에만 저장 | |
| 순위 | 서버 있으면 Supabase `get_leaderboard`, 없으면 이 기기의 내 기록만 | 친구·동네 순위 데이터 |
| 지도 | 코스 상세·홈 추천 코스: react-native-maps. 기록 상세: 경로 선(react-native-svg) | 기록 상세도 지도로 |

화면별 데이터

- 달리기 준비·달리는 중·결과·기록·기록 상세·순위: 실제 기록
- 홈 최고 기록, 기록 속의 나: 고른 거리(1·3·5·6·10km)의 실제 최고 기록. 없으면 첫 기록 안내
- 코스: 개발 빌드에서 RunSpot GPX를 받아 두었으면 그 코스(실제 경로), 아니면 경로 없는 기본 코스 3개
- 홈 날씨·인사말, 오늘의 코칭, 친구 1:1 대결, 알림 소식, 내 러닝 설정, 워치: 예시 데이터

## 러닝 상태

```
idle -> acquiring(GPS 수신) -> ready(출발 가능) -> countdown(3·2·1) -> recording <-> paused
countdown -> ready (카운트다운 취소)
acquiring / ready -> idle (준비 화면 이탈 시 GPS 끔)
recording / paused -> 종료: 100m 미만이면 confirmDiscard, 아니면 finished
idle -> recoverable(미완료 세션) -> recording / idle
```

러닝 방식(`kind`): ghost(고스트), friend(대결), solo(자유), coaching(코칭). 기록과 함께 저장.

## GPS 모듈 인터페이스 (`core/contracts/recorder.ts`)

| 메서드 | 설명 | 현재 네이티브 모듈 |
| --- | --- | --- |
| `prepare()` | 위치만 수신 (거리·시간 미측정) | 없음. 측정을 미리 켜고 출발 시 재시작 |
| `start({ runId, autoPause })` | 기록 시작 | 인자 없는 `start()` |
| `subscribe(listener)` | 스냅샷·랩 이벤트 | 없음. 1초 폴링 |
| 스냅샷 `currentPaceSecPerKm`, `laps` | 현재 페이스, 1km 랩 | 없음 |
| `getPoints(runId)` | 원본 포인트 | 인자 없는 `getPoints()` (현재 세션) |
| `getUnfinishedSession()` | 강제 종료 후 복구 | 없음. `runStore`가 10초마다 DB 체크포인트를 남기고 다음 실행 때 복구 |
| `setTestMode(enabled)` | 차 안 시험용: 속도 제한 해제, 정확도 기준 100m | 있음 (개발 빌드에서만 화면에 노출) |
| 자동 일시정지 | `status: 'paused'`, `pauseReason: 'auto'` | 없음 |

원본 포인트는 종료 후 `getPoints`로 받아 앱이 로컬 DB에 저장하는 구조.

## 서버 인터페이스 (`core/contracts/backend.ts`)

- `upsert_run(run, laps, route)`: 요약·랩·경로 한 번에 업서트, `run.id`(UUID v7) 기준 멱등
- `route`: `[lng, lat]` 배열
- 삭제: `deletedAt` 채워서 업서트, `updatedAt` 최신만 반영
- 원본 포인트: `raw-points/{uid}/{runId}.json.gz`
- `kind`: 서버 `runs.kind` 칼럼에 저장

## 동기화

- 서버 키가 없으면 동기화하지 않고, 기록은 '이 기기에만 저장'으로 표시
- 러닝 저장 직후 업로드 시도
- 실패 시 30s → 2m → 10m → 1h 간격 재시도
- 로그인·앱 포그라운드 전환 때 다시 시도. 네트워크 재연결 때 재시도는 미구현 (netinfo 필요)

## 지도

`react-native-maps` (Expo Go 지원, iOS는 Apple 지도, Android는 Google 지도). 웹은 지원하지 않아 `CourseRouteMap.web.tsx`에서 개략도로 대신한다.

## 개발 빌드 전용

배포 빌드(`__DEV__ === false`)에서는 보이지 않는다.

- 달리기 준비 화면의 테스트 모드(차 안 시험용)와 `GPS 프로토타입` 버튼
- `/gps` 네이티브 GPS 측정 화면 (배포 빌드에서는 홈으로 이동)
- RunSpot 코스: `npm run courses:runspot`으로 `dev-data/`에 받는다. RunSpot 약관상 코스 권리는 등록한 이용자에게 있어 Git·배포에 넣지 않는다.

## TODO

- 기록 상세 경로를 실제 지도로
- 네트워크 재연결 때 동기화 재시도 (netinfo)
- 네이티브 `interrupted` 상태 처리, 1초 폴링 대신 이벤트
- Hermes `crypto.getRandomValues` 확인 (`core/id.ts`)
- 칼로리 계산
- 음성 코칭·1km 구간 알림 실제 동작 (지금은 설정 토글만 저장)
- 홈 날씨·코칭, 친구 대결, 알림 소식, 내 러닝 설정, 워치 실제 데이터
