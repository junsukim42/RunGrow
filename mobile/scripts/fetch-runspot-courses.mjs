// 개발·테스트 전용: RunSpot(https://runspot.info) 공개 코스의 GPX를 받아 앱이 읽는 JSON으로 바꾼다.
// RunSpot 약관상 코스 권리는 등록한 이용자에게 있어서, 결과물(dev-data/)은 Git에 올리지 않고 배포 빌드에도 넣지 않는다.
// 사용법: npm run courses:runspot (이미 받은 GPX는 다시 받지 않는다. 새로 받으려면 -- --refresh)
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = 'https://runspot.info';
const OUT_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'dev-data', 'runspot');
const GPX_DIR = join(OUT_DIR, 'gpx');

async function fetchText(url) {
  const response = await fetch(url, { headers: { 'User-Agent': 'RunGrow-dev-script' } });
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  return response.text();
}

// 코스 사이트맵에서 GPX가 있는 코스 ID를 모은다.
async function courseIds() {
  const xml = await fetchText(`${BASE}/sitemap/courses.xml`);
  return [...new Set([...xml.matchAll(/\/courses\/(\d+)/g)].map(match => match[1]))].sort((a, b) => Number(a) - Number(b));
}

const decode = text => text.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

function haversineM(a, b) {
  const rad = Math.PI / 180;
  const dLat = (b.latitude - a.latitude) * rad;
  const dLon = (b.longitude - a.longitude) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
}

function parseGpx(id, gpx) {
  const name = decode(gpx.match(/<trk>\s*<name>([^<]*)<\/name>/)?.[1] ?? gpx.match(/<name>([^<]*)<\/name>/)?.[1] ?? `코스 ${id}`).trim();
  const points = [...gpx.matchAll(/<trkpt\s+lat="([-\d.]+)"\s+lon="([-\d.]+)"\s*(?:\/>|>([\s\S]*?)<\/trkpt>)/g)].map(match => {
    const ele = match[3]?.match(/<ele>([-\d.]+)<\/ele>/)?.[1];
    return { latitude: Number(match[1]), longitude: Number(match[2]), ...(ele !== undefined ? { ele: Number(ele) } : {}) };
  });
  if (points.length < 2) return null;
  let distanceM = 0;
  let climbM = 0;
  for (let i = 1; i < points.length; i++) {
    distanceM += haversineM(points[i - 1], points[i]);
    const rise = (points[i].ele ?? 0) - (points[i - 1].ele ?? 0);
    if (points[i].ele !== undefined && points[i - 1].ele !== undefined && rise > 0) climbM += rise;
  }
  const loop = haversineM(points[0], points.at(-1)) < 200;
  return {
    id: `runspot-${id}`,
    title: name,
    source: `${BASE}/courses/${id}`,
    distanceKm: Math.round(distanceM / 100) / 10,
    climbM: Math.round(climbM),
    loop,
    route: thin(points).map(({ latitude, longitude }) => ({ latitude: round6(latitude), longitude: round6(longitude) })),
  };
}

const round6 = value => Math.round(value * 1e6) / 1e6;

// 지도에 그리기 가볍도록 10m 안쪽 점은 버리고, 그래도 많으면 고르게 솎아 최대 1000개로 줄인다.
function thin(points, minGapM = 10, maxPoints = 1000) {
  const kept = [points[0]];
  for (const point of points.slice(1, -1)) if (haversineM(kept.at(-1), point) >= minGapM) kept.push(point);
  kept.push(points.at(-1));
  if (kept.length <= maxPoints) return kept;
  const step = (kept.length - 1) / (maxPoints - 1);
  return Array.from({ length: maxPoints }, (_, i) => kept[Math.round(i * step)]);
}

const ids = await courseIds();
await mkdir(GPX_DIR, { recursive: true });
const courses = [];
for (const id of ids) {
  try {
    const file = join(GPX_DIR, `${id}.gpx`);
    const cached = process.argv.includes('--refresh') ? null : await readFile(file, 'utf8').catch(() => null);
    const gpx = cached ?? await fetchText(`${BASE}/api/courses/${id}/gpx`);
    if (!cached) {
      await writeFile(file, gpx);
      await new Promise(resolve => setTimeout(resolve, 300)); // 사이트에 부담을 주지 않도록 천천히
    }
    const course = parseGpx(id, gpx);
    if (course) courses.push(course);
    else console.warn(`경로가 없어서 건너뜀: ${id}`);
  } catch (error) {
    console.warn(`받지 못함: ${id} (${error.message})`);
  }
}
await writeFile(join(OUT_DIR, 'courses.json'), JSON.stringify(courses));
console.log(`코스 ${courses.length}개 저장: ${join(OUT_DIR, 'courses.json')}`);
