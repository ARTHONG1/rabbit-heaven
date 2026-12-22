// 지옥도: 용암 바다 위 현무암 섬들. 천국 세계(heaven-world.js)와 같은 API
import { fbm, smooth, clamp, mix } from './math.js';

export const NAME = 'hell', WORLD = 180;
export const LAVA_Y = -14, FLOOR_Y = LAVA_Y, CLOUD_Y = LAVA_Y, UNDER_Y = -30, GRASS_MIN = 1e9;
// 9층 원뿔 계단 (반지름이 등차수열 6, 10, …, 38) — 바닥 가운데에 천국 포털
export const CONE = { x: 0, z: 40, y: 2, r0: 6, dr: 4, n: 9, step: 0.9 };
export const PLAZA = { x: -62, z: -30, r: 17, y: 5 };      // 주상절리 육각 광장
export const MIRROR = { x: 62, z: -56, r: 8, y: 3 };       // 업경대: 용암 못 위 흑요석 거울
export const TOWER = { x: 4, z: -112, y: 9 };               // 불의 탑 + 정십이면체
export const GATE = { x: -34, z: -76, ry: 0.9 };            // 시왕의 문
export const BRIDGE = { x: 44, z0: -3, z1: -30.5, sag: 2.2, w: 2.6 }; // 현수선 사슬 다리
export const PORTAL = { x: CONE.x, z: CONE.z, ry: Math.PI };
export const SPAWN = { x: CONE.x, z: CONE.z - 9, ry: Math.PI }; // 포털로 처음 들어온 자리와 같음
export const BLOCK_GATE = { x: 86, z: -60, ry: 0 }; // 감옥 문턱, +Z 쪽이 바깥
export const BLOCK = { x: BLOCK_GATE.x, z: BLOCK_GATE.z - 9, y: 4.5, r: 8.4 };
export const FALL_Y = LAVA_Y - 0.3; // 용암에 닿자마자 시작 자리로

export const ISLANDS = [
  [0, 40, 54, 48], [-62, -30, 30, 28], [62, -54, 30, 30], [4, -112, 34, 30], [-40, -96, 18, 16], [76, 54, 18, 16],
  [BLOCK.x, BLOCK.z, 17, 17],
];
export const PATHS = [
  [[-30, 22], [-44, 6], [-54, -8], [-60, -14]],                 // 원뿔 → 육각 광장
  [[-60, -46], [-48, -66], [-34, -76], [-20, -94], [-8, -106]], // 광장 → 시왕의 문 → 불의 탑
  [[22, -104], [40, -90], [54, -76], [60, -66]],                // 탑 → 업경대
  [[28, 26], [38, 20], [44, 15]],                                // 원뿔 → 사슬 다리 북쪽
  [[44, -35], [50, -41], [56, -46]],                            // 다리 남쪽 → 업경대
  [[50, -41], [70, -39], [BLOCK_GATE.x, -45], [BLOCK_GATE.x, BLOCK_GATE.z]], // 못 바깥쪽 → 감옥
];

function resample(pts, step = 1.5) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], n = Math.max(2, Math.ceil(Math.hypot(bx - ax, bz - az) / step));
    for (let k = 0; k < n; k++) out.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n]);
  }
  out.push(pts[pts.length - 1]);
  return out;
}
export const PATH_PTS = PATHS.map((p) => resample(p));
const PF = { half: 160, res: 0.5, n: 641 };
const PD = new Float32Array(PF.n * PF.n).fill(99);
let baked = false;
function bakePaths() {
  const { half, res, n } = PF, R = 9;
  for (const pts of PATH_PTS) for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], dx = bx - ax, dz = bz - az, dd = dx * dx + dz * dz || 1;
    const x0 = Math.max(0, Math.floor((Math.min(ax, bx) - R + half) / res)), x1 = Math.min(n - 1, Math.ceil((Math.max(ax, bx) + R + half) / res));
    const z0 = Math.max(0, Math.floor((Math.min(az, bz) - R + half) / res)), z1 = Math.min(n - 1, Math.ceil((Math.max(az, bz) + R + half) / res));
    for (let gz = z0; gz <= z1; gz++) for (let gx = x0; gx <= x1; gx++) {
      const x = gx * res - half, z = gz * res - half, t = clamp(((x - ax) * dx + (z - az) * dz) / dd, 0, 1);
      const d = Math.hypot(x - ax - dx * t, z - az - dz * t), k = gz * n + gx;
      if (d < PD[k]) PD[k] = d;
    }
  }
  baked = true;
}
export function pathDist(x, z) {
  if (!baked) bakePaths();
  const { half, res, n } = PF, fx = (x + half) / res, fz = (z + half) / res;
  if (fx < 0 || fz < 0 || fx >= n - 1 || fz >= n - 1) return 99;
  const ix = fx | 0, iz = fz | 0, tx = fx - ix, tz = fz - iz, k = iz * n + ix;
  return mix(mix(PD[k], PD[k + 1], tx), mix(PD[k + n], PD[k + n + 1], tx), tz);
}

