// 지옥도·포털 모델 (단위 크기, 원점 = 바닥 중심). 재질 5 발광, 11 흑요석, 12 포털 소용돌이
import { Mesh, xf, box, cyl, sphere, torus } from './mesh.js';

const BASALT = [0.30, 0.27, 0.27], IRON = [0.32, 0.30, 0.30], OBSID = [0.10, 0.09, 0.12];
const RED = [1.0, 0.22, 0.08], EMBER = [1.0, 0.45, 0.12];

// 육각기둥 (주상절리): 반지름 1, 높이 1 — 인스턴스 스케일로 높이를 바꿈
export function hexColumn() {
  const m = new Mesh();
  m.merge(cyl(1, 1, 1, 6, BASALT, 2), xf(0, 0, 0, Math.PI / 6));
  return m;
}
// 정십이면체 (정이십면체의 쌍대): 꼭짓점 20개, 오각형 면 12개
export function dodecahedron(r, col, mat) {
  const p = (1 + Math.sqrt(5)) / 2, q = 1 / p, V = [];
  for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) V.push([a, b, c]);
  for (const a of [-q, q]) for (const b of [-p, p]) V.push([0, a, b], [a, b, 0], [b, 0, a]);
  const L = Math.sqrt(3), P = V.map((v) => v.map((x) => (x / L) * r));
  // 정이십면체 꼭짓점 방향 = 십이면체 면 법선
  const N = [];
  for (const a of [-1, 1]) for (const b of [-p, p]) N.push([0, a, b], [a, b, 0], [b, 0, a]);
  const m = new Mesh();
  for (const n0 of N) {
    const l = Math.hypot(...n0), n = n0.map((x) => x / l);
    // 법선 방향으로 가장 먼 꼭짓점 5개 = 그 면
    const f = P.map((v, i) => [v[0] * n[0] + v[1] * n[1] + v[2] * n[2], i]).sort((a, b) => b[0] - a[0]).slice(0, 5).map((e) => P[e[1]]);
    const c = [0, 1, 2].map((k) => f.reduce((s, v) => s + v[k], 0) / 5);
    const u = [f[0][0] - c[0], f[0][1] - c[1], f[0][2] - c[2]], w = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
    f.sort((A, B) => Math.atan2(dot(A, c, w), dot(A, c, u)) - Math.atan2(dot(B, c, w), dot(B, c, u)));
    const ic = m.vert(c, n, col, mat), iv = f.map((v) => m.vert(v, n, col, mat));
    for (let k = 0; k < 5; k++) m.tri(ic, iv[(k + 1) % 5], iv[k]);
  }
  return m;
}
const dot = (v, c, a) => (v[0] - c[0]) * a[0] + (v[1] - c[1]) * a[1] + (v[2] - c[2]) * a[2];

