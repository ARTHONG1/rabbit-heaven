// 유배지 배치: 둥근 쇠창살 울타리 + 콘서티나 철조망, 층층이 쌓인 감방동, 판옵티콘 감시탑,
// 철골 감시탑, 철문(샐리포트), 운동장 소품, 바깥 등대 (build-hell.js와 같은 반환 형식)
import * as W from './prison-world.js';
import { addHall } from './build-exile-hall.js';
import { sheltered } from './exile-hall.js';
import { rng } from './math.js';
import { Mesh, xf, box, cyl, sphere, torus, lathe, sweep } from './mesh.js';

const CONC = [0.45, 0.45, 0.43], DARK = [0.16, 0.17, 0.18], STEEL = [0.30, 0.34, 0.38], RUST = [0.42, 0.26, 0.18];
const PAINT = [0.24, 0.32, 0.36], ORANGE = [0.85, 0.38, 0.12], LAMP = [1.0, 0.72, 0.36], SODIUM = [1.0, 0.6, 0.25];
const RED = [1.0, 0.1, 0.06], BED = [0.30, 0.32, 0.36], WHITE = [0.85, 0.85, 0.82], GLASS = [0.08, 0.1, 0.12];

export function buildPrison(quality = 1) {
  W.OBSTACLES.length = 0;
  const R = rng(4455);
  const groups = new Map();
  const add = (name, mesh, x, y, z, ry = 0, s = 1, sy = s, seed = R(), shadow = true, sz = s) => {
    if (!groups.has(name)) groups.set(name, { mesh: mesh(), list: [], shadow });
    groups.get(name).list.push(x, y, z, ry, s, sy, sz, seed);
  };
  const Y = W.YARD_Y, A = W.RING;
  const tiers = quality < 0.7 ? 1 : quality < 1.2 ? 2 : 3;

  // ── 둥근 쇠창살 울타리 (4m 판 85칸) + 위에 나선 철조망 ──
  const NSEG = Math.round(2 * Math.PI * A / 4);
  for (let i = 0; i < NSEG; i++) {
    const a = (i + 0.5) / NSEG * Math.PI * 2, x = Math.sin(a) * A, z = Math.cos(a) * A, ry = a; // 로컬 x = 접선, -z = 안쪽
    add('cage', cagePanel, x, Y - 0.3, z, ry, 1, 1, R(), false);
    add('wire', concertina, x, Y + 9.0, z, ry, 1, 1, R(), false);
    // 바깥 두 번째 철망 울타리 (6m 바깥, 높이 5m)
    const o = A + 6, ox = Math.sin(a) * o, oz = Math.cos(a) * o;
    add('mesh', chainPanel, ox, W.height(ox, oz) - 0.2, oz, ry, (2 * Math.PI * o / NSEG) / 4, 1, R(), false, 1);
  }
  // 바깥 철골 감시탑 4개 (안쪽을 봄)
  for (const [x, z] of W.TOWERS) add('tower', watchTower, x, W.height(x, z) - 0.3, z, Math.atan2(-x, -z), 1, 1, R());
  // 가운데 판옵티콘
  add('core', coreTower, 0, Y - 0.2, 0, 0, 1, 1, 0.5);
  add('clock', clockFace, 0, Y - 0.2, 0, 0, 1, 1, 0.5, false);

  // ── 감방동: 울타리 안쪽 두 호를 따라 1~3층. 각 층 앞에 철제 복도·난간, 양 끝에 계단 ──
  W.setTiers(tiers);
  const { CR, DEP, FH } = W.CELL;
  for (const [a0, a1] of W.CELL.ARCS) {
    const n = Math.floor((a1 - a0) * CR / 4.2);
    for (let i = 0; i < n; i++) {
      const a = a0 + (i + 0.5) * (a1 - a0) / n, x = Math.sin(a) * CR, z = Math.cos(a) * CR, ry = a + Math.PI; // 앞(+z)이 중심을 봄
      const bx = Math.sin(a) * (CR - DEP / 2), bz = Math.cos(a) * (CR - DEP / 2);
      for (let t = 0; t < tiers; t++) {
        const seed = R(), lit = R() < 0.6 ? 1 : 0;   // 불 켜진 방 / 꺼진 방
        add('cell' + lit, () => cellMesh(DEP, lit), x, Y + t * FH, z, ry, 1, 1, seed);
        add('bars', barsMesh, bx, Y + t * FH, bz, ry, 1, 1, seed, false);
        if (t > 0) {
          const wx = Math.sin(a) * (CR - DEP / 2 - 0.75), wz = Math.cos(a) * (CR - DEP / 2 - 0.75);
          add('walk', catwalk, wx, Y + t * FH - 0.12, wz, ry, 1, 1, seed, false);
        }
      }
      add('roof', () => box(4.25, 0.5, DEP + 1.8, CONC, 2), x - Math.sin(a) * 0.6, Y + tiers * FH - 0.2, z - Math.cos(a) * 0.6, ry, 1, 1, R());
      if (i % 2 === 0) add('lamp', wallLamp, Math.sin(a) * (CR - DEP / 2 - 0.1), Y + FH - 0.5, Math.cos(a) * (CR - DEP / 2 - 0.1), ry, 1, 1, R(), false);
    }
    // 감방동 끝 벽
    for (const ae of [a0, a1]) {
      const x = Math.sin(ae) * CR, z = Math.cos(ae) * CR;
      add('endwall', () => box(0.5, FH * tiers, DEP + 0.4, CONC, 2), x, Y, z, ae + Math.PI / 2, 1, 1, R());
    }
  }

  // 철계단: prison-world.js의 STAIRS와 같은 자리 (밟고 오를 수 있음)
  for (let k = 0; k < W.STAIRS.length; k += 6) {
    const [x, z, dx, dz, L, h] = W.STAIRS.slice(k, k + 6);
    add('stair' + Math.round(h), () => stairs(h, L), x, Y, z, Math.atan2(dx, dz), 1, 1, R(), false);
  }
  // 히든 마방진 석판 (위치 그대로)
  const T = W.TABLET;
  add('tablet', tabletMesh, T.x, Y, T.z, Math.atan2(-T.x, -T.z), 1, 1, 0.5);
  W.OBSTACLES.push([T.x, T.z, 0.7]);

  // 철문(샐리포트): 정문 쪽(각도 0) 울타리 바로 안, 닫혀 있음
  add('gate', gateMesh, 0, Y, A - 0.9, Math.PI, 1, 1, 0.3);
  W.OBSTACLES.push([-3.2, A - 1.2, 1.2], [3.2, A - 1.2, 1.2]);

  // ── 운동장 ──
  const C = W.COURT;
  for (const s of [-1, 1]) add('hoop', hoopMesh, C.x, Y, C.z + s * (C.d / 2 - 0.6), s > 0 ? Math.PI : 0, 1, 1, R());
  for (const s of [-1, 1]) W.OBSTACLES.push([C.x, C.z + s * (C.d / 2 - 0.6), 0.35]);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2 + 0.2, x = Math.sin(a) * 16, z = Math.cos(a) * 16;
    add('bench', benchMesh, x, Y, z, a, 1, 1, R());
  }
  // 식탁 (콘크리트 피크닉 테이블) — 동쪽 반원
  for (let i = 0; i < 6; i++) {
    const a = 0.25 + i * 0.22, r = 26 + (i % 2) * 4, x = Math.sin(a) * r, z = Math.cos(a) * r;
    if (Math.abs(x)<14 && z>17) continue; // 석실과 출입구 확보
    add('table', tableMesh, x, Y, z, a + R() * 0.3, 1, 1, R()); W.OBSTACLES.push([x, z, 1.3]);
  }
  // 운동 기구 (철봉·역기 받침) — 서쪽
  for (let i = 0; i < 4; i++) {
    const a = -0.55 - i * 0.2, r = 30, x = Math.sin(a) * r, z = Math.cos(a) * r;
    add(i % 2 ? 'pullup' : 'rack', i % 2 ? pullupBar : weightRack, x, Y, z, a, 1, 1, R()); W.OBSTACLES.push([x, z, 0.9]);
  }
  // 투광등 (나트륨): 셰이더 조명과 같은 자리
  for (const [x, z] of W.FLOODS) { add('flood', floodLight, x, Y, z, Math.atan2(-x, -z), 1, 1, R()); W.OBSTACLES.push([x, z, 0.4]); }
  // 감시 카메라 기둥
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3, x = Math.sin(a) * 44, z = Math.cos(a) * 44;
    add('cctv', cctvPole, x, Y, z, a + Math.PI, 1, 1, R()); W.OBSTACLES.push([x, z, 0.3]);
  }
  // 배수구 덮개 (바닥 철판)
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2 + 0.31, r = 11 + (i % 3) * 9;
    if (sheltered(Math.sin(a)*r,Math.cos(a)*r)) continue;
    add('drain', drainMesh, Math.sin(a) * r, Y - 0.01, Math.cos(a) * r, a, 1, 1, R(), false);
  }
  // 울타리 밑 드럼통·나무 팔레트
  for (let i = 0; i < 18 * quality; i++) {
    const a = R() * Math.PI * 2, r = A - 2.4, x = Math.sin(a) * r, z = Math.cos(a) * r;
    if (W.OBSTACLES.some(([ox, oz, or]) => Math.hypot(x - ox, z - oz) < or + 1.5)) continue;
    if (R() < 0.7) add('drum', drumMesh, x, Y, z, R() * 6, 1, 1, R());
    else add('pallet', palletMesh, x, Y, z, R() * 6, 1, 1, R());
    W.OBSTACLES.push([x, z, 0.6]);
  }

  // ── 섬 바깥: 등대, 부서진 선착장, 바위 ──
  add('light', lighthouse, W.LIGHTHOUSE.x, W.height(W.LIGHTHOUSE.x, W.LIGHTHOUSE.z) - 0.5, W.LIGHTHOUSE.z, 0, 1, 1, 0.5);
  add('dock', dockMesh, 9, W.SEA_Y + 0.4, -76, 0.3, 1, 1, 0.4, false);
  for (let i = 0; i < 140 * quality; i++) {
    const x = (R() - 0.5) * 156, z = (R() - 0.5) * 156, m = Math.hypot(x, z);
    if (m < A + 8 || W.land(x, z) < 0.4) continue;
    const s = 0.8 + R() * 2.8;
    add('rock' + (i % 2), () => rockMesh(i % 2), x, W.height(x, z) - s * 0.3, z, R() * 6, s, s * (0.5 + R() * 0.3));
  }

  addHall(add,Y);
  const out = [];
  for (const [name, g] of groups) out.push({ name, mesh: g.mesh, inst: new Float32Array(g.list), shadow: g.shadow });
  return out;
}

