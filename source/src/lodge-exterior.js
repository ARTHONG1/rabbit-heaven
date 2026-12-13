// 달 산장 — 현관의 문턱이 원점, 정면은 +Z. 재질별 색상은 선형 RGB.
import { Mesh, xf, box, torus, cyl, sphere } from './mesh.js';

const cream = [[0.94, 0.79, 0.56], 26], stone = [[0.55, 0.45, 0.33], 22];
const walnut = [[0.22, 0.085, 0.038], 21], oak = [[0.47, 0.22, 0.085], 21];
const slate = [[0.04, 0.095, 0.105], 22], seam = [[0.085, 0.17, 0.16], 24];
const brass = [[0.86, 0.48, 0.14], 24], honey = [[1, 0.53, 0.16], 25];
const light = [[1, 0.81, 0.45], 25], pane = [[0.46, 0.22, 0.075], 25];
const night = [[0.023, 0.049, 0.068], 11], velvet = [[0.31, 0.043, 0.023], 23];
const sides = [-1, 1], halfPi = Math.PI / 2;

export function lodgeExterior() {
  const m = new Mesh();
  const block = (x, y, z, w, h, d, finish) => m.merge(box(w, h, d, ...finish), xf(x, y, z));
  const ring = (y, z, radius, tube, finish) => m.merge(torus(radius, tube, 48, 8, ...finish), xf(0, y, z, 0, 1, 1, 1, halfPi));
  const disc = (y, z, r, finish) => m.merge(cyl(r, r, 0.08, 48, ...finish), xf(0, y, z - 0.08, 0, 1, 1, 1, halfPi));
  const bead = (x, y, z, r, finish) => m.merge(sphere(r, 4, ...finish), xf(x, y, z));

  // 양철 지붕: 경사면과 같은 방향으로 돌린 처마보, 황동 물끊기, 돌출 이음매.
  function roof(x0, y0, x1, y1, front) {
    if (x1 < x0) return roof(x1, y1, x0, y0, front);
    const length = Math.hypot(x1 - x0, y1 - y0), c = (x1 - x0) / length, s = (y1 - y0) / length;
    const rot = (x, y, z) => [x * c - y * s, x * s + y * c, z];
    const strip = (u, v, w, h, z, d, finish) => {
      m.merge(box(w, h, d, ...finish), {
        p: (a, b, t) => [x0 + (u + a) * c - (v + b) * s, y0 + (u + a) * s + (v + b) * c, z + t], n: rot,
      });
    };
    const midZ = (front - 9.7) / 2, depth = front + 9.7;
    strip(length / 2, -0.26, length + 0.09, 0.28, midZ, depth, walnut);
    strip(length / 2, 0, length + 0.16, 0.15, midZ, depth + 0.12, slate);
    strip(length / 2, -0.11, length + 0.1, 0.055, front + 0.02, 0.06, brass);
    for (let z = front - 0.22; z > -9.7; z -= 0.82) strip(length / 2, 0.14, length, 0.06, z, 0.05, seam);
  }

  // 기단, 포치의 석판과 황동 테두리 러너
  block(0, -2.9, -5, 15.6, 2.93, 8.2, stone);
  block(0, 0, -6, 6.8, 5.36, 6, walnut);
  for (let i = -4; i <= 4; i++) block(1.72 * i, -0.12, -0.55, 1.706, 0.17, 5.1, stone);
  block(0, 0.05, -0.6, 3.24, 0.025, 5.15, velvet);
  for (const side of sides) block(side * 1.49, 0.075, -0.6, 0.044, 0.012, 5.14, brass);

  // 중앙 박공과 그 양옆으로 내려오는 낮은 지붕
  block(0, 4.82, -1.29, 6.8, 0.55, 3.5, walnut);

  for (const [z, sign] of [[0.44, 1], [-9, -1]]) {
    const face = [[-3.4 * sign, 5.34, z], [3.4 * sign, 5.34, z], [0, 8.89, z]];
    m.tri(...face.map(p => m.vert(p, [0, 0, sign], ...cream)));
  }
  for (const side of sides) {
    const x = 5.53 * side;
    block(x, 0, -4.98, 4.34, 4.12, 8.04, cream);
    // 덧지붕 아래 삼각 벽체
    for (const [z, sign] of [[-0.97, 1], [-9, -1]]) {
      const v = [[3.36 * side, 4.09, z], [7.7 * side, 4.09, z], [3.36 * side, 5.6, z]];
      if (side !== sign) v.reverse();
      m.tri(...v.map(p => m.vert(p, [0, 0, sign], ...cream)));
    }
    roof(0, 9.05, 4.2 * side, 4.85, 1.22);
    roof(3.25 * side, 5.75, 8.37 * side, 4.1, 0);
    block(3.1 * side, 0, -1.26, 1.02, 5.12, 3.43, walnut);
    for (let i = 0; i < 4; i++) block((2.76 + i * 0.23) * side, 0.1, 0.48, 0.11, 4.87, 0.1, oak);
    for (const y of [0.12, 4.65]) block(3.1 * side, y, 0.46, 1.14, 0.14, 0.22, brass);

    // 정면 통창, 측면/배면 분할 창, 돌출 창턱
    block(x, 0.65, -0.92, 3.52, 3.19, 0.18, walnut);
    block(x, 0.8, -0.81, 3.26, 2.9, 0.08, pane);
    for (const offset of [-0.82, 0, 0.82]) block(x + offset, 0.78, -0.74, 0.076, 2.94, 0.12, walnut);
    for (const y of [1.45, 3.04]) block(x, y, -0.72, 3.36, 0.072, 0.1, walnut);
    block(x, 0.52, -0.77, 3.78, 0.18, 0.58, stone);
    for (const z of [-3, -6.95]) {
      block(side * 7.71, 0.76, z, 0.16, 2.93, 3.1, walnut);
      block(side * 7.81, 0.9, z, 0.06, 2.64, 2.79, pane);
      block(side * 7.85, 0.86, z, 0.08, 2.69, 0.11, walnut);
      block(side * 7.86, 2.82, z, 0.09, 0.1, 2.8, walnut);
    }
    block(x, 0.67, -9.04, 3.46, 3.08, 0.14, walnut);
    block(x, 0.8, -9.14, 3.16, 2.77, 0.08, pane);
    for (const t of [-1, 1]) block(x + t * 0.54, 0.78, -9.2, 0.1, 2.82, 0.08, walnut);

    // 벽등과 낮은 회양목 화단
    const post = 3.16 * side;
    block(post, 2.34, 0.63, 0.48, 0.82, 0.39, light);
    for (const y of [2.24, 3.16]) block(post, y, 0.62, 0.59, 0.11, 0.52, brass);
    block(post, 2.34, 0.85, 0.045, 0.82, 0.05, brass);
    block(x, 0.05, -0.26, 3.36, 0.39, 0.69, walnut);
    block(x, 0.4, -0.26, 3.42, 0.07, 0.74, brass);
    for (let i = -3; i <= 3; i++) {
      bead(x + i * 0.45, 0.57, -0.21, 0.32, [[0.1, 0.29, 0.115], 0]);
      bead(x + i * 0.45, 0.78, -0.03, 0.105, i % 2 ? cream : honey);
    }
  }
  block(0, 8.96, -4.24, 0.3, 0.23, 11.04, brass);
  block(-5.95, 3.95, -6.9, 1.36, 3.45, 1.55, stone);
  block(-5.95, 7.15, -6.9, 1.62, 0.2, 1.8, walnut);
  block(-5.95, 7.36, -6.9, 1.47, 0.13, 1.64, brass);

  // 박공의 초승달 문장: 빛나는 원 위에 밤하늘을 한 겹 더한다.
  disc(6.56, 0.54, 1.1, night);
  ring(6.56, 0.56, 1.11, 0.072, brass);
  disc(6.56, 0.59, 0.87, light);
  m.merge(cyl(0.75, 0.75, 0.06, 40, ...night), xf(0.27, 6.77, 0.56, 0, 1, 1, 1, halfPi));
  bead(0.5, 6.65, 0.65, 0.115, light);

  // 문 뒤의 작은 별빛 회랑. 앞 고리는 바닥 아래까지 내려 보행 공간을 열어 둔다.
  block(0, 0.08, -2.95, 5.24, 4.83, 0.14, night);
  ring(2.1, 0, 2.56, 0.21, brass);
  ring(2.1, 0.17, 2.45, 0.12, light);
  ring(2.1, 0.2, 2.69, 0.034, honey);
  for (let i = 1; i <= 3; i++) ring(2.1, -0.9 * i, 2.38 - i * 0.12, 0.047, honey);
  for (let i = 0; i < 31; i++) {
    const a = i * 2.4, r = 1.87 * Math.sqrt(i / 31);
    bead(Math.cos(a) * r, 2.1 + Math.sin(a) * r, -2.79, i % 5 ? 0.034 : 0.081, light);
  }
  return m;
}
