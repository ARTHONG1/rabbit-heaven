// 월드에 놓을 모델 원형들 (단위 크기, 원점 = 바닥 중심)
import { Mesh, xf, lathe, box, cyl, sphere, torus, sweep } from './mesh.js';
import { rng } from './math.js';

const WOOD = [0.90, 0.86, 0.80], DARKWOOD = [0.95, 0.70, 0.32];
const PLASTER = [0.96, 0.94, 0.92], STONE = [0.90, 0.88, 0.86];
const ROOF = [0.98, 0.76, 0.36], BRASS = [1.0, 0.78, 0.38];

// 나무: 줄기 + 잎 덩어리 (황금각 배치)
export function tree(seed, kind = 0) {
  const R = rng(seed), m = new Mesh();
  const h = 6 + R() * 3;
  m.merge(lathe([[0.42, 0], [0.30, 0.6], [0.22, h * 0.6], [0.12, h]], 9, [0.42, 0.30, 0.30], 9), xf(0, 0, 0));
  const golden = Math.PI * (3 - Math.sqrt(5));
  const n = kind === 1 ? 9 : 14;
  for (let i = 0; i < n; i++) {
    const t = i / n, a = i * golden;
    const rad = kind === 1 ? 1.4 * (1 - t) + 0.3 : 2.4 * Math.sin(Math.PI * (0.25 + 0.7 * t));
    const y = h * (0.55 + 0.55 * t);
    const s = (kind === 1 ? 1.3 : 1.7) * (1.1 - 0.5 * t) * (0.8 + 0.4 * R());
    const col = kind === 1 ? [0.98, 0.94, 0.96] : [0.98, 0.62 + 0.14 * R(), 0.74 + 0.1 * R()];
    m.merge(sphere(1, 5, col, 3), xf(Math.cos(a) * rad, y, Math.sin(a) * rad, R() * 6, s, s * (kind === 1 ? 1.2 : 0.8), s));
  }
  return m;
}

export function rock(seed) {
  const R = rng(seed), m = sphere(1, 7, STONE, 2);
  for (let k = 0; k < m.v.length; k += 10) {
    const x = m.v[k], y = m.v[k + 1], z = m.v[k + 2];
    const d = 1 + 0.22 * Math.sin(x * 3.1 + seed) * Math.cos(z * 2.7) + 0.12 * Math.sin(y * 5 + x * 4) + (R() - 0.5) * 0.06;
    m.v[k] *= d; m.v[k + 1] = (y < -0.2 ? -0.2 : y) * d; m.v[k + 2] *= d;
  }
  return m;
}

export function bush(seed) {
  const R = rng(seed), m = new Mesh();
  for (let i = 0; i < 6; i++) {
    const a = R() * 6.28, r = R() * 0.7, s = 0.6 + R() * 0.5;
    m.merge(sphere(1, 4, [0.30, 0.55 + 0.1 * R(), 0.22], 3), xf(Math.cos(a) * r, 0.4 + R() * 0.4, Math.sin(a) * r, R() * 6, s, s * 0.8, s));
  }
  return m;
}

