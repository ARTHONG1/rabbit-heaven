// 유배지 배치: 콘크리트 담 + 철조망, 감시탑, 쇠창살 감방동, 식당동, 농구장, 철문 (build-hell.js와 같은 반환 형식)
import * as W from './prison-world.js';
import { rng } from './math.js';
import { Mesh, xf, box, cyl, sphere, torus } from './mesh.js';

const CONC = [0.46, 0.45, 0.43], DARK = [0.22, 0.22, 0.23], STEEL = [0.34, 0.35, 0.37], RUST = [0.42, 0.26, 0.18];
const ORANGE = [0.85, 0.38, 0.12], LAMP = [1.0, 0.86, 0.6], RED = [1.0, 0.1, 0.06], BED = [0.30, 0.32, 0.36];

export function buildPrison(quality = 1) {
  const R = rng(4455);
  const groups = new Map();
  const add = (name, mesh, x, y, z, ry = 0, s = 1, sy = s, seed = R(), shadow = true, sz = s) => {
    if (!groups.has(name)) groups.set(name, { mesh: mesh(), list: [], shadow });
    groups.get(name).list.push(x, y, z, ry, s, sy, sz, seed);
  };
  const Y = W.YARD_Y, A = W.WALL;

  // ── 바깥 담: 6m 콘크리트 판 + 위쪽 철조망 코일, 4m마다 기둥 ──
  for (let k = -A; k < A; k += 4) for (const side of [0, 1, 2, 3]) {
    const c = k + 2, x = side === 0 ? c : side === 1 ? c : side === 2 ? -A : A, z = side === 0 ? -A : side === 1 ? A : c;
    if (side === 1 && Math.abs(c) < 5) continue; // 정문 자리
    const ry = side < 2 ? 0 : Math.PI / 2;
    add('wall', wallPanel, x, Y - 0.5, z, ry, 1, 1, R());
    add('wire', razorWire, x, Y + 6.1, z, ry, 1, 1, R(), false);
  }
  // 정문: 두꺼운 철문 + 문틀 + 빨간 경고등
  add('gate', gateMesh, W.GATE.x, Y - 0.2, W.GATE.z, 0, 1, 1, 0.5);
  // 감시탑 4개
  for (const [x, z] of W.TOWERS) add('tower', watchTower, x, Y - 0.3, z, Math.atan2(-x, -z), 1, 1, R());

  // ── 감방동: 콘크리트 뒷벽·칸막이 + 앞면 쇠창살, 안에 철침대·변기, 2층 ──
  const cellRow = (x0, x1, zBack, zFront, rot) => {
    const len = x1 - x0, n = Math.floor(len / 4), dep = Math.abs(zFront - zBack);
    for (let i = 0; i < n; i++) for (const fl of [0, 1]) {
      const u = x0 + 2 + i * 4, y = Y + fl * 3.6;
      const P = (a, b) => (rot ? [b, a] : [a, b]);
      const [cx, cz] = P(u, (zBack + zFront) / 2), ry = rot ? Math.PI / 2 : 0;
      add('cell' + dep, () => cellMesh(dep), cx, y, cz, ry, 1, 1, R());
      const [bx, bz] = P(u, zFront);
      add('bars', barsMesh, bx, y, bz, ry, 1, 1, R(), false);
    }
    // 2층 복도 난간과 지붕
    const [rx, rz] = rot ? [(zBack + zFront) / 2, (x0 + x1) / 2] : [(x0 + x1) / 2, (zBack + zFront) / 2];
    add('roof', () => box(1, 0.5, 1, DARK, 2), rx, Y + 7.2, rz, rot ? Math.PI / 2 : 0, 1, 1, 0.5, true, 1);
    groups.get('roof').list.splice(-8, 8, rx, Y + 7.2, rz, rot ? Math.PI / 2 : 0, len + 1, 1, dep + 2, 0.5);
  };
  cellRow(W.CELLS_N.x0, W.CELLS_N.x1, W.CELLS_N.z0, W.CELLS_N.z1, false);
  cellRow(W.CELLS_W.z0, W.CELLS_W.z1, W.CELLS_W.x0, W.CELLS_W.x1, true);
  // 감방 번호판 위 조명
  for (let x = W.CELLS_N.x0 + 4; x < W.CELLS_N.x1; x += 8) add('lamp', wallLamp, x, Y + 6.6, W.CELLS_N.z1 + 0.25, 0, 1, 1, R(), false);
  for (let z = W.CELLS_W.z0 + 4; z < W.CELLS_W.z1; z += 8) add('lamp', wallLamp, W.CELLS_W.x1 + 0.25, Y + 6.6, z, Math.PI / 2, 1, 1, R(), false);

  // ── 식당·관리동: 창문에 창살이 있는 콘크리트 건물 ──
  const H = W.HALL;
  add('hall', () => hallMesh(H.x1 - H.x0, H.z1 - H.z0), (H.x0 + H.x1) / 2, Y - 0.2, (H.z0 + H.z1) / 2, 0, 1, 1, 0.5);

  // ── 운동장: 농구 골대, 벤치, 투광등, 안쪽 철망 울타리, 순찰선 ──
  const C = W.COURT;
  for (const s of [-1, 1]) add('hoop', hoopMesh, C.x, Y, C.z + s * (C.d / 2 - 0.6), s > 0 ? Math.PI : 0, 1, 1, R());
  for (let i = 0; i < 6; i++) add('bench', benchMesh, -14 + (i % 3) * 5, Y, 6 + ((i / 3) | 0) * 12, Math.PI / 2, 1, 1, R());
  for (const [x, z] of [[-24, -20], [24, -20], [-24, 34], [24, 34], [0, -22]]) add('flood', floodLight, x, Y, z, Math.atan2(-x, -z), 1, 1, R());
  // 철망 울타리 (정문 앞 통제 구역)
  for (let x = -16; x <= 16; x += 4) if (Math.abs(x) > 4) add('fence', meshFence, x, Y, 38, 0, 1, 1, R(), false);
  // 담장 밑 쓰레기통·드럼통
  for (let i = 0; i < 14 * quality; i++) {
    const a = R() * 4 | 0, t = (R() - 0.5) * 2 * (A - 6), d = A - 2.2;
    const x = a === 0 ? t : a === 1 ? d : a === 2 ? t : -d, z = a === 0 ? -d : a === 1 ? t : a === 2 ? d : t;
    if (W.blocked(x, z) || Math.abs(x) < 6 && z > 30) continue;
    add('drum', () => cyl(0.45, 0.45, 1.1, 12, RUST, 7), x, Y, z, R() * 6, 1, 1, R());
    W.OBSTACLES.push([x, z, 0.5]);
  }
  for (const s of [-1, 1]) for (const zz of [C.z - C.d / 2 + 0.6, C.z + C.d / 2 - 0.6]) W.OBSTACLES.push([C.x, zz, 0.35]);

  // ── 섬 바깥 바위 ──
  for (let i = 0; i < 120 * quality; i++) {
    const x = (R() - 0.5) * 130, z = (R() - 0.5) * 130, m = Math.max(Math.abs(x), Math.abs(z));
    if (m < A + 3 || W.land(x, z) < 0.6) continue;
    const s = 0.8 + R() * 2.5;
    add('rock' + (i % 2), () => sphere(1, 6, i % 2 ? [0.24, 0.24, 0.25] : [0.18, 0.19, 0.2], 2), x, W.height(x, z) - s * 0.3, z, R() * 6, s, s * 0.6);
  }

  const out = [];
  for (const [name, g] of groups) out.push({ name, mesh: g.mesh, inst: new Float32Array(g.list), shadow: g.shadow });
  return out;
}

