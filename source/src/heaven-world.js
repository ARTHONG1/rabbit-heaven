// 달토끼의 기하정원 — 월드 배치와 지형 함수
import { fbm, smooth, clamp, mix } from './math.js';

export const WORLD = 180;          // 지형 한 변의 절반 (m)
export const WATER_Y = 0.0;        // 연못 수면
export const PLAZA = { x: 0, z: 0, r: 21, y: 1.6 };
export const POND = { x: -62, z: -26, rx: 30, rz: 22 };
export const BURROW = { x: 0, z: 74, face: Math.PI };   // 굴 입구, 북쪽(-z)을 봄
export const OBS = { x: 34, z: -132, y: 0 };            // 관측소 (y는 아래서 계산)
export const MEADOW = { x: 58, z: -46, r: 26 };
export const BRIDGE = { x: -62, z0: -1, z1: -51, rise: 4.2, w: 3.2 };

export const LODGE_GATE = { x: -61, z: -109, ry: 0 };

// 산책로: 제어점 [x, z]
export const PATHS = [
  // 굴 → 벌집 광장
  [[0, 70], [3, 58], [5, 44], [1, 32], [0, 21]],
  // 광장 → 연못 북쪽 → 포물선 다리
  [[-17, -12], [-30, -6], [-46, 3], [-58, 4], [-62, 0]],
  // 다리 남쪽 → 숲길 → 관측소
  [[-62, -50], [-60, -62], [-48, -82], [-26, -100], [-2, -114], [16, -124], [27, -130]],
  // 광장 → 나선 꽃밭 → 관측소 (두 번째 갈래)
  [[17, -12], [30, -24], [42, -36], [58, -46], [66, -66], [58, -92], [46, -114], [38, -126]],
  // 꽃밭 ↔ 광장 동쪽 집들
  [[21, 4], [36, 6], [50, -6], [58, -20], [58, -46]],
];

// 경로 위 점들 (조밀하게 리샘플)
function resample(pts, step = 1.5) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    const len = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const n = Math.max(2, Math.ceil(len / step));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      const cr = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([cr(p0[0], p1[0], p2[0], p3[0]), cr(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}
export const PATH_PTS = PATHS.map((p) => resample(p));

// 경로 거리장: 선분을 격자에 래스터화 (0.5m, ±160m)
export const PF = { half: 160, res: 0.5, n: 641 };
const PD = new Float32Array(PF.n * PF.n).fill(99);
const PH = new Float32Array(PF.n * PF.n);
let pathBaked = false;
function bakePaths() {
  const { half, res, n } = PF, R = 9;
  PATH_PTS.forEach((pts, pi) => {
    const hs = PATH_H[pi];
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
      const dx = bx - ax, dz = bz - az, dd = dx * dx + dz * dz;
      const x0 = Math.max(0, Math.floor((Math.min(ax, bx) - R + half) / res));
      const x1 = Math.min(n - 1, Math.ceil((Math.max(ax, bx) + R + half) / res));
      const z0 = Math.max(0, Math.floor((Math.min(az, bz) - R + half) / res));
      const z1 = Math.min(n - 1, Math.ceil((Math.max(az, bz) + R + half) / res));
      for (let gz = z0; gz <= z1; gz++) for (let gx = x0; gx <= x1; gx++) {
        const x = gx * res - half, z = gz * res - half;
        const t = clamp(((x - ax) * dx + (z - az) * dz) / dd, 0, 1);
        const d = Math.hypot(x - ax - dx * t, z - az - dz * t);
        const k = gz * n + gx;
        if (d < PD[k]) { PD[k] = d; PH[k] = mix(hs[i], hs[i + 1], t); }
      }
    }
  });
  pathBaked = true;
}
function sampleField(F, x, z) {
  const { half, res, n } = PF;
  const fx = (x + half) / res, fz = (z + half) / res;
  if (fx < 0 || fz < 0 || fx >= n - 1 || fz >= n - 1) return F === PD ? 99 : 0;
  const ix = fx | 0, iz = fz | 0, tx = fx - ix, tz = fz - iz, k = iz * n + ix;
  return mix(mix(F[k], F[k + 1], tx), mix(F[k + n], F[k + n + 1], tx), tz);
}
export function pathDist(x, z) { return sampleField(PD, x, z); }

const gauss = (x, z, cx, cz, s) => Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (2 * s * s));