export function land(x, z) {
  let s = 0;
  for (let i = 0; i < ISLANDS.length; i++) {
    const [cx, cz, rx, rz] = ISLANDS[i];
    // 3옥타브 fbm은 [-.875,.875]. 최대한 넓어진 섬 밖은 기여가 0이다.
    const dx = (x - cx) / rx, dz = (z - cz) / rz;
    if (dx * dx + dz * dz > 2.56) continue; // 1.6 × (1 - .26 × 1.375) > 1
    const d = Math.hypot(dx, dz) * (1 + 0.26 * (fbm(x / 19 - i, z / 19 + i, 3) - 0.5));
    if (d <= 0.9) return 1;
    s = Math.max(s, smooth(1.0, 0.9, d));
  }
  if (baked) s = Math.max(s, smooth(3.4, 2.4, pathDist(x, z)));
  return s;
}

const gauss = (x, z, cx, cz, s) => Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (2 * s * s));
// 원뿔 계단 높이: 고리마다 step씩 올라감 (경계는 1.2m 경사로 → 걸어서 오를 수 있음)
export function coneH(d) {
  let h = CONE.y;
  for (let k = 0; k < CONE.n; k++) h += CONE.step * smooth(CONE.r0 + CONE.dr * k - 0.6, CONE.r0 + CONE.dr * k + 0.6, d);
  return h;
}
function rawHeight(x, z) {
  let h = 3 + 4 * fbm(x / 70, z / 70, 4) + 0.9 * fbm(x / 13, z / 13, 3);
  h += 10 * gauss(x, z, TOWER.x, TOWER.z - 12, 20) + 6 * gauss(x, z, 76, 54, 12);
  return h;
}
export function heightExact(x, z) {
  if (!baked) bakePaths();
  const L = land(x, z);
  if (L === 0) return UNDER_Y + 5 * fbm(x / 9, z / 9, 2);
  let h = rawHeight(x, z);
  h = mix(h, 4 + 2 * fbm(x / 40, z / 40, 2), smooth(6, 1.8, pathDist(x, z)) * 0.7);
  const dc = Math.hypot(x - CONE.x, z - CONE.z), rim = CONE.r0 + CONE.dr * (CONE.n - 1);
  h = mix(h, coneH(dc), smooth(rim + 8, rim + 1, dc));
  h = mix(h, PLAZA.y, smooth(PLAZA.r + 8, PLAZA.r + 1, Math.hypot(x - PLAZA.x, z - PLAZA.z)));
  h = mix(h, TOWER.y, smooth(13, 8, Math.hypot(x - TOWER.x, z - TOWER.z)));
  // 업경대 용암 못: 둘레 둑 + 움푹한 못 (바닥은 용암 빛)
  const dm = Math.hypot(x - MIRROR.x, z - MIRROR.z);
  h = mix(h, MIRROR.y, smooth(MIRROR.r + 10, MIRROR.r + 3, dm));
  h = mix(h, MIRROR.y - 1.6, smooth(MIRROR.r + 0.5, MIRROR.r - 1, dm));
  // 원형 기초와 문 앞 복귀 지점까지 평탄하게 다진다.
  const yard = Math.hypot(x - BLOCK.x, z - clamp(z, BLOCK.z, BLOCK_GATE.z + 4));
  h = mix(h, BLOCK.y, smooth(16, 10, yard));
  return L >= 0.999 ? h : mix(UNDER_Y + 5 * fbm(x / 9, z / 9, 2), h, smooth(0.0, 0.35, L));
}

// 높이 격자 (천국과 같은 1m, ±180m)
export const HF = { half: WORLD, res: 1, n: WORLD * 2 + 1 };
export const HGRID = new Float32Array(HF.n * HF.n);
export function bakeHeights() {
  const { half, res, n } = HF;
  for (let gz = 0; gz < n; gz++) for (let gx = 0; gx < n; gx++) HGRID[gz * n + gx] = heightExact(gx * res - half, gz * res - half);
}
export function height(x, z) {
  const { half, res, n } = HF;
  const fx = clamp((x + half) / res, 0, n - 1.001), fz = clamp((z + half) / res, 0, n - 1.001);
  const ix = fx | 0, iz = fz | 0, tx = fx - ix, tz = fz - iz, k = iz * n + ix;
  if (tx + tz < 1) return HGRID[k] + (HGRID[k + 1] - HGRID[k]) * tx + (HGRID[k + n] - HGRID[k]) * tz;
  return HGRID[k + n + 1] + (HGRID[k + n] - HGRID[k + n + 1]) * (1 - tx) + (HGRID[k + 1] - HGRID[k + n + 1]) * (1 - tz);
}