// ── 모델 (원점 = 바닥 중심) ──
function wallPanel() {
  const m = new Mesh();
  m.merge(box(4.02, 6.6, 0.8, CONC, 2), xf(0, 0, 0));
  m.merge(box(0.9, 6.9, 1.0, [0.40, 0.39, 0.37], 2), xf(-2, 0, 0)); // 기둥
  m.merge(box(4.02, 0.25, 0.25, DARK, 2), xf(0, 2.2, 0.45));        // 얼룩 띠
  for (const s of [-1, 1]) m.merge(box(0.08, 1.1, 0.08, STEEL, 7), xf(-2, 6.6, s * 0.35, 0, 1, 1, 1, s * 0.4)); // Y자 지지대
  return m;
}
function razorWire() {
  const m = new Mesh();
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) m.merge(torus(0.42, 0.025, 10, 3, STEEL, 7), xf(-1.5 + k, 0.55, s * 0.32, Math.PI / 2 + 0.3, 1, 1, 1, 0.2));
  m.merge(box(4, 0.03, 0.03, STEEL, 7), xf(0, 1.0, 0));
  return m;
}
function gateMesh() {
  const m = new Mesh();
  for (const s of [-1, 1]) m.merge(box(1.4, 8.2, 1.4, CONC, 2), xf(s * 5.2, 0, 0));
  m.merge(box(11.8, 1.2, 1.4, CONC, 2), xf(0, 7.2, 0));
  m.merge(box(9, 6.8, 0.35, STEEL, 7), xf(0, 0, 0));
  for (let k = -4; k <= 4; k++) m.merge(box(0.12, 6.6, 0.12, DARK, 7), xf(k * 1.0, 0.1, -0.24));
  for (const yy of [1.2, 3.4, 5.6]) m.merge(box(9, 0.18, 0.12, DARK, 7), xf(0, yy, -0.24));
  m.merge(box(2.6, 0.5, 0.1, [0.9, 0.75, 0.1], 0), xf(0, 4.5, -0.3)); // 노란 경고판
  for (const s of [-1, 1]) m.merge(sphere(0.3, 8, RED, 5), xf(s * 5.2, 8.5, 0));
  return m;
}
function watchTower() {
  const m = new Mesh();
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) m.merge(box(0.5, 9.6, 0.5, CONC, 2), xf(a * 2.2, 0, b * 2.2));
  for (const yy of [3, 6]) m.merge(box(5, 0.3, 5, CONC, 2), xf(0, yy, 0));
  m.merge(box(6, 0.4, 6, CONC, 2), xf(0, 9.6, 0));
  m.merge(box(5.6, 1.1, 5.6, DARK, 2), xf(0, 10, 0));
  m.merge(box(5.2, 1.4, 5.2, [0.12, 0.14, 0.17], 11), xf(0, 11.1, 0)); // 유리창
  m.merge(box(6.4, 0.35, 6.4, DARK, 2), xf(0, 12.5, 0));
  m.merge(cyl(0.35, 0.5, 0.6, 10, STEEL, 7), xf(0, 12.85, 0));
  m.merge(sphere(0.34, 10, LAMP, 5), xf(0, 13.2, 0.3)); // 탐조등
  return m;
}
function cellMesh(dep) {
  const m = new Mesh();
  m.merge(box(4, 3.6, 0.4, CONC, 2), xf(0, 0, -dep / 2));          // 뒷벽
  m.merge(box(0.3, 3.6, dep, CONC, 2), xf(-2, 0, 0));               // 칸막이
  m.merge(box(4, 0.2, dep, DARK, 2), xf(0, 3.4, 0));                // 천장·위층 바닥
  m.merge(box(0.3, 0.06, 0.3, [0.05, 0.05, 0.05], 0), xf(1.0, 2.6, -dep / 2 + 0.25)); // 작은 환기창
  m.merge(box(1.9, 0.12, 0.9, BED, 7), xf(-0.75, 0.5, -dep / 2 + 0.9));     // 철침대
  m.merge(box(1.8, 0.14, 0.8, [0.75, 0.73, 0.68], 0), xf(-0.75, 0.62, -dep / 2 + 0.9)); // 매트리스
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) m.merge(box(0.06, 0.5, 0.06, BED, 7), xf(-0.75 + a * 0.9, 0, -dep / 2 + 0.9 + b * 0.4));
  m.merge(cyl(0.22, 0.18, 0.45, 10, [0.8, 0.8, 0.82], 7), xf(1.3, 0, -dep / 2 + 0.5)); // 스테인리스 변기
  m.merge(box(0.5, 0.4, 0.2, [0.8, 0.8, 0.82], 7), xf(1.3, 0.3, -dep / 2 + 0.3));
  m.merge(sphere(0.12, 6, [1.0, 0.9, 0.7], 5), xf(0, 3.2, 0));      // 백열등
  return m;
}
function barsMesh() {
  const m = new Mesh();
  for (let k = 0; k < 16; k++) m.merge(cyl(0.035, 0.035, 3.4, 5, STEEL, 7), xf(-1.85 + k * 0.245, 0, 0));
  for (const yy of [0.05, 1.7, 3.3]) m.merge(box(4, 0.12, 0.1, DARK, 7), xf(0, yy, 0));
  m.merge(box(0.12, 0.3, 0.16, DARK, 7), xf(0.9, 1.5, 0.05)); // 자물쇠
  return m;
}
function wallLamp() {
  const m = new Mesh();
  m.merge(box(0.6, 0.18, 0.4, DARK, 7), xf(0, 0, 0.2));
  m.merge(box(0.45, 0.06, 0.3, LAMP, 5), xf(0, -0.05, 0.22));
  return m;
}
function hallMesh(w, d) {
  const m = new Mesh();
  m.merge(box(w, 6.4, d, CONC, 2), xf(0, 0, 0));
  m.merge(box(w + 0.6, 0.5, d + 0.6, DARK, 2), xf(0, 6.4, 0));
  for (let k = -d / 2 + 3; k < d / 2 - 2; k += 4) {
    m.merge(box(0.1, 1.2, 2, [0.05, 0.06, 0.08], 11), xf(-w / 2 - 0.02, 3.4, k));
    for (let b = -2; b <= 2; b++) m.merge(box(0.08, 1.3, 0.06, STEEL, 7), xf(-w / 2 - 0.12, 3.35, k + b * 0.4));
  }
  m.merge(box(0.15, 3, 2.4, STEEL, 7), xf(-w / 2 - 0.05, 0, 0)); // 철문
  m.merge(box(0.1, 0.6, 3.4, [0.15, 0.25, 0.5], 0), xf(-w / 2 - 0.1, 4.6, 0)); // 간판
  return m;
}
function hoopMesh() {
  const m = new Mesh();
  m.merge(cyl(0.1, 0.1, 3.4, 8, STEEL, 7), xf(0, 0, 0));
  m.merge(box(1.8, 1.1, 0.08, [0.85, 0.85, 0.85], 0), xf(0, 3.0, 0.45));
  m.merge(box(0.1, 0.1, 0.55, STEEL, 7), xf(0, 3.2, 0.2));
  m.merge(torus(0.23, 0.02, 14, 4, ORANGE, 7), xf(0, 3.05, 0.75));
  return m;
}
function benchMesh() {
  const m = new Mesh();
  m.merge(box(2.4, 0.08, 0.5, STEEL, 7), xf(0, 0.45, 0));
  for (const s of [-1, 1]) m.merge(box(0.08, 0.45, 0.45, DARK, 7), xf(s * 1.0, 0, 0));
  return m;
}
function floodLight() {
  const m = new Mesh();
  m.merge(cyl(0.12, 0.09, 8, 6, STEEL, 7), xf(0, 0, 0));
  m.merge(box(1.6, 0.1, 0.1, STEEL, 7), xf(0, 7.9, 0));
  for (const s of [-1, 1]) m.merge(box(0.5, 0.4, 0.15, LAMP, 5), xf(s * 0.55, 7.6, 0.12));
  return m;
}
function meshFence() {
  const m = new Mesh();
  m.merge(cyl(0.06, 0.06, 3, 6, STEEL, 7), xf(-2, 0, 0));
  for (let k = 0; k < 9; k++) m.merge(box(0.025, 4.2, 0.025, STEEL, 7), xf(-2 + k * 0.5, 0.0, 0, 0, 1, 1, 1, 0.75));
  for (const yy of [0.1, 2.9]) m.merge(box(4, 0.05, 0.05, STEEL, 7), xf(0, yy, 0));
  return m;
}