// 토끼 마을 집: 둥근 벽 + 원뿔 지붕 + 원형 문 (토끼굴 감성)
export function house(seed) {
  const R = rng(seed), m = new Mesh();
  const r = 2.6 + R() * 0.6, wallH = 2.6 + R() * 0.5;
  m.merge(cyl(r + 0.15, r + 0.15, 0.5, 20, STONE, 2), xf(0, -0.2, 0));
  m.merge(lathe([[r, 0], [r, wallH]], 20, PLASTER, 0), xf(0, 0.3, 0));
  // 나무 기둥 (6개, 육각)
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.26;
    m.merge(box(0.22, wallH, 0.22, DARKWOOD, 1), xf(Math.cos(a) * r, 0.3, Math.sin(a) * r, -a));
  }
  // 지붕: 처마가 휘어진 원뿔
  const roofH = 2.4 + R() * 0.8, eave = r + 0.9;
  const prof = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    prof.push([Math.max(0.05, eave * (1 - t)), wallH + 0.3 + roofH * Math.pow(t, 1.35) - 0.35 * (1 - t) * (1 - t)]);
  }
  m.merge(lathe(prof, 24, ROOF, 4), xf(0, 0, 0));
  m.merge(lathe([[eave + 0.02, wallH - 0.08], [eave + 0.02, wallH + 0.0], [0.05, wallH + 0.05]], 24, DARKWOOD, 1), xf(0, 0, 0));
  // 원형 문 (+z 방향)
  m.merge(torus(0.85, 0.11, 20, 6, DARKWOOD, 1), xf(0, 1.25, r + 0.02, 0, 1, 1, 1, Math.PI / 2));
  m.merge(cyl(0.8, 0.8, 0.08, 20, [0.95, 0.90, 0.86], 1), xf(0, 1.25, r - 0.02, 0, 1, 1, 1, Math.PI / 2));
  // 둥근 창 + 불빛
  for (const a of [0.9, -0.9]) {
    m.merge(cyl(0.32, 0.32, 0.05, 14, [1.0, 0.62, 0.28], 5), xf(Math.sin(a) * (r + 0.01), 1.7, Math.cos(a) * (r + 0.01), a, 1, 1, 1, Math.PI / 2));
  }
  // 굴뚝
  m.merge(cyl(0.28, 0.24, 1.6, 8, STONE, 2), xf(r * 0.45, wallH + roofH * 0.5, -r * 0.2));
  return m;
}

// 등불 기둥
export function lantern() {
  const m = new Mesh();
  m.merge(cyl(0.12, 0.09, 2.4, 8, DARKWOOD, 1), xf(0, 0, 0));
  m.merge(box(0.6, 0.06, 0.12, DARKWOOD, 1), xf(0.2, 2.35, 0));
  m.merge(sphere(0.22, 8, [1.0, 0.58, 0.24], 5), xf(0.42, 2.05, 0, 0, 1, 1.25, 1));
  m.merge(cyl(0.16, 0.05, 0.12, 8, DARKWOOD, 1), xf(0.42, 2.3, 0));
  return m;
}

// 포물선 다리 (z0→z1 방향, 원점 = 시작 중앙). span, rise, w
export function parabolaBridge(span, rise, w, y0, y1) {
  const m = new Mesh();
  const deckY = (t) => y0 + (y1 - y0) * t + 4 * rise * t * (1 - t);
  // 상판: 판자
  const planks = Math.round(span / 0.42);
  for (let i = 0; i < planks; i++) {
    const t = (i + 0.5) / planks, dt = 0.5 / planks;
    const ya = deckY(t - dt), yb = deckY(t + dt);
    const ang = Math.atan2(yb - ya, span * 2 * dt);
    const hue = t * 5.2; // 무지개: t에 따라 색상환을 돈다
    const rb = [0.78 + 0.22 * Math.cos(hue), 0.78 + 0.22 * Math.cos(hue - 2.09), 0.78 + 0.22 * Math.cos(hue + 2.09)];
    m.merge(box(w, 0.12, 0.38, rb, 7), xf(0, deckY(t) - 0.12, t * span, 0, 1, 1, 1, -ang));
  }
  // 아치 들보 (진짜 포물선, 아래로 깊게)
  for (const sx of [-w / 2 + 0.15, w / 2 - 0.15]) {
    m.merge(sweep((t) => [sx, deckY(t) - 0.55 - 0.15 * Math.sin(Math.PI * t), t * span], 48, 0.22, 0.42, WOOD, 1), xf(0, 0, 0));
  }
  // 난간: 포물선을 따라 기둥 + 손잡이
  const posts = 13;
  for (const sx of [-w / 2, w / 2]) {
    for (let i = 0; i <= posts; i++) {
      const t = i / posts;
      m.merge(box(0.13, 1.05, 0.13, DARKWOOD, 1), xf(sx, deckY(t) - 0.1, t * span));
    }
    m.merge(sweep((t) => [sx, deckY(t) + 0.92, t * span], 48, 0.14, 0.1, WOOD, 1), xf(0, 0, 0));
    // 줄 기둥 사이 수선 (포물선의 현을 표현하는 x자 대각)
  }
  // 교각: 연못 바닥까지
  for (const t of [0.3, 0.5, 0.7]) {
    for (const sx of [-w / 2 + 0.15, w / 2 - 0.15]) {
      const top = deckY(t) - 0.7;
      m.merge(cyl(0.22, 0.18, top + 4, 8, DARKWOOD, 1), xf(sx, -4, t * span));
    }
  }
  return m;
}