// 불의 탑: 현무암 단 3층 + 기둥 + 꼭대기 정십이면체 받침
export function fireTower() {
  const m = new Mesh();
  m.merge(cyl(6, 5.4, 2, 6, BASALT, 2), xf(0, 0, 0, Math.PI / 6));
  m.merge(cyl(4.4, 4, 2, 6, BASALT, 2), xf(0, 2, 0, Math.PI / 6));
  m.merge(cyl(1.6, 1.2, 14, 6, OBSID, 11), xf(0, 4, 0, Math.PI / 6));
  m.merge(cyl(2.4, 1.2, 1.2, 6, IRON, 7), xf(0, 17.6, 0, Math.PI / 6));
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; m.merge(cyl(0.18, 0.18, 0.5, 6, EMBER, 5), xf(Math.cos(a) * 4.9, 2, Math.sin(a) * 4.9)); }
  return m;
}
// 시왕의 문: 흑요석 두 기둥 + 두 겹 가로보(일주문 꼴) + 붉은 등 둘
export function kingsGate() {
  const m = new Mesh();
  for (const s of [-1, 1]) {
    m.merge(box(1.1, 9, 1.1, OBSID, 11), xf(s * 4.2, 0, 0));
    m.merge(box(1.8, 0.8, 1.8, BASALT, 2), xf(s * 4.2, 0, 0));
    m.merge(sphere(0.45, 8, RED, 5), xf(s * 2.6, 6.4, 0.9, 0, 1, 1.3, 1));
    m.merge(cyl(0.03, 0.03, 0.9, 4, IRON, 7), xf(s * 2.6, 6.9, 0.9));
  }
  m.merge(box(12, 0.9, 1.6, OBSID, 11), xf(0, 9, 0));
  m.merge(box(10, 0.6, 1.2, [0.55, 0.08, 0.06], 0), xf(0, 7.6, 0));
  m.merge(box(13.4, 0.35, 2.2, BASALT, 2), xf(0, 9.9, 0));
  return m;
}
// 흑요석 벽 조각 (길가 울타리 대신)
export function obsidianWall() {
  const m = new Mesh();
  m.merge(box(3.2, 1.6, 0.6, OBSID, 11), xf(0, 0, 0));
  m.merge(box(3.4, 0.25, 0.8, BASALT, 2), xf(0, 1.6, 0));
  return m;
}
// 붉은 등: 쇠기둥 + 붉은 갓
export function redLantern() {
  const m = new Mesh();
  m.merge(cyl(0.1, 0.08, 2.6, 6, IRON, 7), xf(0, 0, 0));
  m.merge(box(0.6, 0.06, 0.1, IRON, 7), xf(0.2, 2.55, 0));
  m.merge(sphere(0.24, 8, RED, 5), xf(0.42, 2.2, 0, 0, 1, 1.35, 1));
  return m;
}
// 사슬 고리 하나 (원환면을 납작하게)
export function chainLink() {
  const m = new Mesh();
  m.merge(torus(0.22, 0.05, 10, 5, IRON, 7), xf(0, 0, 0, 0, 1, 1, 1.7, Math.PI / 2));
  return m;
}
// 업경대: 흑요석 원판 거울 + 쇠 테 + 받침
export function mirror() {
  const m = new Mesh();
  m.merge(cyl(4.6, 4.6, 0.3, 40, OBSID, 11), xf(0, 0, 0, 0, 1, 1, 1, Math.PI / 2));
  m.merge(torus(4.7, 0.22, 40, 6, IRON, 7), xf(0, 0, 0.15, 0, 1, 1, 1, Math.PI / 2));
  return m;
}
// 포털: 받침 + 세운 원환면(반지름 3) + 안쪽 원판(재질 12, 다른 세계 하늘이 소용돌이)
export function portal(ringCol, stone) {
  const m = new Mesh();
  // 3단 원형 계단 받침
  m.merge(cyl(5.4, 5.6, 0.16, 32, stone, 2), xf(0, -0.08, 0));
  m.merge(cyl(4.5, 4.7, 0.16, 32, stone, 2), xf(0, 0.08, 0));
  m.merge(cyl(3.6, 3.8, 0.12, 32, stone, 2), xf(0, 0.22, 0));
  // 이중 고리 + 빛나는 안쪽 띠, 바깥 12개 룬 돌기(시계 눈금)
  m.merge(torus(3, 0.32, 48, 10, ringCol, 7), xf(0, 3.2, 0, 0, 1, 1, 1, Math.PI / 2));
  m.merge(torus(2.82, 0.07, 48, 6, ringCol, 5), xf(0, 3.2, 0, 0, 1, 1, 1, Math.PI / 2));
  m.merge(torus(3.55, 0.1, 48, 6, ringCol, 7), xf(0, 3.2, 0, 0, 1, 1, 1, Math.PI / 2));
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2, r = 3.42;
    m.merge(box(0.22, 0.5, 0.22, ringCol, k % 3 ? 7 : 5), xf(Math.cos(a) * r, 3.2 + Math.sin(a) * r, 0, 0, 1, 1, 1, 0));
  }
  // 소용돌이 면 (앞뒤로 두 장, 셰이더가 깊이감을 그림)
  m.merge(cyl(2.75, 2.75, 0.04, 48, [1, 1, 1], 12), xf(0, 3.2, -0.02, 0, 1, 1, 1, Math.PI / 2));
  // 양옆 오벨리스크 + 떠 있는 불빛 수정
  for (const s of [-1, 1]) {
    m.merge(cyl(0.5, 0.36, 2.6, 4, stone, 2), xf(s * 4.1, 0.2, 0, Math.PI / 4));
    m.merge(cyl(0.36, 0.02, 0.7, 4, stone, 2), xf(s * 4.1, 2.8, 0, Math.PI / 4));
    m.merge(sphere(0.3, 10, ringCol, 5), xf(s * 4.1, 4.0, 0));
  }
  return m;
}
