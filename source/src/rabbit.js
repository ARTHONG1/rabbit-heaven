// 토끼 캐릭터: 부위별 메시 (애니메이션은 main에서 부위 변환으로)
import { Mesh, xf, sphere, lathe, cyl } from './mesh.js';

const FUR = [0.86, 0.82, 0.76], FUR2 = [0.95, 0.92, 0.88], PINK = [0.85, 0.55, 0.55], EYE = [0.03, 0.02, 0.02];
const SCARF = [0.62, 0.18, 0.14];

// 몸통 (원점 = 엉덩이 아래 지면)
export function rabbitBody() {
  const m = new Mesh();
  m.merge(sphere(1, 14, FUR, 6), xf(0, 0.42, -0.05, 0, 0.36, 0.40, 0.44));       // 엉덩이
  m.merge(sphere(1, 14, FUR, 6), xf(0, 0.68, 0.12, 0, 0.27, 0.32, 0.30, -0.35));  // 가슴
  m.merge(sphere(1, 10, FUR2, 6), xf(0, 0.6, 0.27, 0, 0.18, 0.22, 0.12));        // 배
  m.merge(sphere(1, 8, FUR2, 6), xf(0, 0.5, -0.48, 0, 0.14, 0.14, 0.14));         // 꼬리
  // 목도리 (토러스 대신 납작한 회전체)
  m.merge(lathe([[0.2, 0], [0.25, 0.04], [0.25, 0.1], [0.2, 0.13]], 18, SCARF, 10), xf(0, 0.86, 0.16, 0, 1, 1, 1, -0.3));
  return m;
}
export function rabbitHead() {
  const m = new Mesh();
  m.merge(sphere(1, 14, FUR, 6), xf(0, 0, 0, 0, 0.24, 0.22, 0.26));
  m.merge(sphere(1, 10, FUR2, 6), xf(0, -0.06, 0.17, 0, 0.14, 0.11, 0.12));       // 주둥이
  m.merge(sphere(1, 6, PINK, 0), xf(0, -0.01, 0.285, 0, 0.035, 0.025, 0.02));     // 코
  for (const s of [-1, 1]) {
    m.merge(sphere(1, 8, EYE, 7), xf(0.13 * s, 0.05, 0.16, 0, 0.045, 0.05, 0.04));
    m.merge(sphere(1, 6, [1.6, 1.6, 1.6], 5), xf(0.135 * s, 0.07, 0.195, 0, 0.012, 0.012, 0.01));
    m.merge(sphere(1, 6, [0.9, 0.55, 0.5], 0), xf(0.15 * s, -0.06, 0.14, 0, 0.05, 0.03, 0.03));
  }
  return m;
}
// 귀 (원점 = 귀 뿌리)
export function rabbitEar() {
  const m = new Mesh();
  const prof = [[0.001, 0], [0.06, 0.05], [0.085, 0.2], [0.08, 0.36], [0.05, 0.48], [0.001, 0.53]];
  m.merge(lathe(prof, 12, FUR, 6), xf(0, 0, 0, 0, 1, 1, 0.45));
  m.merge(lathe(prof.map(([r, y]) => [r * 0.6, y * 0.92 + 0.03]), 10, PINK, 8), xf(0, 0, 0.022, 0, 1, 1, 0.3));
  return m;
}
// 다리 (원점 = 엉덩이 관절)
export function rabbitLeg(back) {
  const m = new Mesh();
  if (back) {
    m.merge(sphere(1, 10, FUR, 6), xf(0, -0.12, 0.02, 0, 0.13, 0.2, 0.2));
    m.merge(sphere(1, 8, FUR2, 6), xf(0, -0.36, 0.1, 0, 0.08, 0.06, 0.2));
  } else {
    m.merge(cyl(0.055, 0.05, 0.3, 8, FUR, 6), xf(0, -0.32, 0));
    m.merge(sphere(1, 8, FUR2, 6), xf(0, -0.33, 0.04, 0, 0.06, 0.05, 0.08));
  }
  return m;
}
