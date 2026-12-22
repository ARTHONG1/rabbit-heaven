// 유배지: 밤바다 위 바위섬의 둥근 감옥. 넓은 원형 운동장을 높은 쇠창살 울타리가 빙 둘러싸고,
// 가운데에는 사방을 감시하는 원형 감시탑(판옵티콘)이 있다. (천국·지옥과 같은 API)
import { HALL, hallFloor, hallBlocked, hallCamera, sheltered } from './exile-hall.js';
import { fbm, smooth, clamp, mix } from './math.js';

export const NAME = 'exile', WORLD = 180;
export const SEA_Y = -14, FLOOR_Y = SEA_Y, CLOUD_Y = SEA_Y, UNDER_Y = -30, GRASS_MIN = 1e9;
export const RING = 54;                                   // 쇠창살 울타리 반지름 (원 둘레 ≈ 339m)
export const WALL = RING;                                 // (옛 이름 호환)
export const YARD_Y = 2;                                  // 운동장 높이
export const CORE = 5;                                    // 가운데 감시탑 반지름
export const COURT = { x: 0, z: -28, w: 15, d: 26 };      // 농구장
export const FLOODS = [0, 1, 2, 3, 4, 5].map((i) => [Math.sin(i * Math.PI / 3 + 0.5) * 34, Math.cos(i * Math.PI / 3 + 0.5) * 34]);
export const TOWERS = [0, 1, 2, 3].map((i) => [Math.sin(i * Math.PI / 2 + Math.PI / 4) * (RING + 7), Math.cos(i * Math.PI / 2 + Math.PI / 4) * (RING + 7)]);
export const TABLET = { x: Math.sin(2.55) * 49, z: Math.cos(2.55) * 49 }; // 히든 마방진 석판 (울타리 구석, 드럼통 뒤)
export const LIGHTHOUSE = { x: 0, z: -67 };                   // 남쪽 바위 끝 등대
export const PORTAL = { x: 9999, z: 9999, ry: 0 };            // 유배지에는 나가는 포털이 없다 (이겨야만 탈출)
export const ARRIVE = { x: 0, z: HALL.z+1.9, ry: Math.PI }; // 석실에서 일식 장치를 바라봄
export const indoorsAt = sheltered;
export const cameraBlocked = (x,y,z) => hallCamera(x,y-YARD_Y,z);
export const SPAWN = ARRIVE;
export const ISLANDS = [[0, 0, 74, 74]];

