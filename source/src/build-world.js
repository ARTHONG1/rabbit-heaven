// 월드 배치: 원형별 인스턴스 목록 생성 + 충돌체 등록
import * as W from './heaven-world.js';
import * as M from './models.js';
import { rng, fbm } from './math.js';
import { Mesh, xf, box } from './mesh.js';
import { portal } from './hell-models.js';
import { lodgeExterior } from './lodge-exterior.js';
import { WINTER } from './season.js';
import { christmasTree, treeBase, treeOrnaments } from './winter-tree.js';
import { dressVillage, iceFlower, snowmen } from './winter-world.js';

// 반환: [{ mesh, inst: Float32Array(8n), shadow: bool, name }]
export function buildWorld(quality = 1) {
  const R = rng(20261211);
  const groups = new Map();
  const add = (name, mesh, x, y, z, ry = 0, s = 1, sy = s, seed = R(), shadow = true) => {
    if (!groups.has(name)) groups.set(name, { mesh: mesh(), list: [], shadow });
    groups.get(name).list.push(x, y, z, ry, s, sy, s, seed);
  };
  W.OBSTACLES.length = 0; // 그리는 방식을 바꿔 다시 만들 때 겹치지 않게
  const obstacle = (x, z, r) => W.OBSTACLES.push([x, z, r]);
  const H = W.height;
  const L = W.LODGE_GATE;
  const nearLodge = (x, z, pad) => Math.abs(x - L.x) < 8 + pad && z > L.z - 9 - pad && z < L.z + 10 + pad;
  const free = (x, z, pad = 3) => !nearLodge(x, z, pad) && W.land(x, z) > 0.98 && W.land(x + pad, z) > 0.9 && W.land(x - pad, z) > 0.9 && W.land(x, z + pad) > 0.9 && W.land(x, z - pad) > 0.9 && W.pathDist(x, z) > pad && Math.hypot(x - W.PLAZA.x, z - W.PLAZA.z) > W.PLAZA.r + pad;
  const inPond = (x, z, k = 1.15) => Math.hypot((x - W.POND.x) / W.POND.rx, (z - W.POND.z) / W.POND.rz) < k;
  const nearObs = (x, z, d) => Math.hypot(x - W.OBS.x, z - W.OBS.z) < d || Math.hypot(x - W.PORTAL.x, z - W.PORTAL.z) < 9;

  // ── 벌집 광장 ──
  if (!WINTER) add('fountain', () => M.fountain(), 0, W.PLAZA.y, 0, 0, 1, 1, 0.5);
  obstacle(0, 0, 4.6);
  // 광장 둘레: 육각형 꼭짓점마다 등불, 변마다 벤치 대신 낮은 육각 돌
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const x = Math.cos(a) * 19, z = Math.sin(a) * 19;
    if (W.pathDist(x, z) > 2.5) { add('lantern', () => M.lantern(), x, H(x, z), z, -a); obstacle(x, z, 0.4); }
  }
  // 토끼 마을 집: 광장 둘레 (길과 겹치지 않는 각도)
  const houseSpots = [[-30, 18, 0.6], [-24, 34, -0.6], [28, 20, 2.4], [34, 34, 2.9], [-38, -2, 1.6], [24, -28, -2.4], [-24, 51, 0.2], [16, 50, -0.2], [44, -6, 2.0]];
  houseSpots.forEach(([x, z], i) => {
    // 문은 광장을 향하도록
    const ry = Math.atan2(-x, -z);
    if (W.pathDist(x, z) < 5) return;
    add('house', () => M.house(7), x, H(x, z), z, ry, 0.95 + 0.15 * (i % 3) / 2, 1);
    obstacle(x, z, 3.3);
  });

  // ── 달 산장: 원점은 빛나는 문 한가운데의 지면 ──
  add('lodge', lodgeExterior, L.x, H(L.x, L.z), L.z, L.ry, 1, 1, 0.5);

  // ── 토끼굴 입구 (출발점) + 터널 ──
  const B = W.BURROW;
  add('burrow', () => M.burrowGate(), B.x, B.y, B.z, B.face, 1.0, 1.0, 0.3);
  add('tunnel', () => M.tunnel(14), B.x, B.y, B.z, B.face, 1, 1, 0.3);
  // 터널 벽 충돌: 좌우
  for (let k = 0; k < 14; k += 1.5) { obstacle(B.x - 2.7, B.z + k, 0.5); obstacle(B.x + 2.7, B.z + k, 0.5); }
  obstacle(B.x, B.z + 14.5, 2.6);

  // ── 포물선 다리 ──
  const Bd = W.BRIDGE;
  const y0 = H(Bd.x, Bd.z0), y1 = H(Bd.x, Bd.z1);
  add('bridge', () => M.parabolaBridge(Math.abs(Bd.z1 - Bd.z0), Bd.rise, Bd.w, y0 + 0.15, y1 + 0.15), Bd.x, 0, Bd.z0, Math.PI, 1, 1, 0.5);

  // ── 달 관측소 ──
  const O = W.OBS;
  add('observatory', () => M.observatory(), O.x, O.y, O.z, 0.35, 1, 1, 0.4);
  obstacle(O.x, O.z, 5.6);
  // 관측소 앞 혼천의 (받침대 위)
  const px = O.x - 3, pz = O.z + 11.5, py = H(px, pz);
  W.LANDMARKS.armillary = [px, py + 5.2, pz];
  add('pedestal', () => M.pedestal(), px, py, pz, 0, 1, 1, 0.5);
  add('armillary', () => M.armillary(), px, py + 5.2, pz, 0.6, 0.5, 0.5, 0.5);
  obstacle(px, pz, 1.4);

  // ── 지옥으로 가는 포털 (달궁 섬 가장자리) ──
  const PO = W.PORTAL;
  add('portal', () => portal([1.0, 0.3, 0.1], [0.2, 0.17, 0.17]), PO.x, H(PO.x, PO.z), PO.z, PO.ry, 1, 1, 0.5);
  obstacle(PO.x + Math.sin(PO.ry + Math.PI / 2) * 3.3, PO.z + Math.cos(PO.ry + Math.PI / 2) * 4.1, 0.6);
  obstacle(PO.x - Math.sin(PO.ry + Math.PI / 2) * 3.3, PO.z - Math.cos(PO.ry + Math.PI / 2) * 4.1, 0.6);

  // ── 나선 꽃밭: 해바라기 배열 (황금각) ──
  const golden = Math.PI * (3 - Math.sqrt(5));
  const cols = [[0.92, 0.90, 0.86], [0.85, 0.45, 0.62], [0.55, 0.50, 0.92], [0.95, 0.62, 0.22]];
  const nF = Math.round(900 * quality);
  for (let i = 1; i < nF; i++) {
    const r = 0.85 * Math.sqrt(i), a = i * golden;
    const x = W.MEADOW.x + Math.cos(a) * r, z = W.MEADOW.z + Math.sin(a) * r;
    if (r > W.MEADOW.r - 1 || W.pathDist(x, z) < 1.4) continue;
    const ring = Math.floor(r / 5.5) % 4;
    add('flower' + ring, () => WINTER ? iceFlower(ring) : M.flower(cols[ring]), x, H(x, z), z, a, 0.9 + 0.3 * R(), 1, R(), false);
  }

  // 화질과 관계없이 숲길 쪽 지붕을 가린다. 현관 앞과 언덕 옆은 비워 둔다.
  for (const [dx,dz,s] of [[-5,14,1.15],[1,16,1.3],[6,13,1.15],[11,15,1.35],[14,10,1.1],[13,5,1.25],[15,-1,1.4],[12,-6,1.2]]) {
    const x=L.x+dx, z=L.z+dz;
    add('pine0', () => M.tree(31,1), x, H(x,z)-.2, z, dx, s, s, .5);
    obstacle(x, z, .45*s);
  }

  // ── 숲: 포아송 원판 비슷하게 (격자 + 지터) ──
  const step = 7.5 / Math.sqrt(quality);
  for (let gz = -170; gz < 170; gz += step) for (let gx = -170; gx < 170; gx += step) {
    const x = gx + (R() - 0.5) * step * 0.9, z = gz + (R() - 0.5) * step * 0.9;
    const r = 0;
    if (r > 235) continue;
    const dens = 0.55 + 0.45 * fbm(x / 45 + 3, z / 45, 3) + (r > 120 ? 0.25 : 0);
    if (R() > dens) continue;
    if (!free(x, z, 4.5) || inPond(x, z, 1.25) || nearObs(x, z, 22) || Math.hypot(x - W.MEADOW.x, z - W.MEADOW.z) < W.MEADOW.r + 3) continue;
    if (Math.hypot(x - B.x, z - (B.z - 4)) < 12) continue;
    if (W.OBSTACLES.some(([ox, oz, or]) => Math.hypot(x - ox, z - oz) < or + 2.5)) continue;
    const y = H(x, z);
    const kind = y > 18 || R() < 0.3 ? 1 : 0;
    const s = 0.8 + R() * 0.55;
    add(kind ? 'pine' + (R() < 0.5 ? 0 : 1) : 'tree' + Math.floor(R() * 3), kind ? () => M.tree(kind ? 31 : 5, 1) : () => M.tree(11, 0), x, y - 0.2, z, R() * 6.28, s, s * (0.9 + 0.3 * R()));
    obstacle(x, z, 0.45 * s);
  }
  // 프로토타입 시드를 다양화
  for (const [k, g] of groups) {
    if (k.startsWith('tree')) g.mesh = M.tree(11 + Number(k.slice(4)) * 13, 0);
    if (k.startsWith('pine')) g.mesh = M.tree(31 + Number(k.slice(4)) * 17, 1);
  }

  // ── 바위, 덤불, 길가 돌 ──
  for (let i = 0; i < 520 * quality; i++) {
    const x = (R() - 0.5) * 340, z = (R() - 0.5) * 340 - 30;
    if (!free(x, z, 2.2) || nearObs(x, z, 12)) continue;
    const big = R() < 0.18;
    const s = big ? 1.4 + R() * 2 : 0.35 + R() * 0.6;
    const nm = (big ? 'rockB' : 'rockS') + (i % 3);
    add(nm, () => M.rock(i % 3 + (big ? 10 : 20)), x, H(x, z) - s * 0.25, z, R() * 6.28, s, s * (0.6 + 0.4 * R()));
    if (big) obstacle(x, z, s * 0.9);
  }
  for (let i = 0; i < 700 * quality; i++) {
    const x = (R() - 0.5) * 340, z = (R() - 0.5) * 340 - 30;
    if (!free(x, z, 2.0) || inPond(x, z, 1.05) || nearObs(x, z, 12)) continue;
    add('bush' + (i % 2), () => M.bush(i % 2 + 3), x, H(x, z), z, R() * 6.28, 0.7 + R() * 0.7);
  }
  // 길가 경계석: 경로를 따라 띄엄띄엄
  for (const pts of W.PATH_PTS) for (let i = 2; i < pts.length - 2; i += 2) {
    const [ax2, az2] = pts[i], [bx, bz] = pts[i + 1];
    const dx = bx - ax2, dz = bz - az2, l = Math.hypot(dx, dz);
    for (const s of [-1, 1]) {
      if (R() < 0.45) continue;
      const x = ax2 - (dz / l) * 2.7 * s, z = az2 + (dx / l) * 2.7 * s;
      if (nearLodge(x, z, 0.5) || W.land(x, z) < 0.98 || inPond(x, z, 1.0) || Math.hypot(x, z) < W.PLAZA.r + 1 || W.pathDist(x, z) < 2.2) continue;
      add('edge' + (i % 3), () => M.rock(40 + (i % 3)), x, H(x, z) - 0.08, z, R() * 6.28, 0.28 + R() * 0.2, 0.22);
    }
  }
  // 연못가 갈대 (잎 재질의 가는 실린더 묶음)
  for (let i = 0; i < 420 * quality; i++) {
    const a = R() * Math.PI * 2, k = 0.98 + R() * 0.16;
    const x = W.POND.x + Math.cos(a) * W.POND.rx * k, z = W.POND.z + Math.sin(a) * W.POND.rz * k;
    if (Math.abs(x - W.BRIDGE.x) < 3.5 || W.pathDist(x, z) < 1.5) continue;
    add('reed', () => reedClump(), x, H(x, z) - 0.1, z, R() * 6.28, 0.8 + R() * 0.6, 0.8 + R() * 0.8, R(), false);
  }
  // 울타리: 마을 집 사이 작은 텃밭 경계
  for (const [x0, z0, a] of [[-30, 26, 0.3], [31, 27, 2.8], [-25, 45, 0.2]]) {
    for (let k = 0; k < 4; k++) {
      const x = x0 + Math.cos(a) * k * 2.1, z = z0 + Math.sin(a) * k * 2.1;
      if (W.pathDist(x, z) < 2.4) continue;
      add('fence', () => M.fence(), x, H(x, z), z, -a, 1, 1);
    }
  }

  const out = [];
  // 원본 배치 난수와 장애물 순서를 모두 소비한 다음 겨울 장식과 충돌을 추가한다.
  if (WINTER) {
    const lite = quality < .8;
    const inst = new Float32Array([0, W.PLAZA.y, 0, 0, 1, 1, 1, 9]);
    for (let lod = 0; lod < 3; lod++) {
      out.push({ name: 'bigFir', inst, lod, shadow: lod === 1, mesh: christmasTree(lod) });
    }
    // 잎 전용 패스와 일반 재질을 분리. 구슬 수백 개에는 개별 그림자를 그리지 않는다.
    add('firDecor', () => treeOrnaments(quality <= 1), 0, W.PLAZA.y, 0, 0, 1, 1, .5, false);
    add('firBase', () => treeBase(lite), 0, W.PLAZA.y, 0, 0, 1, 1, .5);
    dressVillage(W, groups, lite);
    snowmen(W, groups.get('house').list, add, obstacle, lite);
  }
  for (const [name, g] of groups) out.push({ name, mesh: g.mesh, inst: new Float32Array(g.list), shadow: g.shadow });
  return out;
}

function reedClump() {
  const m = new Mesh();
  const R = rng(5);
  for (let i = 0; i < 7; i++) {
    const a = R() * 6.28, r = R() * 0.25, h = 1.2 + R() * 0.9;
    m.merge(box(0.03, h, 0.03, [0.25 + 0.1 * R(), 0.32, 0.12], 3), xf(Math.cos(a) * r, 0, Math.sin(a) * r, a, 1, 1, 1, (R() - 0.5) * 0.25));
    if (R() < 0.4) m.merge(box(0.07, 0.3, 0.07, [0.35, 0.22, 0.12], 3), xf(Math.cos(a) * r, h, Math.sin(a) * r, a));
  }
  return m;
}