// 표면 마스크: [길, 육각 광장, 용암 못 둘레, 원뿔 계단]
export function surfaceMask(x, z) {
  const path = smooth(2.6, 1.2, pathDist(x, z) + 0.6 * fbm(x / 3, z / 3, 2));
  const plaza = smooth(PLAZA.r + 0.5, PLAZA.r - 0.5, Math.hypot(x - PLAZA.x, z - PLAZA.z));
  const pond = smooth(MIRROR.r + 0.6, MIRROR.r - 0.6, Math.hypot(x - MIRROR.x, z - MIRROR.z));
  const cone = smooth(CONE.r0 + CONE.dr * (CONE.n - 1) + 1, CONE.r0 + CONE.dr * (CONE.n - 1) - 1, Math.hypot(x - CONE.x, z - CONE.z));
  return [path, plaza, pond, cone];
}

// 현수선 사슬 다리: y = a·cosh(u/a) (u = 가운데로부터 거리). sag가 되도록 a를 이분법으로
const SPAN = Math.abs(BRIDGE.z1 - BRIDGE.z0) / 2;
export const CAT_A = (() => { let lo = 1, hi = 500; for (let i = 0; i < 60; i++) { const a = (lo + hi) / 2; if (a * (Math.cosh(SPAN / a) - 1) > BRIDGE.sag) lo = a; else hi = a; } return (lo + hi) / 2; })();
export function bridgeY(t) {
  const base = mix(height(BRIDGE.x, BRIDGE.z0), height(BRIDGE.x, BRIDGE.z1), t);
  const u = (t - 0.5) * 2 * SPAN;
  return base + CAT_A * (Math.cosh(u / CAT_A) - Math.cosh(SPAN / CAT_A)) + 0.15;
}
export function onBridge(x, z) {
  if (Math.abs(x - BRIDGE.x) > BRIDGE.w / 2 - 0.25) return -1;
  const t = (z - BRIDGE.z0) / (BRIDGE.z1 - BRIDGE.z0);
  return t >= -0.02 && t <= 1.02 ? clamp(t, 0, 1) : -1;
}
export function groundY(x, z) {
  const t = onBridge(x, z);
  if (t >= 0) return Math.max(bridgeY(t), height(x, z));
  return height(x, z);
}
// 원형 외벽에 돌출한 문틀. 통로는 문턱 안쪽까지 비우되 카메라는 인방을 통과하지 못한다.
function blockWall(x, z, h) {
  const dx = Math.abs(x - BLOCK_GATE.x), dz = z - BLOCK_GATE.z;
  if (dx > 10 || dz > 2 || dz < -19 || h > 12) return false;
  if (dx <= 2.3 && dz >= -3 && h < 5.2) return false;
  return (dx < 5.3 && dz >= -4 && h < 9.5) || Math.hypot(dx, z - BLOCK.z) < BLOCK.r + 1;
}
export function blocked(x, z) {
  return Math.hypot(x - MIRROR.x, z - MIRROR.z) < MIRROR.r - 0.3 || blockWall(x, z, 0);
}
export function cameraBlocked(x, y, z) { return blockWall(x, z, y - BLOCK.y); }

export const OBSTACLES = [];
export const LANDMARKS = {};
export const WATER_Y = -200; // 물 없음 (물 파이프라인은 화면 밖 작은 사각형)

// 효과 배치: 용암 폭포(섬 가장자리, kind 0), 불기둥(kind 1)
export function fx(W, inst, edgeAt) {
  const falls = [[0, 0.4, 6], [0, 2.6, 5], [1, 3.4, 6], [2, 0.2, 5], [3, 1.9, 7], [4, 3.9, 4], [5, 5.6, 4]];
  for (const [ii, a, wdt] of falls) {
    const [cx, cz] = ISLANDS[ii], [x, y, z] = edgeAt(W, cx, cz, a);
    inst.push(x, y + 0.3, z, 0, a, wdt, y - LAVA_Y + 2, 0);
  }
  inst.push(TOWER.x, TOWER.y + 18, TOWER.z, 1, 2.2, 60, 0, 0);
  inst.push(MIRROR.x, MIRROR.y - 1.4, MIRROR.z, 1, 3.0, 9, 0, 0);
  inst.push(PORTAL.x, height(PORTAL.x, PORTAL.z), PORTAL.z, 1, 2.6, 24, 0, 0);
}