// 천국도: 떠 있는 섬들 [x, z, rx, rz]. 섬 사이는 구름바다 위 허공
export const CLOUD_Y = -14, UNDER_Y = -34;
export const ISLANDS = [
  [0, 28, 50, 56], [40, 4, 22, 20], [-62, -26, 44, 38], [58, -46, 36, 34],
  [-34, -94, 26, 22], [62, -96, 20, 20], [34, -132, 32, 30], [-6, -118, 14, 12],
  [LODGE_GATE.x, LODGE_GATE.z, 20, 19], // 숲섬과 맞닿는 외곽 언덕
];
// 섬 마스크 0..1 (가장자리는 노이즈로 들쭉날쭉) + 길(구름 위 오솔길)
export function land(x, z) {
  let s = 0;
  for (let i = 0; i < ISLANDS.length; i++) {
    const [cx, cz, rx, rz] = ISLANDS[i];
    // 3옥타브 fbm은 [-.875,.875]. 최대한 넓어진 섬 밖은 기여가 0이다.
    const dx = (x - cx) / rx, dz = (z - cz) / rz;
    if (dx * dx + dz * dz > 2.56) continue; // 1.6 × (1 - .26 × 1.375) > 1
    const d = Math.hypot(dx, dz) * (1 + 0.22 * (fbm(x / 23 + i, z / 23 - i, 3) - 0.5));
    if (d <= 0.9) return 1;
    s = Math.max(s, smooth(1.0, 0.9, d));
  }
  if (pathBaked) s = Math.max(s, smooth(3.6, 2.6, sampleField(PD, x, z)));
  return s;
}

// 섬 윗면 지형 (평탄화 전)
function rawHeight(x, z) {
  let h = 2.2 + 3.2 * fbm(x / 90, z / 90, 4) + 0.6 * fbm(x / 17, z / 17, 3);
  h += 24 * gauss(x, z, OBS.x, OBS.z, 34) + 10 * gauss(x, z, OBS.x - 30, OBS.z + 10, 30);
  h += 13 * gauss(x, z, BURROW.x, BURROW.z + 16, 22) + 6 * gauss(x, z, -40, 70, 30);
  h += 9 * gauss(x, z, 110, 20, 40) + 12 * gauss(x, z, -120, -90, 45);
  // 연못 분지
  const pd = Math.hypot((x - POND.x) / POND.rx, (z - POND.z) / POND.rz);
  h = mix(h, -3.2 + 1.2 * pd * pd, smooth(1.35, 0.85, pd));
  return h;
}

// 경로 높이: 경로 중심선을 따라 부드럽게 한 원지형
const PATH_H = PATH_PTS.map((pts) => {
  const hs = pts.map(([x, z]) => rawHeight(x, z));
  for (let it = 0; it < 12; it++) for (let i = 1; i < hs.length - 1; i++) hs[i] = (hs[i - 1] + hs[i] * 2 + hs[i + 1]) / 4;
  return hs;
});

function pathInfo(x, z) {
  if (!pathBaked) bakePaths();
  return [sampleField(PD, x, z), sampleField(PH, x, z)];
}

// 산장 앞 석재 테라스만 평평하게 하고 뒤쪽 기단은 원래 비탈에 묻는다.
const meadowY = rawHeight(MEADOW.x, MEADOW.z);
const lodgeY = rawHeight(LODGE_GATE.x, LODGE_GATE.z);
function terraceDist(x, z) {
  return Math.max(Math.abs(x - LODGE_GATE.x) - 8, Math.abs(z - LODGE_GATE.z + 1) - 3);
}

// 최종 지형 높이 (굽기 전, 정확한 계산)
export function heightExact(x, z) {
  if (!pathBaked) bakePaths();
  const L = land(x, z);
  if (L === 0) return UNDER_Y + 6 * fbm(x / 9, z / 9, 2);
  let h = rawHeight(x, z);
  const [pd, ph] = pathInfo(x, z);
  h = mix(h, ph, smooth(6.5, 1.8, pd));
  const dp = Math.hypot(x - PLAZA.x, z - PLAZA.z);
  h = mix(h, PLAZA.y, smooth(PLAZA.r + 9, PLAZA.r + 1, dp));
  const dm = Math.hypot(x - MEADOW.x, z - MEADOW.z);
  h = mix(h, meadowY + 0.2 * fbm(x / 8, z / 8, 2), smooth(MEADOW.r + 10, MEADOW.r - 4, dm) * 0.8);
  const dob = Math.hypot(x - OBS.x, z - OBS.z);
  h = mix(h, OBS_TOP, smooth(17, 11, dob));
  // 굴 앞 마당: 입구를 향해 완만하게
  const db = Math.hypot(x - BURROW.x, z - (BURROW.z - 2));
  h = mix(h, BURROW_Y, smooth(9, 4, db));
  // 굴 바닥: 터널 안을 평평하게 파냄
  const inZ = smooth(BURROW.z - 3, BURROW.z, z) * smooth(BURROW.z + 16, BURROW.z + 14, z);
  h = mix(h, BURROW_Y, smooth(3.4, 2.4, Math.abs(x - BURROW.x)) * inZ);
  // 현관을 감싸는 능선. 숲길과 출발점에서 문을 가리되 점프 없이 넘을 수 있다.
  const lx = x - LODGE_GATE.x, lz = z - LODGE_GATE.z;
  const ridge = smooth(12, 1, Math.hypot(lx - 13, lz - 11));
  const hill = smooth(12, 1, Math.hypot((lx - 5) * .85, lz - 16));
  h += 7.4 * (hill + ridge * (1 - hill));
  h = mix(h, lodgeY, smooth(4, 0, terraceDist(x, z)));
  // 섬 가장자리: 절벽으로 뚝 떨어짐
  return L >= 0.999 ? h : mix(UNDER_Y + 6 * fbm(x / 9, z / 9, 2), h, smooth(0.0, 0.35, L));
}
const OBS_TOP = rawHeight(OBS.x, OBS.z) - 1.5;
const BURROW_Y = rawHeight(BURROW.x, BURROW.z - 6) + 0.2;
OBS.y = OBS_TOP;
BURROW.y = BURROW_Y;

