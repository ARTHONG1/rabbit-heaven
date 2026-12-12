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
  const Y = W.YARD_Y, A = W.RING;

  // ── 둥근 쇠창살 울타리: 원을 따라 4m 폭 창살 판 + 위쪽 철조망, 바닥 콘크리트 턱 ──
  const NSEG = Math.round(2 * Math.PI * A / 4);
  for (let i = 0; i < NSEG; i++) {
    const a = (i + 0.5) / NSEG * Math.PI * 2, x = Math.sin(a) * A, z = Math.cos(a) * A, ry = a; // 로컬 x = 원의 접선, -z = 안쪽
    add('cage', cagePanel, x, Y - 0.3, z, ry, 1, 1, R(), false);
    add('wire', razorWire, x, Y + 8.0, z, ry, 1, 1, R(), false);
  }
  // 울타리 바깥 감시탑 4개 (안쪽을 봄)
  for (const [x, z] of W.TOWERS) add('tower', watchTower, x, W.height(x, z) - 0.3, z, Math.atan2(-x, -z), 1, 1, R());
  // 가운데 원형 감시탑(판옵티콘)
  add('core', coreTower, 0, Y - 0.2, 0, 0, 1, 1, 0.5);

  // ── 감방: 울타리 안쪽을 따라 부채꼴로 늘어선 독방 (뒷벽은 창살 쪽, 창살 문은 감시탑 쪽) ──
  // 두 묶음(북서·동쪽)만 두어 운동장은 넓게 남긴다. 감방 안에는 들어갈 수 없고 창살 너머로 들여다본다
  const CR = A - 4.5, DEP = 4;
  for (const [a0, a1] of [[-2.2, -1.0], [0.9, 1.9]]) {
    const n = Math.floor((a1 - a0) * CR / 4.2);
    for (let i = 0; i < n; i++) {
      const a = a0 + (i + 0.5) * (a1 - a0) / n, x = Math.sin(a) * CR, z = Math.cos(a) * CR, ry = a + Math.PI; // 앞(+z)이 중심을 봄
      add('cell', () => cellMesh(DEP), x, Y, z, ry, 1, 1, R());
      const bx = Math.sin(a) * (CR - DEP / 2), bz = Math.cos(a) * (CR - DEP / 2);
      add('bars', barsMesh, bx, Y, bz, ry, 1, 1, R(), false);
      W.OBSTACLES.push([x, z, 2.6]);
      if (i % 2 === 0) add('lamp', wallLamp, bx, Y + 3.9, bz, ry, 1, 1, R(), false);
    }
  }

  // 히든 마방진 석판: 울타리 구석에 비스듬히 선 돌판, 보랏빛 3×3 홈이 은은하게 빛남
  const T = W.TABLET;
  add('tablet', tabletMesh, T.x, Y, T.z, Math.atan2(-T.x, -T.z), 1, 1, 0.5);
  W.OBSTACLES.push([T.x, T.z, 0.7]);
  // ── 운동장: 농구 골대, 벤치, 투광등, 드럼통 ──
  const C = W.COURT;
  for (const s of [-1, 1]) add('hoop', hoopMesh, C.x, Y, C.z + s * (C.d / 2 - 0.6), s > 0 ? Math.PI : 0, 1, 1, R());
  for (const s of [-1, 1]) W.OBSTACLES.push([C.x, C.z + s * (C.d / 2 - 0.6), 0.35]);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2 + 0.2, x = Math.sin(a) * 16, z = Math.cos(a) * 16;
    add('bench', benchMesh, x, Y, z, a, 1, 1, R());
  }
  for (const [x, z] of W.FLOODS) { add('flood', floodLight, x, Y, z, Math.atan2(-x, -z), 1, 1, R()); W.OBSTACLES.push([x, z, 0.4]); }
  for (let i = 0; i < 16 * quality; i++) {
    const a = R() * Math.PI * 2, r = A - 2.4, x = Math.sin(a) * r, z = Math.cos(a) * r;
    if (W.OBSTACLES.some(([ox, oz, or]) => Math.hypot(x - ox, z - oz) < or + 1.5)) continue;
    add('drum', () => cyl(0.45, 0.45, 1.1, 12, RUST, 7), x, Y, z, R() * 6, 1, 1, R());
    W.OBSTACLES.push([x, z, 0.5]);
  }

  // ── 섬 바깥 바위 ──
  for (let i = 0; i < 120 * quality; i++) {
    const x = (R() - 0.5) * 150, z = (R() - 0.5) * 150, m = Math.hypot(x, z);
    if (m < A + 3 || W.land(x, z) < 0.6) continue;
    const s = 0.8 + R() * 2.5;
    add('rock' + (i % 2), () => sphere(1, 6, i % 2 ? [0.24, 0.24, 0.25] : [0.18, 0.19, 0.2], 2), x, W.height(x, z) - s * 0.3, z, R() * 6, s, s * 0.6);
  }

  const out = [];
  for (const [name, g] of groups) out.push({ name, mesh: g.mesh, inst: new Float32Array(g.list), shadow: g.shadow });
  return out;
}

