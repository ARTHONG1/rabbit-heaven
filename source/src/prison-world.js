// 유배지: 밤바다 위 바위섬의 감옥. 높은 콘크리트 담, 철조망, 감시탑, 쇠창살 감방 (천국·지옥과 같은 API)
import { fbm, smooth, clamp, mix } from './math.js';

export const NAME = 'exile', WORLD = 180;
export const SEA_Y = -14, FLOOR_Y = SEA_Y, CLOUD_Y = SEA_Y, UNDER_Y = -30, GRASS_MIN = 1e9;
export const WALL = 46;                                   // 바깥 담 (정사각형 반폭)
export const YARD_Y = 2;                                  // 운동장 높이
export const CELLS_N = { x0: -38, x1: 38, z0: -44, z1: -28 }; // 북쪽 감방동 (창살이 z1 쪽 운동장을 봄)
export const CELLS_W = { x0: -44, x1: -30, z0: -20, z1: 22 }; // 서쪽 감방동 (창살이 x1 쪽)
export const HALL = { x0: 28, x1: 44, z0: -20, z1: 8 };       // 동쪽 식당·관리동
export const COURT = { x: 8, z: 8, w: 15, d: 26 };            // 농구장 (운동장 가운데)
export const GATE = { x: 0, z: WALL };                         // 남쪽 정문 (닫힘)
export const TOWERS = [[-WALL + 2, -WALL + 2], [WALL - 2, -WALL + 2], [-WALL + 2, WALL - 2], [WALL - 2, WALL - 2]];
export const PORTAL = { x: 9999, z: 9999, ry: 0 };            // 유배지에는 나가는 포털이 없다
export const ARRIVE = { x: 0, z: 22, ry: Math.PI };           // 도착: 운동장 남쪽, 감방동을 봄
export const SPAWN = ARRIVE;
export const ISLANDS = [[0, 0, 62, 62]];

const inRect = (x, z, r, pad = 0) => x > r.x0 - pad && x < r.x1 + pad && z > r.z0 - pad && z < r.z1 + pad;
export function land(x, z) {
  const d = Math.max(Math.abs(x), Math.abs(z)) / 62 + 0.12 * (fbm(x / 17, z / 17, 3) - 0.5);
  return smooth(1.0, 0.9, d);
}
export function heightExact(x, z) {
  const m = Math.max(Math.abs(x), Math.abs(z));
  const rock = YARD_Y + 1.5 * fbm(x / 9, z / 9, 3) - 0.5 + 3 * smooth(WALL + 4, 60, m) * fbm(x / 20 + 3, z / 20, 3);
  const h = mix(rock, YARD_Y, smooth(WALL + 5, WALL + 1, m));
  const L = land(x, z);
  return L >= 0.999 ? h : mix(UNDER_Y + 5 * fbm(x / 9, z / 9, 2), h, smooth(0.0, 0.35, L));
}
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
export const groundY = height;
export const onBridge = () => -1;
export const pathDist = () => 99;
// 표면 마스크: [운동장 콘크리트, 농구장 선, 감방동 바닥, 0]
export function surfaceMask(x, z) {
  const m = Math.max(Math.abs(x), Math.abs(z));
  const yard = smooth(WALL + 1.5, WALL, m);
  const cx = Math.abs(x - COURT.x), cz = Math.abs(z - COURT.z), hw = COURT.w / 2, hd = COURT.d / 2;
  const edge = Math.min(Math.abs(cx - hw), cx < hw + 0.1 ? Math.abs(cz - hd) : 9, cx < hw ? Math.abs(cz) : 9, Math.abs(Math.hypot(cx, cz) - 3));
  const court = cx < hw + 0.2 && cz < hd + 0.2 ? smooth(0.12, 0.04, edge) : 0;
  const floor = inRect(x, z, CELLS_N, 0.5) || inRect(x, z, CELLS_W, 0.5) || inRect(x, z, HALL, 0.5) ? 1 : 0;
  return [yard, court, floor, 0];
}
// 담 밖과 건물 안으로는 못 간다 (감방은 창살 밖에서 들여다보기만)
export function blocked(x, z) {
  if (Math.abs(x) > WALL - 1.2 || Math.abs(z) > WALL - 1.2) return true;
  if (inRect(x, z, CELLS_N, 0.6) || inRect(x, z, CELLS_W, 0.6) || inRect(x, z, HALL, 0.6)) return true;
  for (const [tx, tz] of TOWERS) if (Math.abs(x - tx) < 3.6 && Math.abs(z - tz) < 3.6) return true;
  return false;
}
export const OBSTACLES = [];
export const LANDMARKS = {};
export const WATER_Y = -200;

// 효과: 감시탑 탐조등 빛기둥(kind 1), 정문 위 경고등
export function fx(W, inst) {
  for (const [x, z] of TOWERS) inst.push(x, YARD_Y + 11.5, z, 1, 1.6, 14, 0, 0);
  inst.push(GATE.x, YARD_Y + 8, GATE.z - 1, 1, 1.2, 6, 0, 0);
}
