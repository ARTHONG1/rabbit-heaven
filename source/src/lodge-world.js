// 달빛 산장. 가구의 배치와 충돌을 같은 평면도에서 가져온다. 유리도 바닥 높이는 0.
export const NAME = 'lodge', WORLD = 24, FLOOR_Y = 0, SEA_Y = -100, CLOUD_Y = -100;
export const WATER_Y = -200, UNDER_Y = -120, GRASS_MIN = 1e9;
export const SPAWN = { x: 0, z: 15, ry: Math.PI }, ARRIVE = SPAWN;
export const PORTAL = { x: 0, z: 19, ry: Math.PI };
export const ISLANDS = [[0, 0, 18, 21]], OBSTACLES = [], LANDMARKS = {};
export const HF = { half: WORLD, res: WORLD * 2, n: 2 };
export const HGRID = new Float32Array(HF.n * HF.n);
export function bakeHeights() { HGRID.fill(0); }
export const height = () => 0, heightExact = height, groundY = height, floorAt = height;
export const land = (x, z) => Math.abs(x) <= 18 && Math.abs(z) <= 21 ? 1 : 0;
export const onBridge = () => -1, pathDist = () => 99, surfaceMask = () => [1, 0, 0, 0];
export function fx() {}

// 로컬 +z가 앞. 폭·깊이는 회전 전 기준, 마지막 두 수는 천장 장식 등에 쓰는 상·하단 높이.
const turn = Math.PI / 2;
export const PLAN = [
  ['hearth', 0, -19.9, 0, 8, 2.2, 10],
  ['coffee', 0, -5, 0, 2.8, 3.6, 1.25],
  ['table', -12, 5, 0, 3, 7, 1.6],
  ['galley', 16.9, 5, -turn, 10, 2, 5],
  ['island', 11.8, 5, -turn, 6.6, 2.1, 1.7],
];
for (const s of [-1, 1]) {
  PLAN.push(
    ['sofa', s * 4.7, -5, -s * turn, 7.4, 2.4, 2.15],
    ['lamp', s * 4.7, -.15, 0, 1, 1, 3.5],
    ['books', s * 6.2, -20.35, 0, 4, 1.3, 7.6],
    ['divider', s * 8.5, -15.5, 0, .5, 11, 10],
    ['wing', s * 16.9, -10, 0, 2.2, .5, 10],
    ['wing', s * 9.6, -10, 0, 2.2, .5, 10],
    ['lintel', s * 13.25, -10, 0, 5.1, .5, 10, 6],
    ['bed', s * 13.25, -17, 0, 5, 6.5, 2.9],
    ['palm', s * 7.3, -11, 0, 1.35, 1.35, 3.6],
    ['palm', s * 15.6, 18.8, 0, 1.35, 1.35, 3.6],
    ['palm', s * 6.2, 11.9, 0, 1.35, 1.35, 3.6],
    ['console', s * 9.6, 20, Math.PI, 8, 1.6, 2.6],
    ['bench', s * 11.7, 14.9, 0, 5, 1.8, 1.1],
  );
  for (const side of [-1, 1]) PLAN.push(['nightstand', s * 13.25 + side * 3.35, -19, 0, 1.4, 1.45, 2.45]);
  for (const z of [2.6, 5, 7.4]) PLAN.push(['chair', -12 + s * 2.2, z, -s * turn, 1.52, 1.55, 2.3]);
}
for (const z of [2.8, 5, 7.2]) PLAN.push(['stool', 9.95, z, turn, 1.2, 1.2, 1.1]);

const solids = PLAN.map(([, x, z, yaw, w, d, top, bottom = 0]) => {
  const sideways = Math.abs(Math.sin(yaw)) > .5;
  return { x, z, rx: (sideways ? d : w) / 2, rz: (sideways ? w : d) / 2, top, bottom };
});
function touches(x, y, z, pad) {
  for (const b of solids) {
    if (y < b.bottom - pad || y > b.top + pad) continue;
    const dx = Math.max(0, Math.abs(x - b.x) - b.rx), dz = Math.max(0, Math.abs(z - b.z) - b.rz);
    if (dx * dx + dz * dz < pad * pad) return true;
  }
  return false;
}
export function blocked(x, z) {
  return Math.abs(x) > 17.25 || Math.abs(z) > 20.25 || touches(x, 0, z, .45);
}
export function cameraBlocked(x, y, z) {
  return Math.abs(x) > 17.6 || Math.abs(z) > 20.65 || y > 9.35 || y < .15 || touches(x, y, z, .22);
}