// ── 모델 (원점 = 바닥 중심) ──
// 위아래가 다른 부재에 묻히는 창살. 마개 대신 녹이 슨 물끊기와 닳은 윗부분에 정점을 쓴다.
function weatheredBar(radius, h) {
  const m = new Mesh(), n = 6;
  for (const [y,c] of [[0,RUST],[.32,[.215,.172,.137]],[h*.32,STEEL],[h,[.43,.47,.52]]]) {
    for (let k=0;k<n;k++) {
      const a = k*Math.PI/3, x = Math.cos(a), z = Math.sin(a);
      const i = m.vert([x*radius,y,z*radius],[x,0,z],c,7);
      if (i<n) continue;
      const j = k===n-1 ? i-n+1 : i+1;
      m.tri(i-n,i,j); m.tri(i-n,j,j-n);
    }
  }
  return m;
}
// 쇠창살 판: 콘크리트 턱, 굵은 H형 기둥(리벳), 평철 가로대 3줄, 둥근 창살 13개, 안쪽으로 꺾인 윗부분
function cagePanel() {
  const m = new Mesh();
  m.merge(box(4.1, 0.8, 1.0, CONC, 2), xf(0, 0, 0));
  m.merge(box(4.1, 0.08, 1.1, DARK, 2), xf(0, 0.8, 0));
  for (const s of [-1, 1]) m.merge(box(0.42, 9.6, 0.12, PAINT, 7), xf(-2, 0.6, s * 0.16));   // H 기둥 날개
  m.merge(box(0.1, 9.6, 0.3, PAINT, 7), xf(-2, 0.6, 0));
  for (let k = 0; k < 6; k++) for (const s of [-1, 1]) m.merge(lathe([[.052,0],[.044,.023],[.002,.04]],5,k%3 ? DARK : RUST,7), xf(-2 + s * 0.14, 1.4 + k * 1.5, -.217, 0, 1,1,1,-Math.PI/2));
  const bar = weatheredBar(.05,8.6);
  const tip = lathe([[.048,0],[.074,.043],[.001,.35]],4,STEEL,7);
  for (let k=0;k<13;k++) {
    const x = -1.86+k*.31;
    m.merge(bar,xf(x,.7,0));
    m.merge(tip,xf(x,9.3,0));
  }  // 뾰족 끝
  for (const yy of [2.3, 5.5, 9.0]) {
    m.merge(box(4.1, 0.22, 0.07, PAINT, 7), xf(0, yy, -0.08));
    m.merge(box(4.1, 0.22, 0.07, PAINT, 7), xf(0, yy, 0.08));
  }
  for (let k = 0; k < 3; k++) m.merge(box(0.05, 1.6, 0.05, PAINT, 7), xf(-1.4 + k * 1.4, 9.0, -0.55, 0, 1, 1, 1, -0.6)); // 꺾인 팔
  for (const yy of [0, 0.5]) m.merge(box(4.1, 0.04, 0.04, STEEL, 7), xf(0, 9.6 + yy * 0.6, -0.55 - yy * 0.6));
  return m;
}
// 콘서티나 철조망: 4m 길이를 따라 감기는 나선 + 칼날 가시
function concertina() {
  const m = new Mesh();
  const L = 4.05, turns = 6, rad = 0.42;
  const helix = (u) => [-L / 2 + u * L, rad + Math.sin(u * turns * Math.PI * 2) * rad, Math.cos(u * turns * Math.PI * 2) * rad];
  m.merge(sweep(helix, turns * 14, 0.035, 0.03, STEEL, 7), xf(0, 0, 0));
  for (let k = 0; k < turns * 6; k++) {
    const u = (k + 0.5) / (turns * 6), p = helix(u);
    m.merge(box(0.14, 0.02, 0.05, [0.5, 0.52, 0.55], 7), xf(p[0], p[1], p[2], k * 1.3, 1, 1, 1, k * 0.7));
  }
  m.merge(box(L, 0.025, 0.025, STEEL, 7), xf(0, 0.02, 0));
  return m;
}
// 바깥 철망 울타리 판 (철망은 재질 13 마름모 무늬)
function chainPanel() {
  const m = new Mesh();
  m.merge(box(4.0, 4.6, 0.02, STEEL, 13), xf(0, 0.2, 0));
  m.merge(cyl(0.06, 0.06, 5.2, 6, STEEL, 7), xf(-2, 0, 0));
  m.merge(box(4.0, 0.05, 0.05, STEEL, 7), xf(0, 4.8, 0));
  for (let k = 0; k < 3; k++) m.merge(box(4.0, 0.02, 0.02, STEEL, 7), xf(0, 5.0 + k * 0.18, -0.1 - k * 0.1));
  return m;
}
// 판옵티콘: 층마다 띠 유리창, 원형 복도·난간, 꼭대기 관측실, 안테나, 경광등, 탐조등
function coreTower() {
  const m = new Mesh(), C = W.CORE;
  m.merge(cyl(C + 0.4, C + 0.4, 0.6, 32, CONC, 2), xf(0, 0, 0));
  m.merge(cyl(C, C - 0.3, 13, 32, CONC, 2), xf(0, 0.6, 0));
  // 기단의 빗물받이와 패널 사이 산화된 이음쇠.
  m.merge(lathe([[C+.14,.6],[C+.09,.75],[C+.09,.89],[C,.94]],32,RUST,7),xf(0,0,0));
  for (let k=0;k<16;k++) {
    const a=k*Math.PI/8, x=Math.sin(a), z=Math.cos(a);
    m.merge(box(.16,1.61,.15,DARK,7),xf(x*C,.89,z*C,a));
    m.merge(box(.235,.16,.18,k%4?STEEL:ORANGE,7),xf(x*C,2.15,z*C,a));
  }
  for (let f = 0; f < 3; f++) {
    const y = 3.2 + f * 3.4;
    m.merge(cyl(C + 0.02 - f * 0.1, C - 0.08 - f * 0.1, 1.0, 32, GLASS, 11), xf(0, y, 0));          // 띠 유리창
    m.merge(cyl(C + 1.3, C + 1.3, 0.14, 32, DARK, 7), xf(0, y - 0.7, 0));                         // 복도 바닥
    m.merge(lathe([[C + 1.25, 0], [C + 1.25, 0.05], [C + 1.29, 0.05], [C + 1.29, 0]], 32, STEEL, 7), xf(0, y + 0.35, 0));
    m.merge(lathe([[C + 1.25, 0], [C + 1.25, 0.05], [C + 1.29, 0.05], [C + 1.29, 0]], 32, STEEL, 7), xf(0, y - 0.1, 0));
    for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2; m.merge(box(0.05, 1.0, 0.05, STEEL, 7), xf(Math.sin(a) * (C + 1.27), y - 0.6, Math.cos(a) * (C + 1.27))); }
  }
  // 관측실
  m.merge(cyl(C + 1.8, C + 1.8, 0.5, 32, DARK, 2), xf(0, 13.4, 0));
  m.merge(cyl(C + 1.3, C + 1.3, 2.6, 32, GLASS, 11), xf(0, 13.9, 0));
  for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; m.merge(box(0.14, 2.6, 0.14, DARK, 7), xf(Math.sin(a) * (C + 1.32), 13.9, Math.cos(a) * (C + 1.32), a)); }
  m.merge(cyl(C + 2.2, C + 0.6, 1.6, 32, DARK, 2), xf(0, 16.5, 0));
  m.merge(cyl(1.0, 1.2, 1.2, 16, CONC, 2), xf(0, 18.0, 0));
  // 탐조등 머리 + 안테나 + 경광등
  m.merge(cyl(0.7, 0.55, 0.9, 16, DARK, 7), xf(0, 19.2, 0));
  m.merge(sphere(0.5, 10, [1, 0.95, 0.85], 5), xf(0, 19.6, 0.3));
  for (const [x, z, h] of [[0.8, 0.5, 4.5], [-0.7, -0.6, 3.2]]) m.merge(cyl(0.04, 0.02, h, 4, STEEL, 7), xf(x, 19.2, z));
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.4; m.merge(sphere(0.22, 6, RED, 5), xf(Math.sin(a) * (C + 2.0), 16.4, Math.cos(a) * (C + 2.0))); }
  // 철문 + 문 위 비상등
  m.merge(box(2.6, 3.4, 0.3, DARK, 7), xf(0, 0.6, C - 0.1));
  m.merge(box(2.0, 3.0, 0.2, PAINT, 7), xf(0, 0.6, C + 0.02));
  m.merge(box(0.6, 0.2, 0.3, RED, 5), xf(0, 4.2, C + 0.1));
  return m;
}
// 시계: 감시탑 몸통에 붙은 4개의 문자판 (12칸 눈금, 시침·분침)
function clockFace() {
  const m = new Mesh(), C = W.CORE;
  for (let f = 0; f < 4; f++) {
    const a = f * Math.PI / 2, r = C - 0.05, x = Math.sin(a) * r, z = Math.cos(a) * r;
    const at = (lx, ly, lz) => [x + Math.cos(a) * lx + Math.sin(a) * lz, 11.0 + ly, z - Math.sin(a) * lx + Math.cos(a) * lz];
    let p = at(0, 0, 0); m.merge(cyl(1.25, 1.25, 0.12, 24, [0.9, 0.88, 0.8], 5), xf(p[0], p[1], p[2], a, 1, 1, 1, Math.PI / 2));
    for (let k = 0; k < 12; k++) { const t = k / 12 * Math.PI * 2; p = at(Math.sin(t) * 1.0, Math.cos(t) * 1.0, 0.15); m.merge(box(0.08, k % 3 ? 0.14 : 0.28, 0.04, DARK, 0), xf(p[0], p[1] - 0.07, p[2], a)); }
    p = at(0, 0, 0.2); m.merge(box(0.08, 0.65, 0.04, DARK, 0), xf(p[0], p[1], p[2], a, 1, 1, 1, 0));         // 분침 12
    p = at(0, 0, 0.22); m.merge(box(0.1, 0.45, 0.04, DARK, 0), xf(p[0], p[1], p[2], a, 1, 1, 1, 0));
  }
  return m;
}
// 철골 감시탑: 네 다리 + X자 버팀, 사다리, 관측 부스(유리), 지붕, 탐조등
function watchTower() {
  const m = new Mesh();
  m.merge(box(5, 0.6, 5, CONC, 2), xf(0, 0, 0));
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) m.merge(box(0.3, 11, 0.3, PAINT, 7), xf(a * 2.0, 0.4, b * 2.0));
  for (let lv = 0; lv < 3; lv++) {
    const y = 1 + lv * 3.3;
    for (const s of [-1, 1]) {
      m.merge(box(4.2, 0.12, 0.12, PAINT, 7), xf(0, y + 3.0, s * 2.0));
      m.merge(box(0.12, 0.12, 4.2, PAINT, 7), xf(s * 2.0, y + 3.0, 0));
      m.merge(box(0.08, 4.4, 0.08, PAINT, 7), xf(0, y, s * 2.0, 0, 1, 1, 1, 0.0)); // 세로 보강
    }
  }
  for (let k = 0; k < 16; k++) m.merge(box(0.7, 0.05, 0.05, STEEL, 7), xf(0, 0.8 + k * 0.62, 2.35));   // 사다리 발판
  for (const s of [-1, 1]) m.merge(box(0.05, 10.4, 0.05, STEEL, 7), xf(s * 0.35, 0.6, 2.35));
  m.merge(box(6, 0.4, 6, CONC, 2), xf(0, 11, 0));
  for (const s of [-1, 1]) { m.merge(box(6, 1.0, 0.1, PAINT, 7), xf(0, 11.4, s * 2.95)); m.merge(box(0.1, 1.0, 6, PAINT, 7), xf(s * 2.95, 11.4, 0)); }
  m.merge(box(4.4, 2.4, 4.4, GLASS, 11), xf(0, 11.4, 0));
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) m.merge(box(0.16, 2.4, 0.16, DARK, 7), xf(a * 2.2, 11.4, b * 2.2));
  m.merge(box(6.6, 0.3, 6.6, DARK, 2), xf(0, 13.8, 0));
  m.merge(cyl(4.4, 0.2, 1.2, 4, DARK, 2), xf(0, 14.1, 0, Math.PI / 4));
  m.merge(cyl(0.45, 0.55, 0.6, 12, DARK, 7), xf(0, 14.1, 2.6));
  m.merge(sphere(0.42, 10, [1, 0.97, 0.9], 5), xf(0, 14.6, 2.75));
  m.merge(sphere(0.18, 6, RED, 5), xf(0, 15.4, 0));
  return m;
}
// 감방 한 칸: 뒷벽·칸막이, 철침대+매트리스+베개, 스테인리스 변기·세면대, 선반, 작은 창, 백열등(켜짐/꺼짐), 방 번호판
function cellMesh(dep, lit) {
  const m = new Mesh(), b = -dep / 2;
  m.merge(box(4.25, 3.6, 0.4, CONC, 2), xf(0, 0, b));
  m.merge(box(0.3, 3.6, dep, CONC, 2), xf(-2, 0, 0));
  m.merge(box(4.25, 0.25, dep, CONC, 2), xf(0, 3.35, 0));
  m.merge(box(4.0, 0.04, dep, [0.2, 0.2, 0.2], 2), xf(0, 0.0, 0));
  // 전구의 고정 간접광과 벽 모서리 그늘은 두 원형의 꼭짓점에만 기록한다.
  for (let i=0;i<m.v.length;i+=10) {
    const depth = (m.v[i+2]-b)/dep, height = m.v[i+1]/3.6;
    const light = (.5+.39*depth+.14*height)*(lit ? 1.19 : .84);
    m.v[i+6] *= light*(lit ? 1.24 : .89);
    m.v[i+7] *= light;
    m.v[i+8] *= light*(lit ? .74 : 1.13);
  }
  m.merge(box(4.03,.26,.065,PAINT,7),xf(0,.04,b+.218));
  m.merge(box(.07,.26,dep-.2,PAINT,7),xf(-1.83,.04,.1));
  m.merge(box(.31,.056,.31,DARK,7),xf(0,3.298,0));
  m.merge(lathe([[.27,0],[.24,.043],[.072,.16]],8,BED,7),xf(0,3.08,0));
  m.merge(box(0.6, 0.35, 0.1, [0.02, 0.03, 0.04], 11), xf(0.6, 2.4, b + 0.18));       // 철창 박힌 작은 창
  for (let k = 0; k < 3; k++) m.merge(box(0.03, 0.35, 0.03, DARK, 7), xf(0.42 + k * 0.18, 2.4, b + 0.24));
  m.merge(box(1.95, 0.08, 0.85, BED, 7), xf(-0.85, 0.45, b + 0.65));
  for (const [a, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) m.merge(box(0.05, 0.45, 0.05, BED, 7), xf(-0.85 + a * 0.92, 0, b + 0.65 + c * 0.38));
  m.merge(box(1.85, 0.14, 0.78, [0.62, 0.6, 0.55], 0), xf(-0.85, 0.53, b + 0.65));
  m.merge(box(0.45, 0.12, 0.6, [0.82, 0.8, 0.74], 0), xf(-1.55, 0.67, b + 0.65));
  m.merge(box(1.6, 0.06, 0.55, [0.32, 0.34, 0.42], 0), xf(-0.55, 0.67, b + 0.65));     // 담요
  m.merge(cyl(0.2, 0.17, 0.42, 10, [0.75, 0.76, 0.78], 7), xf(1.45, 0, b + 0.45));
  m.merge(box(0.42, 0.45, 0.16, [0.75, 0.76, 0.78], 7), xf(1.45, 0.25, b + 0.28));
  m.merge(box(0.5, 0.12, 0.35, [0.75, 0.76, 0.78], 7), xf(1.45, 0.95, b + 0.38));       // 세면대
  m.merge(box(1.0, 0.05, 0.25, [0.4, 0.3, 0.2], 1), xf(-0.9, 1.75, b + 0.33));          // 선반
  m.merge(box(0.2, 0.25, 0.15, [0.7, 0.68, 0.6], 0), xf(-1.15, 1.8, b + 0.33));          // 책
  m.merge(box(0.6, 0.35, 0.03, [0.85, 0.84, 0.78], 0), xf(-0.4, 1.95, b + 0.21));        // 벽 메모
  m.merge(cyl(0.06, 0.06, 0.2, 6, DARK, 7), xf(0, 3.15, 0));
  m.merge(sphere(0.13, 6, lit ? [1.0, 0.78, 0.45] : [0.25, 0.24, 0.22], lit ? 5 : 0), xf(0, 3.02, 0));
  m.merge(box(.55,.27,.05,DARK,7),xf(1.6,2.97,dep/2+.05));
  m.merge(box(.47,.197,.026,lit ? [.82,.58,.27] : [.43,.48,.46]),xf(1.6,3.006,dep/2+.085));
  for (const x of [1.45,1.54,1.72]) m.merge(box(.044,.124,.016,DARK,7),xf(x,3.042,dep/2+.1));
  return m;
}
// 감방 문 창살: 평철 틀 + 둥근 창살 + 음식 투입구 + 자물쇠
function barsMesh() {
  const m = new Mesh();
  const bar = weatheredBar(.045,3.3);
  for (let k=0;k<15;k++) m.merge(bar,xf(-1.82+k*.26,.02,0));
  for (const yy of [0.02, 1.1, 2.3, 3.2]) m.merge(box(4.1, 0.14, 0.08, PAINT, 7), xf(0, yy, 0));
  for (const s of [-1, 1]) m.merge(box(0.14, 3.3, 0.14, PAINT, 7), xf(s * 2.0, 0.02, 0));
  m.merge(box(0.14, 3.3, 0.12, PAINT, 7), xf(0.15, 0.02, 0));                            // 문 틀
  m.merge(box(0.5, 0.16, 0.12, PAINT, 7), xf(1.05, 1.18, 0.02));                         // 음식 투입구
  m.merge(box(0.2, 0.32, 0.2, DARK, 7), xf(0.3, 1.25, 0.05));
  m.merge(box(.43,.083,.12,RUST,7),xf(.25,1.42,.128));
  m.merge(box(.112,.17,.042,[.62,.4,.17],7),xf(.3,1.29,.179));
  m.merge(box(.031,.089,.016,DARK,7),xf(.3,1.33,.201));
  m.merge(box(.43,.088,.025,[.042,.03,.026]),xf(1.05,1.22,.086));
  m.merge(box(.56,.049,.23,RUST,7),xf(1.05,1.178,.12));
  return m;
}
// 위층 철제 복도: 격자 바닥 + 난간
function catwalk() {
  const m = new Mesh();
  m.merge(box(4.25, 0.1, 1.5, DARK, 7), xf(0, 0, 0));
  for (let k = 0; k < 8; k++) m.merge(box(0.03, 0.03, 1.5, STEEL, 7), xf(-1.9 + k * 0.54, 0.1, 0));
  m.merge(box(4.25, 0.07, 0.07, PAINT, 7), xf(0, 1.05, 0.72));
  m.merge(box(4.25, 0.04, 0.04, PAINT, 7), xf(0, 0.55, 0.72));
  for (const s of [-1, 1]) m.merge(box(0.06, 1.05, 0.06, PAINT, 7), xf(s * 2.0, 0, 0.72));
  m.merge(box(0.06, 0.6, 0.06, STEEL, 7), xf(0, -0.6, -0.6, 0, 1, 1, 1, 0.6));          // 받침
  return m;
}
// 철계단: 원점 = 아래 첫 단, +z로 길이 L 동안 높이 h만큼 오름 (경사 0.6)
function stairs(h, L) {
  const m = new Mesh(), n = Math.round(h / 0.3), d = L / n;
  for (let k = 0; k < n; k++) {
    m.merge(box(1.2, 0.07, d + 0.02, DARK, 7), xf(0, (k + 1) * h / n - 0.07, (k + 0.5) * d));
    m.merge(box(1.2, 0.02, 0.04, [0.75, 0.62, 0.15], 0), xf(0, (k + 1) * h / n, k * d + 0.03)); // 노란 미끄럼 방지 띠
  }
  for (const s of [-1, 1]) {
    m.merge(sweep((u) => [s * 0.62, u * h - 0.1, u * L], 4, 0.08, 0.25, PAINT, 7), xf(0, 0, 0));        // 옆판
    m.merge(sweep((u) => [s * 0.66, u * h + 0.95, u * L], 4, 0.05, 0.05, PAINT, 7), xf(0, 0, 0));       // 손잡이
    for (let k = 1; k <= 4; k++) m.merge(box(0.05, 1.0, 0.05, PAINT, 7), xf(s * 0.66, k / 4 * h * 0.97 - 0.05, k / 4 * L * 0.97));
    for (let k = 1; k <= 2; k++) m.merge(box(0.14, k / 2 * h, 0.14, DARK, 7), xf(s * 0.55, 0, k / 2 * L - 0.1)); // 받침 기둥
  }
  return m;
}
function wallLamp() {
  const m = new Mesh();
  m.merge(box(0.6, 0.18, 0.4, DARK, 7), xf(0, 0, 0.2));
  m.merge(box(0.45, 0.05, 0.3, LAMP, 5), xf(0, -0.04, 0.22));
  for (let k = 0; k < 3; k++) m.merge(box(0.02, 0.06, 0.32, DARK, 7), xf(-0.15 + k * 0.15, -0.06, 0.22));
  return m;
}
// 샐리포트 철문: 콘크리트 기둥 2개, 두꺼운 미닫이 철문, 위 표지판, 경광등
function gateMesh() {
  const m = new Mesh();
  for (const s of [-1, 1]) {
    m.merge(box(1.6, 10, 1.6, CONC, 2), xf(s * 3.4, 0, 0));
    m.merge(sphere(0.25, 8, RED, 5), xf(s * 3.4, 10.2, 0.9));
  }
  m.merge(box(8.4, 1.4, 1.6, CONC, 2), xf(0, 8.6, 0));
  m.merge(box(5.2, 7.6, 0.3, PAINT, 7), xf(0, 0, 0));
  for (let k = 0; k < 9; k++) m.merge(box(0.12, 7.6, 0.12, DARK, 7), xf(-2.4 + k * 0.6, 0, 0.2));
  for (const yy of [1.2, 3.8, 6.4]) m.merge(box(5.2, 0.24, 0.16, DARK, 7), xf(0, yy, 0.22));
  m.merge(box(5.2, 0.2, 0.6, DARK, 7), xf(0, 7.6, 0));                                  // 레일
  for (let k = 0; k < 10; k++) m.merge(box(0.42, 0.6, 0.05, k % 2 ? [0.9, 0.75, 0.1] : [0.08, 0.08, 0.08], 0), xf(-2.1 + k * 0.47, 0.2, 0.32)); // 노랑·검정 경고띠
  m.merge(box(4.6, 0.9, 0.1, [0.85, 0.82, 0.7], 0), xf(0, 9.0, 0.85));                  // 표지판
  m.merge(box(4.3, 0.12, 0.02, [0.6, 0.1, 0.05], 0), xf(0, 9.55, 0.91));
  return m;
}
function hoopMesh() {
  const m = new Mesh();
  m.merge(cyl(0.11, 0.11, 3.4, 10, PAINT, 7), xf(0, 0, 0));
  m.merge(box(0.8, 0.12, 0.8, CONC, 2), xf(0, 0, 0));
  m.merge(box(1.8, 1.1, 0.08, WHITE, 0), xf(0, 3.0, 0.45));
  m.merge(box(0.6, 0.45, 0.09, [0.7, 0.2, 0.1], 0), xf(0, 3.1, 0.46));
  m.merge(box(0.1, 0.1, 0.55, STEEL, 7), xf(0, 3.2, 0.2));
  m.merge(torus(0.23, 0.02, 14, 4, ORANGE, 7), xf(0, 3.05, 0.75));
  m.merge(box(.51,.36,.019,WHITE),xf(0,3.145,.508));
  m.merge(box(.18,.089,.12,ORANGE,7),xf(0,3.007,.519));
  for (let k=0;k<8;k++) for (const s of [-1,1]) {
    m.merge(sweep(u=>{
      const a=(k+s*u)*Math.PI/4, r=.224-.071*u;
      return [Math.cos(a)*r,3.05-.395*u,.75+Math.sin(a)*r];
    },2,.012,.012,WHITE),xf(0,0,0));
  }
  return m;
}
function benchMesh() {
  const m = new Mesh();
  m.merge(box(2.4, 0.1, 0.5, CONC, 2), xf(0, 0.42, 0));
  for (const s of [-1, 1]) m.merge(box(0.25, 0.42, 0.42, CONC, 2), xf(s * 0.95, 0, 0));
  return m;
}
function tableMesh() {
  const m = new Mesh();
  m.merge(box(2.0, 0.12, 0.9, CONC, 2), xf(0, 0.75, 0));
  m.merge(cyl(0.18, 0.22, 0.75, 10, CONC, 2), xf(0, 0, 0));
  for (const s of [-1, 1]) { m.merge(box(2.0, 0.1, 0.35, CONC, 2), xf(0, 0.42, s * 0.85)); m.merge(box(0.3, 0.42, 0.3, CONC, 2), xf(0, 0, s * 0.85)); }
  return m;
}
function pullupBar() {
  const m = new Mesh();
  for (const s of [-1, 1]) m.merge(cyl(0.07, 0.07, 2.5, 8, PAINT, 7), xf(s * 0.9, 0, 0));
  m.merge(box(1.9, 0.05, 0.05, STEEL, 7), xf(0, 2.4, 0));
  for (const s of [-1, 1]) m.merge(cyl(0.05, 0.05, 1.4, 6, PAINT, 7), xf(s * 0.9, 0, 0.6));
  m.merge(box(1.9, 0.05, 0.05, STEEL, 7), xf(0, 1.35, 0.6));
  return m;
}
function weightRack() {
  const m = new Mesh();
  m.merge(box(1.4, 0.4, 0.5, PAINT, 7), xf(0, 0, 0));
  m.merge(box(1.9, 0.06, 0.06, STEEL, 7), xf(0, 0.48, 0));
  for (const s of [-1,1]) {
    const angle=s*Math.PI/2;
    m.merge(cyl(.28,.28,.081,12,DARK,7),xf(s*.71,.51,0,angle,1,1,1,Math.PI/2));
    m.merge(cyl(.208,.193,.064,12,PAINT,7),xf(s*.79,.51,0,angle,1,1,1,Math.PI/2));
    m.merge(cyl(.073,.068,.05,8,RUST,7),xf(s*.853,.51,0,angle,1,1,1,Math.PI/2));
    m.merge(box(.11,.081,.247,STEEL,7),xf(s*.591,.4,0));
  }
  m.merge(box(1.8, 0.08, 0.5, [0.15, 0.1, 0.08], 0), xf(0, 0.0, 1.0));                  // 고무 매트
  return m;
}
// 나트륨 투광등: 굵은 철주 + 받침, 위에 4개 등 (셰이더의 투광등 위치와 같음)
function floodLight() {
  const m = new Mesh();
  m.merge(box(0.9, 0.3, 0.9, CONC, 2), xf(0, 0, 0));
  m.merge(cyl(0.16, 0.1, 10, 8, PAINT, 7), xf(0, 0.3, 0));
  m.merge(box(2.2, 0.12, 0.12, PAINT, 7), xf(0, 10.0, 0));
  for (let k = 0; k < 4; k++) {
    const x = -0.9 + k * 0.6;
    m.merge(box(0.5, 0.4, 0.35, DARK, 7), xf(x, 9.7, 0.15, 0, 1, 1, 1, -0.5));
    m.merge(box(0.42, 0.04, 0.3, SODIUM, 5), xf(x, 9.66, 0.22, 0, 1, 1, 1, -0.5));
  }
  for (let k = 0; k < 14; k++) m.merge(box(0.4, 0.04, 0.05, STEEL, 7), xf(0, 0.8 + k * 0.65, -0.2)); // 사다리
  m.merge(box(0.5, 0.7, 0.3, [0.5, 0.52, 0.5], 7), xf(0, 1.2, 0.22));                     // 배전함
  return m;
}
function cctvPole() {
  const m = new Mesh();
  m.merge(cyl(0.08, 0.06, 6, 8, PAINT, 7), xf(0, 0, 0));
  m.merge(box(0.08, 0.08, 0.6, PAINT, 7), xf(0, 5.8, 0.25));
  m.merge(box(0.22, 0.22, 0.5, WHITE, 7), xf(0, 5.6, 0.6, 0, 1, 1, 1, -0.3));
  m.merge(sphere(0.04, 4, RED, 5), xf(0.08, 5.75, 0.86));
  m.merge(cyl(0.18, 0.28, 0.4, 10, [0.6, 0.6, 0.58], 7), xf(0, 4.8, 0.2, 0, 1, 1, 1, 1.2)); // 확성기
  return m;
}
function drainMesh() {
  const m=box(.9,.034,.9,[.044,.051,.059],7);
  for (const s of [-1,1]) m.merge(box(.088,.017,.9,RUST,7),xf(s*.404,.034,0));
  for (let i=-4;i<=4;i++) m.merge(box(.744,.023,.052,i%3?STEEL:PAINT,7),xf(0,.034,.099*i));
  return m;
}
function drumMesh() {
  const m = new Mesh();
  // 함몰된 뚜껑과 말아 올린 가장자리, 용접 턱 아래로 색이 번진다.
  const profile = [[.448,0],[.457,.059],[.446,.082],[.446,.287],[.474,.31],[.446,.339],[.446,.75],[.473,.78],[.446,.81],[.446,1.056],[.463,1.097],[.424,1.097],[.415,1.067],[.001,1.067]];
  const body = lathe(profile,14,RUST,7);
  for (let i=0;i<body.v.length;i+=10) {
    const [x,y,z]=[body.v[i],body.v[i+1],body.v[i+2]];
    const oxidized = y<.29 || y>.81 || Math.sin(18*x+31*z+3*y)>.59;
    const c = oxidized ? RUST : PAINT;
    const wear = .89+.16*Math.cos(32*x-8*z)+(y===.31 || y===.78 || y===1.097 ? .35 : 0);
    for (let j=0;j<3;j++) body.v[i+6+j]=c[j]*wear;
  }
  m.merge(body,xf(0,0,0));
  m.merge(cyl(.071,.064,.031,6,DARK,7),xf(.25,1.067,0));
  return m;
}
function palletMesh() {
  const m = new Mesh();
  for (let k = 0; k < 5; k++) m.merge(box(1.2, 0.03, 0.16, [0.42, 0.33, 0.22], 1), xf(0, 0.14, -0.4 + k * 0.2));
  for (const s of [-1, 0, 1]) m.merge(box(0.1, 0.12, 0.95, [0.36, 0.28, 0.19], 1), xf(s * 0.5, 0, 0));
  m.merge(box(1.0, 0.5, 0.8, [0.5, 0.48, 0.42], 0), xf(0, 0.17, 0));                    // 덮개 씌운 짐
  for (const s of [-1,1]) {
    m.merge(box(.067,.54,.821,PAINT,7),xf(s*.31,.14,0));
    m.merge(box(.098,.082,.03,RUST,7),xf(s*.31,.48,.413));
  }
  return m;
}
function tabletMesh() {
  const m = new Mesh();
  m.merge(box(1.6, 0.25, 0.9, [0.2, 0.2, 0.22], 2), xf(0, 0, 0));
  m.merge(box(1.3, 1.6, 0.25, [0.28, 0.27, 0.3], 2), xf(0, 0.2, 0, 0, 1, 1, 1, -0.15));
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) m.merge(box(0.28, 0.28, 0.05, [0.7, 0.45, 1.0], 5), xf(-0.36 + c * 0.36, 0.55 + r * 0.36, 0.08 + r * 0.05, 0, 1, 1, 1, -0.15));
  return m;
}
// 등대: 흰·빨강 줄무늬 원뿔 탑, 회랑, 등실(빛나는 렌즈)
function lighthouse() {
  const m = new Mesh();
  for (let k = 0; k < 6; k++) m.merge(cyl(2.6 - k * 0.25, 2.35 - k * 0.25, 3, 20, k % 2 ? [0.7, 0.12, 0.08] : [0.85, 0.84, 0.8], 2), xf(0, k * 3, 0));
  m.merge(cyl(1.9, 1.9, 0.3, 20, DARK, 7), xf(0, 18, 0));
  m.merge(cyl(1.0, 1.0, 1.8, 16, [1.0, 0.92, 0.7], 5), xf(0, 18.3, 0));
  m.merge(cyl(1.3, 0.1, 1.2, 16, DARK, 7), xf(0, 20.1, 0));
  return m;
}
function dockMesh() {
  const m = new Mesh();
  for (let k = 0; k < 12; k++) m.merge(box(3, 0.15, 0.9, [0.3, 0.24, 0.17], 1), xf(k % 5 === 3 ? 0.4 : 0, 0.8 + (k > 8 ? -0.3 * (k - 8) : 0), -k * 1.0, 0, 1, 1, 1, k > 8 ? 0.2 : 0));
  for (let k = 0; k < 4; k++) for (const s of [-1, 1]) m.merge(cyl(0.14, 0.14, 4, 6, [0.22, 0.18, 0.13], 1), xf(s * 1.4, -3, -k * 3.2));
  return m;
}
function rockMesh(k) {
  const m = sphere(1, 7, k ? [0.2, 0.2, 0.21] : [0.14, 0.15, 0.16], 2);
  for (let i = 0; i < m.v.length; i += 10) { const s = 0.75 + 0.5 * Math.abs(Math.sin(m.v[i] * 3.1 + m.v[i + 2] * 2.3 + k)); m.v[i] *= s; m.v[i + 1] *= 0.9 + 0.2 * s; m.v[i + 2] *= s; }
  return m;
}