// 달 관측소: 원형 기단 + 정다면체 느낌의 돔 + 기울어진 혼천의 고리
export function observatory() {
  const m = new Mesh();
  // 기단: 계단 3단 (육각형)
  for (let i = 0; i < 3; i++) m.merge(cyl(9 - i * 1.2, 9 - i * 1.2, 0.5, 6, STONE, 2), xf(0, i * 0.5 - 0.4, 0, Math.PI / 6));
  // 원통 벽 + 아치 창 기둥
  m.merge(lathe([[5.2, 0], [5.2, 5]], 32, PLASTER, 0), xf(0, 1.1, 0));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    m.merge(box(0.5, 5.2, 0.6, STONE, 2), xf(Math.cos(a) * 5.25, 1.0, Math.sin(a) * 5.25, -a));
  }
  m.merge(cyl(5.8, 5.8, 0.45, 32, STONE, 2), xf(0, 6.0, 0));
  // 돔
  const dome = [];
  for (let i = 0; i <= 10; i++) { const t = (i / 10) * Math.PI / 2; dome.push([Math.max(0.05, Math.cos(t) * 5.4), 6.4 + Math.sin(t) * 5.0]); }
  m.merge(lathe(dome, 40, [0.96, 0.92, 1.0], 7), xf(0, 0, 0));
  // 돔의 슬릿
  m.merge(box(0.9, 0.2, 5.6, [1.0, 0.8, 0.4], 5), xf(0, 11.25, 1.6, 0, 1, 1, 1, -0.45));
  // 문
  m.merge(box(2.0, 3.2, 0.3, [0.98, 0.84, 0.50], 7), xf(0, 1.1, 5.25));
  m.merge(torus(1.0, 0.15, 16, 6, STONE, 2), xf(0, 4.25, 5.3, 0, 1, 1, 1, Math.PI / 2));
  return m;
}

// 혼천의: 여러 원환을 서로 다른 축으로 (지구의 위에서 회전)
export function armillary() {
  const m = new Mesh();
  m.merge(torus(4.2, 0.12, 64, 8, BRASS, 7), xf(0, 0, 0, 0, 1, 1, 1, Math.PI / 2));
  m.merge(torus(4.0, 0.1, 64, 8, BRASS, 7), xf(0, 0, 0, Math.PI / 2, 1, 1, 1, Math.PI / 2));
  m.merge(torus(3.8, 0.09, 64, 8, BRASS, 7), xf(0, 0, 0, 0, 1, 1, 1, 0.41));
  m.merge(sphere(0.9, 14, [0.82, 0.80, 0.72], 2), xf(0, 0, 0));
  return m;
}

// 받침대
export function pedestal() {
  const m = new Mesh();
  m.merge(lathe([[1.4, 0], [1.4, 0.3], [0.7, 0.6], [0.5, 2.4], [1.0, 2.8], [1.0, 3.0], [0.05, 3.0]], 24, STONE, 2), xf(0, 0, 0));
  return m;
}

// 다면체 석상: 정이십면체 (광장 분수 위)
export function icosahedron(r, col, mat) {
  const t = (1 + Math.sqrt(5)) / 2;
  const V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]]
    .map((v) => { const l = Math.hypot(...v); return v.map((x) => (x / l) * r); });
  const Fc = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const m = new Mesh();
  for (const [a, b, c] of Fc) {
    const A = V[a], B = V[b], C = V[c];
    const n = [(A[0] + B[0] + C[0]) / 3, (A[1] + B[1] + C[1]) / 3, (A[2] + B[2] + C[2]) / 3];
    const l = Math.hypot(...n); n[0] /= l; n[1] /= l; n[2] /= l;
    const i0 = m.vert(A, n, col, mat), i1 = m.vert(B, n, col, mat), i2 = m.vert(C, n, col, mat);
    m.tri(i0, i2, i1);
  }
  return m;
}

