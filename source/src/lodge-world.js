// 생활동. 가구의 배치와 충돌을 같은 평면도에서 가져온다. 유리도 바닥 높이는 0.
export const NAME = 'lodge', WORLD = 24, FLOOR_Y = 0, SEA_Y = -100, CLOUD_Y = -100;
export const WATER_Y = -200, UNDER_Y = -120, GRASS_MIN = 1e9;
export const SPAWN = { x: 0, z: 15, ry: Math.PI }, ARRIVE = SPAWN;
export const PORTAL = { x: 0, z: 20, ry: Math.PI };
export const ISLANDS = [[0, 0, 18, 21]], OBSTACLES = [], LANDMARKS = {};
export const HF = { half: WORLD, res: WORLD * 2, n: 2 };
export const HGRID = new Float32Array(HF.n * HF.n);
export function bakeHeights() { HGRID.fill(0); }
// 바닥 타일·전망·충돌이 같은 경계를 사용한다.
export const GLASS = { z:9, rx:6, rz:4 };
export const ENTRY = { start:14, width:8, tread:.65, rise:.18, count:4 };
export function height(x,z) {
  const {start,width,tread,rise,count}=ENTRY;
  return Math.abs(x)<=width/2 ? Math.min(count,Math.max(0,1+Math.floor((z-start)/tread+1e-9)))*rise : 0;
}
export const heightExact = height, groundY = height;
// 실내 점프 최고점은 20~60fps에서 약 2.3~2.45m. 다른 세계의 점프는 그대로 둔다.
export const JUMP_SPEED = 9.8;
export const land = (x, z) => Math.abs(x) <= 18 && Math.abs(z) <= 21 ? 1 : 0;
export const onBridge = () => -1, pathDist = () => 99, surfaceMask = () => [1, 0, 0, 0];
export function fx() {}

// 로컬 +z가 앞. 폭·깊이는 회전 전 기준, 마지막 두 수는 천장 장식 등에 쓰는 상·하단 높이.
const turn = Math.PI / 2;
export const LOUNGE = {x:-10.6,z:-6.75};
// 정면의 세 자리와 두 자리 사이를 비워 옷장까지 시선과 동선을 연결한다.
// 운동 기구 옆 두 자리는 별도 열로 둔 게임용 배치다.
export const BEDS = [
  ...[-15.6,-10.6,-5.6,6.35,11.35].map(x=>[x,-18.2,0]),
  [15.2,-12,-turn], [15.2,-7,-turn],
];
const {x:cx,z:cz}=LOUNGE;
export const PLAN = [
  ['panorama', -17.2, cz, turn, 15.9, 1.6, 8.2],
  ['sofa', cx-4.45, cz, turn, 7.4, 2.4, 2.35],
  ['coffee', cx, cz, turn, 2.8, 3.6, 2.15],
  ['wardrobe', 1.1, -20, 0, 6.1, 1.85, 7.4],
  ['treadmill', 8.85, -7.7, 0, 2.4, 4.8, 3.05],
  ['table', -12, 5.8, 0, 3, 7, 1.6],
  ['galley', 16.9, 3.25, -turn, 10, 2, 5],
  ['island', 11.8, 2, -turn, 6.6, 2.1, 1.7],
];
for(const [x,z,yaw] of BEDS) {
  PLAN.push(['bed', x,z,yaw, 2.8,5.25,1.92]);
  // 머리맡의 높은 패널과 거울만 카메라를 막고 침구 위로는 넘겨 볼 수 있다.
  const u=Math.cos(yaw), v=Math.sin(yaw);
  PLAN.push(['headboard',x-2.45*v,z-2.45*u,yaw, 2.8,.36,2.95],
            ['vanity',x+2.5*u-2*v,z-2.5*v-2*u,yaw, 1.94,1.5,5.4],
            ['seat',x+2.5*u-.8*v,z-2.5*v-.8*u,yaw, 1.01,1.01,1]);
}
for (const s of [-1, 1]) {
  PLAN.push(
    ['sofa', cx+.6, cz+s*4.99, s<0?0:Math.PI, 7.4, 2.4, 2.35],
    ['side', cx+5.1, cz+s*4.99, 0, 1.45, 1.45, 1.6],
    ['rail', s * 4.1, 17.5, 0, .2, 7, 2.15],
    ['shelves', s * 17.25, 12.4, -s * turn, 7.9, 1.3, 7],
    ['palm', s * 15.6, 18.8, 0, 1.35, 1.35, 3.6],
    ['palm', s * 7.6, 11.9, 0, 1.35, 1.35, 3.6],
    ['console', s * 9.6, 20, Math.PI, 8, 1.6, 2.6],
    ['bench', s * 11.7, 14.9, 0, 5, 1.8, 1.1],
  );
  for (const z of [3.4,5.8,8.2]) PLAN.push(['chair', -12 + s * 2.2, z, -s * turn, 1.52, 1.55, 2.3]);
}
for (const z of [-.2, 2, 4.2]) PLAN.push(['stool', 9.95, z, turn, 1.2, 1.2, 1.1]);

// 카메라용 전체 높이와 발이 닿는 면을 분리한다. 난간과 높은 가구는 항상 막는다.
const landing = new Map(Object.entries({
  bed:1.43, sofa:1.24, bench:1.1, seat:1, stool:1.12, coffee:1, table:1.6,
}));
const solids = PLAN.map(([name, x, z, yaw, w, d, top, bottom = 0]) => {
  const sideways = Math.abs(Math.sin(yaw)) > .5;
  return { name, x, z, rx: (sideways ? d : w) / 2, rz: (sideways ? w : d) / 2, top, bottom,
    surface:landing.get(name), sin:Math.sin(yaw), cos:Math.cos(yaw) };
});
const platforms = solids.filter(b=>b.surface !== undefined);
const barriers = solids.filter(b=>b.surface === undefined);
function overlaps(b,x,z,pad) {
  const dx = Math.max(0, Math.abs(x - b.x) - b.rx), dz = Math.max(0, Math.abs(z - b.z) - b.rz);
  return dx * dx + dz * dz < pad * pad;
}
function surfaceAt(b,x,z) {
  const forward=(x-b.x)*b.sin+(z-b.z)*b.cos;
  if (b.name==='bed' && forward < -1.08) return 1.86;
  if (b.name==='sofa') {
    if (forward < -.31) return 2.21;
    if (Math.abs((x-b.x)*b.cos-(z-b.z)*b.sin)>2.98) return 1.55;
  }
  return b.surface;
}
// 발의 반경을 착지와 측면 판정에 똑같이 써서 가장자리에 끼지 않게 한다.
const foot=.28;
export function floorAt(x,z) {
  let y=height(x,z);
  for (const b of platforms) if (overlaps(b,x,z,foot)) y=Math.max(y,surfaceAt(b,x,z));
  return y;
}
function touches(list,x,y,z,pad) {
  for (const b of list) {
    if (y < b.bottom - pad || y > b.top + pad) continue;
    if (overlaps(b,x,z,pad)) return true;
  }
  return false;
}
export function blocked(x, z, feet=0) {
  if (Math.abs(x)>17.25 || Math.abs(z)>20.25 || touches(barriers,x,0,z,.45)) return true;
  for (const b of platforms) if (overlaps(b,x,z,foot) && feet < surfaceAt(b,x,z)) return true;
  return false;
}
export function cameraBlocked(x, y, z) {
  return Math.abs(x) > 17.6 || Math.abs(z) > 20.65 || y > 9.35 || y < height(x,z)+.15 || touches(solids,x,y,z,.22);
}
