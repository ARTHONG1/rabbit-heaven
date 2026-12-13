// 감옥 외관. 원점은 문턱, +Z 쪽이 바깥. 하나의 정적 메시로 합친다.
import { Mesh, box, cyl, torus, xf } from './mesh.js';
import { BLOCK, BLOCK_GATE } from './hell-world.js';

const basalt = [.16, .15, .18], slate = [.23, .22, .25], seam = [.045, .039, .05];
const iron = [.095, .104, .13], steel = [.35, .36, .39], brass = [.64, .30, .105];
const flame = [1, .24, .026], ember = [.25, .032, .004], dim = [.052, .009, .002];
const turn = 2 * Math.PI;

export function blockEntrance() {
  const m = new Mesh(), center = BLOCK.z - BLOCK_GATE.z;
  const slab = (x, y, z, w, h, d, color, mat = 7) => m.merge(box(w, h, d, color, mat), xf(x, y, z));
  const drum = (x, y, z, r, h, color, mat = 7, n = 16) => m.merge(cyl(r, r, h, n, color, mat), xf(x, y, z));
  const ring = (y, r, h, col, mat) => drum(0, y, center, r, h, col, mat, 48);

  // 문 쪽 세 칸은 실제로 비우고, 나머지는 줄눈과 안쪽 철창을 가진 방사형 석벽으로 쌓는다.
  const step = turn / 16, radius = BLOCK.r, width = 2 * radius * Math.tan(step / 2);
  for (let i = 2; i <= 14; i++) {
    const bay = new Mesh();
    const piece = (x, y, r, w, h, d, col, mat = 7) => bay.merge(box(w, h, d, col, mat), xf(x, y, r));
    piece(0, -.3, radius - .92, width, 8.4, 1.05, seam, 2);
    for (let row = 0; row < 8; row++) {
      if (row === 2 || row === 3) continue;
      const count = row % 2 ? 2 : 1;
      for (let k = 0; k < count; k++) {
        const x = (k - (count - 1) / 2) * width / count;
        piece(x, row - .12, radius - .22, width / count - .035, .96, .46, (i + row + k) % 3 ? basalt : slate, 2);
      }
    }
    // 창 양쪽 돌기둥과 깊숙이 물러난 주황빛, 그 앞의 수직 쇠창살
    for (const sign of [-1, 1]) piece(sign * (width / 2 - .34), 1.82, radius - .22, .65, 2.1, .46, slate, 2);
    piece(0, 1.84, radius - .37, 2.12, 2.06, .1, i % 3 ? dim : ember, 5);
    for (let k = -2; k <= 2; k++) piece(k * .38, 1.82, radius - .08, .14, 2.1, .18, iron);
    for (const y of [1.76, 3.81]) piece(0, y, radius, 2.37, .17, .38, steel);
    piece(0, -.24, radius, width + .09, .58, .55, iron);
    piece(0, 5.77, radius, width + .07, .32, .32, iron);
    if (i % 2 === 0) {
      piece(0, 4.2, radius + .06, .54, 3.94, .43, iron);
      for (const y of [4.42, 5.66, 7.34]) piece(0, y, radius + .28, .69, .26, .17, brass);
    }
    m.merge(bay, xf(0, 0, center, step * i));
  }

  // 지붕의 두꺼운 환형 테, 한 단 높은 통풍탑과 배기구
  ring(7.8, 8.98, .52, iron);
  ring(8.32, 8.72, .12, brass);
  ring(8.44, 8.83, .33, slate, 2);
  ring(8.77, 6.1, .43, iron);
  ring(9.2, 4.72, 1.77, ember, 5);
  for (let i = 0; i < 32; i++) {
    const a = turn * i / 32;
    m.merge(box(.55, 1.82, .48, iron, 7), xf(4.93 * Math.sin(a), 9.18, center + 4.93 * Math.cos(a), a));
  }
  ring(9.93, 5.23, .16, steel);
  ring(10.95, 5.56, .42, iron);
  ring(11.37, 4.94, .31, basalt, 2);
  for (const s of [-1, 1]) {
    const x = 6.5 * s;
    drum(x, 8.77, center, .73, 2.53, iron);
    for (const y of [9, 10.58, 11.2]) drum(x, y, center, .84, .19, steel);
    drum(x, 11.39, center, .58, .04, seam);
  }

  // 문 뒤는 밝기가 달라지는 겹문. 바닥의 유도등은 바깥 돌판까지 이어진다.
  slab(0, 0, -3.84, 5.8, 5.8, .3, ember, 5);
  slab(0, 0, -3.66, 4.21, 4.6, .1, [.48, .11, .016], 5);
  for (let j = 0; j < 8; j++) slab(0, -.1, j - 3.25, 5.55, .17, .965, j % 2 ? basalt : slate, 2);
  for (const s of [-1, 1]) {
    slab(s * 2.06, .07, .2, .105, .028, 7.4, ember, 5);
    slab(s * 3.77, -.24, -1.74, 2.22, 8.1, 4.57, basalt, 2);
    for (const z of [-3.35, -1.78, -.27]) {
      slab(s * 2.67, 0, z, .32, 5.63, .31, iron);
      slab(s * 2.5, .16, z, .065, 5.28, .12, flame, 5);
    }
    // 유압 피스톤과 플랜지, 철망 등롱
    const x = s * 4.25;
    slab(x, -.2, .52, 1.39, 8.52, 1.15, iron);
    drum(x, .2, 1.05, .37, 7.52, steel);
    for (const y of [.04, 5.36]) {
      drum(x, y, 1.05, .55, 2.42, iron);
      for (const d of [0, 1.93, 2.34]) drum(x, y + d, 1.05, .64, .16, brass);
    }
    const lx = s * 3.15, lz = 1.02;
    slab(lx, 3.94, .68, .33, .22, 1.05, steel);
    drum(lx, 2.42, lz, .34, 1.54, flame, 5);
    for (const y of [2.33, 3.07, 3.88]) drum(lx, y, lz, .5, .14, iron);
    for (let i = 0; i < 8; i++) {
      const a = i * turn / 8;
      drum(lx + .425 * Math.sin(a), 2.4, lz + .425 * Math.cos(a), .043, 1.53, iron, 7, 5);
    }
  }
  slab(0, 5.55, -1.79, 9.82, 2.35, 4.9, iron);
  slab(0, 5.39, .53, 7.14, .2, .91, steel);
  slab(0, 5.37, .96, 4.98, .12, .16, flame, 5);
  slab(0, 7.84, -.85, 10.15, .51, 3.77, steel);
  for (let i = -5; i <= 5; i++) slab(i * .58, 6.05, .71, .24, 1.32, .21, brass);

  // 인방 위 역광을 받는 권양기: 톱니, 바퀴살, 육각 축
  const wheel = new Mesh();
  wheel.merge(cyl(1.63, 1.63, .19, 32, ember, 5), xf(0, 0, 0));
  wheel.merge(torus(1.38, .22, 32, 6, brass, 7), xf(0, .34, 0));
  for (let i = 0; i < 16; i++) {
    const a = turn * i / 16;
    wheel.merge(box(.34, .39, .42, steel, 7), xf(1.65 * Math.sin(a), .18, 1.65 * Math.cos(a), a));
    if (i % 2 === 0) wheel.merge(box(.23, .28, 1.32, iron, 7), xf(.7 * Math.sin(a), .24, .7 * Math.cos(a), a));
  }
  wheel.merge(cyl(.64, .56, .48, 12, steel, 7), xf(0, .18, 0));
  wheel.merge(cyl(.33, .33, .23, 6, brass, 7), xf(0, .64, 0));
  m.merge(wheel, xf(0, 7.32, 1.06, 0, 1, 1, 1, Math.PI / 2));
  return m;
}