// 높이 격자 (1m, ±300m) — 지형 메시와 충돌이 같은 값을 봄
export const HF = { half: WORLD, res: 1, n: WORLD * 2 + 1 };
export const HGRID = new Float32Array(HF.n * HF.n);
export function bakeHeights() {
  const { half, res, n } = HF;
  for (let gz = 0; gz < n; gz++) for (let gx = 0; gx < n; gx++) {
    HGRID[gz * n + gx] = heightExact(gx * res - half, gz * res - half);
  }
}
export function height(x, z) {
  const { half, res, n } = HF;
  const fx = clamp((x + half) / res, 0, n - 1.001), fz = clamp((z + half) / res, 0, n - 1.001);
  const ix = fx | 0, iz = fz | 0, tx = fx - ix, tz = fz - iz, k = iz * n + ix;
  // 메시와 같은 삼각형 분할로 보간
  if (tx + tz < 1) return HGRID[k] + (HGRID[k + 1] - HGRID[k]) * tx + (HGRID[k + n] - HGRID[k]) * tz;
  return HGRID[k + n + 1] + (HGRID[k + n] - HGRID[k + n + 1]) * (1 - tx) + (HGRID[k + 1] - HGRID[k + n + 1]) * (1 - tz);
}

// 지형 표면 마스크: [경로, 광장, 물가 모래, 꽃밭]
export function surfaceMask(x, z) {
  const [pd] = pathInfo(x, z);
  const path = Math.max(smooth(1.5, 0, terraceDist(x, z)), smooth(2.6, 1.2, pd + 0.6 * fbm(x / 3, z / 3, 2)));
  const plaza = smooth(PLAZA.r + 0.5, PLAZA.r - 0.5, Math.hypot(x - PLAZA.x, z - PLAZA.z));
  const pdn = Math.hypot((x - POND.x) / POND.rx, (z - POND.z) / POND.rz);
  const shore = smooth(1.12, 0.92, pdn + 0.08 * fbm(x / 5, z / 5, 2));
  const meadow = smooth(MEADOW.r + 2, MEADOW.r - 3, Math.hypot(x - MEADOW.x, z - MEADOW.z));
  return [path, plaza, shore, meadow];
}

// 포물선 다리: z 방향으로 연못을 건넘. y = 4h·t(1-t)
export function bridgeY(t) {
  const base = mix(height(BRIDGE.x, BRIDGE.z0), height(BRIDGE.x, BRIDGE.z1), t);
  return base + 4 * BRIDGE.rise * t * (1 - t) + 0.15;
}
export function onBridge(x, z) {
  if (Math.abs(x - BRIDGE.x) > BRIDGE.w / 2 - 0.25) return -1;
  const t = (z - BRIDGE.z0) / (BRIDGE.z1 - BRIDGE.z0);
  return t >= -0.02 && t <= 1.02 ? clamp(t, 0, 1) : -1;
}

// 원기둥 장애물 [x, z, r] — world-build에서 채움
export const OBSTACLES = [];
export const LANDMARKS = {};

// 걷기 가능한 지면 높이 (다리 포함)
export function groundY(x, z) {
  const t = onBridge(x, z);
  if (t >= 0) return Math.max(bridgeY(t), height(x, z));
  return height(x, z);
}

// 천국: 출발·복귀 지점, 걷기 금지 구역(연못 깊은 곳), 지옥으로 가는 포털 (달궁 섬 가장자리)
export const NAME = 'heaven', FLOOR_Y = CLOUD_Y, GRASS_MIN = 0.15;
export const SPAWN = { x: 0, z: 60, ry: Math.PI };
export const PORTAL = { x: 8, z: -128, ry: Math.PI / 2 };
export function cameraBlocked(x, y, z) {
  return y < lodgeY + 8 && Math.abs(x - LODGE_GATE.x) < 8.1 && z > LODGE_GATE.z - 9.45 && z < LODGE_GATE.z - .55;
}
export function blocked(x, z) {
  // 산장 외벽과 현관 양옆. 문턱을 지나 안쪽 2.5m까지는 들어갈 수 있다.
  const dx = Math.abs(x - LODGE_GATE.x), dz = z - LODGE_GATE.z;
  if (dx < 8.1 && dz > -9.45 && dz < -0.55 && (dx > 2.2 || dz < -2.5)) return true;
  if (dx > 2.4 && dx < 3.9 && dz >= -0.55 && dz < 0.85) return true;
  return Math.hypot((x - POND.x) / POND.rx, (z - POND.z) / POND.rz) < 1.1 && height(x, z) < WATER_Y - 0.35;
}

export { winterLights, winterDoors } from './winter-world.js';