// 광장 중앙 분수: 육각 수반 + 이십면체
export function fountain() {
  const m = new Mesh();
  m.merge(cyl(4.4, 4.4, 0.7, 6, STONE, 2), xf(0, -0.1, 0, Math.PI / 6));
  m.merge(cyl(3.9, 3.9, 0.2, 6, [0.7, 0.9, 1.2], 5), xf(0, 0.45, 0, Math.PI / 6));
  m.merge(lathe([[0.9, 0], [0.5, 1.2], [0.4, 2.2], [0.9, 2.5]], 18, STONE, 2), xf(0, 0.5, 0));
  m.merge(icosahedron(1.35, [1.2, 0.95, 0.55], 5), xf(0, 4.3, 0));
  return m;
}

// 토끼굴 입구: 언덕 사면의 돌 아치 (원점 = 문턱 중앙, +z = 바깥)
export function burrowGate() {
  const m = new Mesh();
  const R = rng(77);
  const n = 15;
  for (let i = 0; i < n; i++) {
    const a = (i / (n - 1)) * Math.PI;
    const x = Math.cos(a) * 2.6, y = Math.sin(a) * 3.1;
    const s = 0.6 + R() * 0.2;
    m.merge(rock(100 + i), xf(x, y, 0, R() * 6, s, s, s * 1.2));
  }
  // 둥근 나무문틀과 등불
  m.merge(torus(2.25, 0.12, 32, 6, [0.9, 0.92, 1.2], 5), xf(0, 0, -0.5, 0, 1, 1.18, 1, Math.PI / 2)); // 달빛 고리
  m.merge(sphere(0.2, 8, [1.0, 0.6, 0.25], 5), xf(-1.6, 2.2, 0.3));
  m.merge(sphere(0.2, 8, [1.0, 0.6, 0.25], 5), xf(1.6, 2.2, 0.3));
  return m;
}

// 굴 터널: 반원통 (내부를 보이게 뒤집은 면) — 길이 L, -z로 뻗음
export function tunnel(L) {
  const m = new Mesh();
  const seg = 18, steps = Math.ceil(L / 1.2);
  for (let j = 0; j < steps; j++) for (let i = 0; i < seg; i++) {
    const q = [];
    for (const [jj, ii] of [[j, i], [j, i + 1], [j + 1, i + 1], [j + 1, i]]) {
      const a = (ii / seg) * Math.PI, z = -(jj / steps) * L;
      const wob = 1 + 0.06 * Math.sin(a * 5 + jj * 1.7);
      const n = [-Math.cos(a), -Math.sin(a), 0];
      q.push(m.vert([Math.cos(a) * 2.5 * wob, Math.sin(a) * 3.0 * wob, z], n, [0.80, 0.78, 0.92], 2));
    }
    m.tri(q[0], q[1], q[2]); m.tri(q[0], q[2], q[3]);
  }
  for (let j = 1; j < steps; j += 2) {
    const z = -(j / steps) * L;
    m.merge(sphere(0.16, 6, [1.0, 0.6, 0.25], 5), xf(j % 4 === 1 ? -2.1 : 2.1, 2.0, z));
  }
  return m;
}

// 나선 꽃밭의 꽃 (줄기 + 5장 꽃잎)
export function flower(col) {
  const m = new Mesh();
  m.merge(cyl(0.025, 0.02, 0.6, 5, [0.15, 0.3, 0.08], 3), xf(0, 0, 0));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    m.merge(sphere(0.11, 4, col, 8), xf(Math.cos(a) * 0.1, 0.62, Math.sin(a) * 0.1, a, 1, 0.3, 0.55));
  }
  m.merge(sphere(0.06, 4, [0.95, 0.75, 0.2], 8), xf(0, 0.65, 0));
  return m;
}

// 오솔길 가장자리 돌 / 디딤돌 (육각)
export function hexStone() {
  return cyl(0.5, 0.48, 0.18, 6, [0.55, 0.52, 0.47], 2);
}

// 울타리 한 칸
export function fence() {
  const m = new Mesh();
  m.merge(box(0.12, 1.0, 0.12, DARKWOOD, 1), xf(-1, 0, 0));
  m.merge(box(0.12, 1.0, 0.12, DARKWOOD, 1), xf(1, 0, 0));
  m.merge(box(2.1, 0.09, 0.06, WOOD, 1), xf(0, 0.75, 0));
  m.merge(box(2.1, 0.09, 0.06, WOOD, 1), xf(0, 0.4, 0));
  return m;
}