export function land(x, z) {
  const d = Math.hypot(x, z) / 74 + 0.1 * (fbm(x / 17, z / 17, 3) - 0.5);
  return smooth(1.0, 0.9, d);
}
export function heightExact(x, z) {
  const r = Math.hypot(x, z);
  const L = land(x, z);
  if (L === 0) return UNDER_Y + 5 * fbm(x / 9, z / 9, 2);
  const rock = YARD_Y + 1.5 * fbm(x / 9, z / 9, 3) - 0.5 + 3 * smooth(RING + 4, 70, r) * fbm(x / 20 + 3, z / 20, 3);
  const h = mix(rock, YARD_Y, smooth(RING + 5, RING + 1, r));
  return L >= 0.999 ? h : mix(UNDER_Y + 5 * fbm(x / 9, z / 9, 2), h, smooth(0.0, 0.35, L));
}
export const HF = { half: WORLD, res: 1, n: WORLD * 2 + 1 };
export const HGRID = new Float32Array(HF.n * HF.n);
export function bakeHeights(startRow = 0, endRow = HF.n) {
  const { half, res, n } = HF;
  for (let gz = startRow; gz < endRow; gz++) for (let gx = 0; gx < n; gx++) HGRID[gz * n + gx] = heightExact(gx * res - half, gz * res - half);
}
export function height(x, z) {
  const { half, res, n } = HF;
  const fx = clamp((x + half) / res, 0, n - 1.001), fz = clamp((z + half) / res, 0, n - 1.001);
  const ix = fx | 0, iz = fz | 0, tx = fx - ix, tz = fz - iz, k = iz * n + ix;
  if (tx + tz < 1) return HGRID[k] + (HGRID[k + 1] - HGRID[k]) * tx + (HGRID[k + n] - HGRID[k]) * tz;
  return HGRID[k + n + 1] + (HGRID[k + n] - HGRID[k + n + 1]) * (1 - tx) + (HGRID[k + 1] - HGRID[k + n + 1]) * (1 - tz);
}
export const groundY = (x,z) => height(x,z)+hallFloor(x,z);
// ── 감방동 위층 복도와 철계단 (밟을 수 있는 면). build-prison.js가 같은 값으로 모델을 만든다 ──
export const CELL = { CR: RING - 4.5, DEP: 4, FH: 3.6, tiers: 3, ARCS: [[-2.2, -1.0], [0.9, 1.9]] };
export const WALK_R0 = CELL.CR - CELL.DEP / 2 - 1.5, WALK_R1 = CELL.CR - CELL.DEP / 2; // 복도 폭 1.5m
export const STAIRS = []; // [시작x, 시작z, 방향x, 방향z, 길이, 높이]
export function setTiers(n) {
  CELL.tiers = n; STAIRS.length = 0;
  if (n < 2) return;
  const r = (WALK_R0 + WALK_R1) / 2;
  for (const [a0, a1] of CELL.ARCS) for (const [a, sgn, h] of [[a0, -1, CELL.FH], [a1, 1, CELL.FH * (n - 1)]]) {
    const L = h / 0.6, tx = Math.cos(a) * sgn, tz = -Math.sin(a) * sgn;     // 복도 끝에서 바깥(원의 접선)으로 내려가는 계단
    const ex = Math.sin(a) * r, ez = Math.cos(a) * r;
    STAIRS.push(ex + tx * L, ez + tz * L, -tx, -tz, L, h);                    // 아래(시작) → 위(복도 끝)
  }
}
// 위층 복도 난간: 복도 위(높이 > 1m)에서는 안쪽 가장자리를 넘어갈 수 없음 (계단 입구는 열림)
export function rail(x, z, y, fromX, fromZ) {
  if (CELL.tiers < 2 || y < YARD_Y + 1) return false;
  const r0 = Math.hypot(fromX, fromZ), r = Math.hypot(x, z);
  if (!(r0 >= WALK_R0 - 0.05 && r < WALK_R0)) return false;
  for (let k = 0; k < STAIRS.length; k += 6) { const dx = x - STAIRS[k], dz = z - STAIRS[k + 1], u = dx * STAIRS[k + 2] + dz * STAIRS[k + 3];
    if (u > -0.2 && u < STAIRS[k + 4] + 0.6 && Math.abs(-dx * STAIRS[k + 3] + dz * STAIRS[k + 2]) < 0.7) return false; }
  return true;
}
// 높이 yRef에서 발을 디딜 수 있는 가장 높은 면 (위층 복도·계단은 0.6m 이하로 올려다볼 때만 밟음)
export function floorAt(x, z, yRef) {
  let g = groundY(x, z);
  if (CELL.tiers < 2) return g;
  const lim = yRef + 0.6;
  for (let k = 0; k < STAIRS.length; k += 6) {
    const dx = x - STAIRS[k], dz = z - STAIRS[k + 1], u = dx * STAIRS[k + 2] + dz * STAIRS[k + 3];
    const lat = Math.abs(-dx * STAIRS[k + 3] + dz * STAIRS[k + 2]), L = STAIRS[k + 4];
    if (u < -0.2 || u > L + 0.05 || lat > 0.62) continue;
    const y = YARD_Y + Math.max(0, Math.min(1, u / L)) * STAIRS[k + 5];
    if (y <= lim && y > g) g = y;
  }
  const r = Math.hypot(x, z);
  if (r >= WALK_R0 && r <= WALK_R1 + 0.3) {
    const a = Math.atan2(x, z);
    for (const [a0, a1] of CELL.ARCS) if (a >= a0 - 0.012 && a <= a1 + 0.012)
      for (let t = 1; t < CELL.tiers; t++) { const y = YARD_Y + t * CELL.FH; if (y <= lim && y > g) g = y; }
  }
  return g;
}
export const onBridge = () => -1;
export const pathDist = () => 99;
// 표면 마스크: [운동장 콘크리트, 흰 선(농구장·감시탑 둘레 원), 감시탑 바닥, 0]
export function surfaceMask(x, z) {
  const r = Math.hypot(x, z);
  const yard = smooth(RING + 3, RING + 1, r);
  const cx = Math.abs(x - COURT.x), cz = Math.abs(z - COURT.z), hw = COURT.w / 2, hd = COURT.d / 2;
  const edge = Math.min(Math.abs(cx - hw), cx < hw + 0.1 ? Math.abs(cz - hd) : 9, cx < hw ? Math.abs(cz) : 9, Math.abs(Math.hypot(cx, cz) - 3));
  const court = cx < hw + 0.2 && cz < hd + 0.2 ? smooth(0.12, 0.04, edge) : 0;
  const ring = smooth(0.14, 0.05, Math.abs(r - (CORE + 4))) + smooth(0.14, 0.05, Math.abs(r - (RING - 3))); // 접근 금지선 두 줄
  return [yard, Math.max(court, ring), r < CORE + 0.6 ? 1 : 0, 0];
}
// 둥근 쇠창살 밖과 가운데 감시탑 안으로는 못 간다
export function blocked(x, z) {
  const r = Math.hypot(x, z);
  if (hallBlocked(x,z) || r > RING - 1.2 || r < CORE + 0.8) return true;
  if (r > WALK_R1) { const a = Math.atan2(x, z); for (const [a0, a1] of CELL.ARCS) if (a > a0 - 0.01 && a < a1 + 0.01) return true; } // 감방 창살 안쪽
  return false;
}
export const OBSTACLES = [];
export const LANDMARKS = {};
export const WATER_Y = -200;

// 효과: 감시탑 탐조등 빛기둥(kind 1) — 바깥 4개 + 가운데 탑
export function fx(W, inst) {
  for (const [x, z] of TOWERS) inst.push(x, YARD_Y + 11.5, z, 1, 1.6, 14, 0, 0);
  inst.push(0, YARD_Y + 17, 0, 1, 2, 16, 0, 0);
}