// ── 모델 (원점 = 바닥 중심) ──
// 둥근 울타리 한 칸: 콘크리트 턱 위 8m 쇠창살, 굵은 기둥, 가로 띠 3줄, 위는 안쪽으로 꺾임
function cagePanel() {
  const m = new Mesh();
  m.merge(box(4.1, 0.7, 0.9, CONC, 2), xf(0, 0, 0));                     // 콘크리트 턱
  m.merge(box(0.32, 8.4, 0.32, DARK, 7), xf(-2, 0.5, 0));               // 기둥
  for (let k = 0; k < 13; k++) m.merge(cyl(0.045, 0.045, 7.6, 5, STEEL, 7), xf(-1.85 + k * 0.31, 0.6, 0));
  for (const yy of [0.7, 3.9, 7.4]) m.merge(box(4.1, 0.16, 0.14, DARK, 7), xf(0, yy, 0));
  m.merge(box(4.1, 0.1, 1.2, DARK, 7), xf(0, 8.1, -0.45, 0, 1, 1, 1, -0.35)); // 안쪽으로 꺾인 뚜껑
  return m;
}
// 가운데 감시탑: 둥근 콘크리트 기둥 + 빙 두른 어두운 유리창 + 꼭대기 탐조등
function coreTower() {
  const m = new Mesh();
  m.merge(cyl(W.CORE, W.CORE - 0.4, 12, 24, CONC, 2), xf(0, 0, 0));
  for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; m.merge(box(1.6, 0.9, 0.2, [0.05, 0.06, 0.08], 11), xf(Math.sin(a) * (W.CORE - 0.25), 5.5, Math.cos(a) * (W.CORE - 0.25), a)); }
  m.merge(cyl(W.CORE + 1.6, W.CORE + 1.6, 0.5, 24, DARK, 2), xf(0, 12, 0));
  m.merge(cyl(W.CORE + 1.1, W.CORE + 1.1, 2.2, 24, [0.1, 0.12, 0.15], 11), xf(0, 12.5, 0)); // 빙 두른 감시창
  m.merge(cyl(W.CORE + 1.8, 0.8, 2.2, 24, DARK, 2), xf(0, 14.7, 0));
  m.merge(cyl(0.4, 0.5, 1.2, 10, STEEL, 7), xf(0, 16.6, 0));
  m.merge(sphere(0.6, 10, LAMP, 5), xf(0, 17.6, 0));
  m.merge(cyl(0.18, 0.18, 2.4, 6, DARK, 7), xf(0, 0, W.CORE - 0.05));   // 철문 틀
  m.merge(box(2.0, 3.0, 0.25, STEEL, 7), xf(0, 0, W.CORE - 0.1));
  for (const s of [-1, 1]) m.merge(sphere(0.25, 8, RED, 5), xf(s * 1.3, 3.4, W.CORE - 0.1));
  return m;
}
function razorWire() {
  const m = new Mesh();
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) m.merge(torus(0.42, 0.025, 10, 3, STEEL, 7), xf(-1.5 + k, 0.55, s * 0.32, Math.PI / 2 + 0.3, 1, 1, 1, 0.2));
  m.merge(box(4, 0.03, 0.03, STEEL, 7), xf(0, 1.0, 0));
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
function tabletMesh() {
  const m = new Mesh();
  m.merge(box(1.6, 0.25, 0.9, [0.2, 0.2, 0.22], 2), xf(0, 0, 0));
  m.merge(box(1.3, 1.6, 0.25, [0.28, 0.27, 0.3], 2), xf(0, 0.2, 0, 0, 1, 1, 1, -0.15));
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) m.merge(box(0.28, 0.28, 0.05, [0.7, 0.45, 1.0], 5), xf(-0.36 + c * 0.36, 0.55 + r * 0.36, 0.08 + r * 0.05, 0, 1, 1, 1, -0.15));
  return m;
}
