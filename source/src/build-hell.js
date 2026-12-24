// 지옥도 배치: 원형별 인스턴스 + 충돌체 (build-world.js와 같은 반환 형식)
import * as W from './hell-world.js';
import * as M from './models.js';
import * as HM from './hell-models.js';
import { blockEntrance } from './block-entrance.js';
import { rng, fbm } from './math.js';
import { Mesh, xf, box } from './mesh.js';

export function buildHell(quality = 1) {
  const R = rng(66613);
  const groups = new Map();
  const add = (name, mesh, x, y, z, ry = 0, s = 1, sy = s, seed = R(), shadow = true, sz = s) => {
    if (!groups.has(name)) groups.set(name, { mesh: mesh(), list: [], shadow });
    groups.get(name).list.push(x, y, z, ry, s, sy, sz, seed);
  };
  W.OBSTACLES.length = 0; // 그리는 방식을 바꿔 다시 만들 때 겹치지 않게
  const obstacle = (x, z, r) => W.OBSTACLES.push([x, z, r]);
  const H = W.height;
  const C = W.CONE, rim = C.r0 + C.dr * (C.n - 1);
  const busy = (x, z, pad) => W.pathDist(x, z) < pad || Math.hypot(x - C.x, z - C.z) < rim + pad ||
    (Math.abs(x - W.BRIDGE.x) < 5 && z > -35 && z < 18) || // 길과 사슬 다리 사이
    (x > 45 && z < -32 && W.pathDist(x, z) < 5) ||
    Math.hypot(x - W.BLOCK.x, z - W.BLOCK.z) < W.BLOCK.r + 4 + pad ||
    Math.hypot(x - W.PLAZA.x, z - W.PLAZA.z) < W.PLAZA.r + pad || Math.hypot(x - W.MIRROR.x, z - W.MIRROR.z) < W.MIRROR.r + 6 + pad ||
    Math.hypot(x - W.TOWER.x, z - W.TOWER.z) < 12 + pad || Math.hypot(x - W.GATE.x, z - W.GATE.z) < 9;
  const free = (x, z, pad) => W.land(x, z) > 0.98 && W.land(x + pad, z) > 0.9 && W.land(x - pad, z) > 0.9 && W.land(x, z + pad) > 0.9 && W.land(x, z - pad) > 0.9 && !busy(x, z, pad);

  // ── 천국으로 가는 포털 (원뿔 바닥 가운데) ──
  const PO = W.PORTAL;
  add('portal', () => HM.portal([1.0, 0.85, 0.45], [0.95, 0.92, 0.88]), PO.x, H(PO.x, PO.z), PO.z, PO.ry, 1, 1, 0.5);
  obstacle(PO.x - 4.1, PO.z, 0.6); obstacle(PO.x + 4.1, PO.z, 0.6);
  // 원뿔 고리마다 붉은 등 (고리 k에 3+k개 — 등차)
  for (let k = 1; k < C.n; k += 2) {
    const r = C.r0 + C.dr * k - 1.2, cnt = 3 + k * 2;
    for (let i = 0; i < cnt; i++) {
      // 첫 고리의 등이 출발 지점과 겹치지 않게 고리만 조금 돌린다.
      const a = (i / cnt) * Math.PI * 2 + k + (k === 1 ? 0.2 : 0), x = C.x + Math.cos(a) * r, z = C.z + Math.sin(a) * r;
      if (W.pathDist(x, z) < 2.5 || Math.abs(x - PO.x) < 4.5 && Math.abs(z - PO.z) < 8) continue;
      add('redLantern', () => HM.redLantern(), x, H(x, z), z, -a, 1, 1); obstacle(x, z, 0.35);
    }
  }

  // ── 주상절리 육각 광장: 육각 격자 위 기둥 높이 = 가운데로부터 고리 번호 ──
  const P = W.PLAZA, hs = 1.9;
  for (let q = -10; q <= 10; q++) for (let r = -10; r <= 10; r++) {
    const x = P.x + hs * Math.sqrt(3) * (q + r / 2), z = P.z + hs * 1.5 * r;
    const ring = Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
    const d = Math.hypot(x - P.x, z - P.z);
    if (d > P.r + 6 || d < 4) continue;
    const walk = d < P.r - 1 && (ring % 3 !== 0 || W.pathDist(x, z) < 3);
    const h = walk ? 0.15 + 0.1 * (ring % 3) : 1.2 + 0.7 * (ring % 4) + 1.4 * R();
    add('hexCol', () => HM.hexColumn(), x, H(x, z) - 1.2, z, 0, hs * 0.97, h + 1.2, R(), true, hs * 0.97);
    if (!walk) obstacle(x, z, hs * 0.85);
  }

  // ── 현수선 사슬 다리: 발판 + 양쪽 사슬 난간 ──
  const B = W.BRIDGE;
  for (let i = 0; i <= 40; i++) {
    const t = i / 40, z = B.z0 + (B.z1 - B.z0) * t, y = W.bridgeY(t) - 0.15;
    add('plank', () => box1(), B.x, y - 0.12, z, 0, 1, 1, R());
    for (const s of [-1, 1]) add('chain', () => HM.chainLink(), B.x + s * B.w / 2, y + 1.0 + 0.05 * Math.sin(i), z, 0, 1, 1, R(), false);
  }
  for (const zz of [B.z0, B.z1]) for (const s of [-1, 1]) {
    add('chainPost', () => HM.redLantern(), B.x + s * (B.w / 2 + 0.4), H(B.x, zz), zz, s > 0 ? 0 : Math.PI, 1.1, 1.1);
    obstacle(B.x + s * (B.w / 2 + 0.4), zz, 0.3);
  }

  // ── 업경대 (용암 못 위 흑요석 원판) ──
  const Mi = W.MIRROR;
  W.LANDMARKS.mirror = [Mi.x, Mi.y + 6, Mi.z];
  add('mirror', () => HM.mirror(), Mi.x, Mi.y + 6, Mi.z, 0.6, 1, 1, 0.5);
  for (const s of [-1, 1]) {
    const x = Mi.x + Math.cos(0.6) * s * 5.2, z = Mi.z - Math.sin(0.6) * s * 5.2;
    add('mirrorPost', () => HM.obsidianWall(), x, H(x, z), z, 0.6 + Math.PI / 2, 0.5, 6.5, 0.5, true, 1);
  }

  const door = W.BLOCK_GATE;
  add('blockEntrance', blockEntrance, door.x, W.BLOCK.y, door.z, door.ry, 1, 1, .5);

  // ── 불의 탑과 정십이면체 ──
  const T = W.TOWER;
  add('tower', () => HM.fireTower(), T.x, T.y, T.z, 0, 1, 1, 0.5);
  obstacle(T.x, T.z, 6.2);
  W.LANDMARKS.dodeca = [T.x, T.y + 21.5, T.z];
  add('dodeca', () => HM.dodecahedron(2.4, [1.0, 0.18, 0.06], 5), T.x, T.y + 21.5, T.z, 0.3, 1, 1, 0.5);

  // ── 시왕의 문 ──
  const G = W.GATE;
  add('gate', () => HM.kingsGate(), G.x, H(G.x, G.z) - 0.2, G.z, G.ry, 1, 1, 0.5);
  for (const s of [-1, 1]) obstacle(G.x + Math.cos(G.ry) * s * 4.2, G.z - Math.sin(G.ry) * s * 4.2, 0.9);

  // ── 길가 흑요석 벽과 붉은 등 ──
  for (const pts of W.PATH_PTS) for (let i = 2; i < pts.length - 2; i += 3) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz) || 1;
    for (const s of [-1, 1]) {
      const x = ax - (dz / l) * 3.2 * s, z = az + (dx / l) * 3.2 * s;
      if (Math.hypot(x - W.BLOCK_GATE.x, z - W.BLOCK_GATE.z) < 10) continue;
      if (W.land(x, z) < 0.98 || W.pathDist(x, z) < 2.6 || Math.hypot(x - C.x, z - C.z) < rim + 2) continue;
      if (R() < 0.3) { add('redLantern', () => HM.redLantern(), x, H(x, z), z, Math.atan2(dz, dx), 1, 1); obstacle(x, z, 0.35); }
      else if (R() < 0.5) add('wall', () => HM.obsidianWall(), x, H(x, z) - 0.3, z, -Math.atan2(dz, dx), 1, 0.7 + 0.6 * R());
    }
  }

  // ── 현무암 바위와 마른 가시나무 ──
  for (let i = 0; i < 520 * quality; i++) {
    const x = (R() - 0.5) * 340, z = (R() - 0.5) * 340;
    if (!free(x, z, 2.2)) continue;
    const big = R() < 0.25, s = big ? 1.4 + R() * 2.4 : 0.35 + R() * 0.6;
    add((big ? 'hrockB' : 'hrockS') + (i % 3), () => M.rock(i % 3 + (big ? 50 : 60)), x, H(x, z) - s * 0.25, z, R() * 6.28, s, s * (0.7 + 0.6 * R()));
    if (big) obstacle(x, z, s * 0.9);
  }
  for (let i = 0; i < 160 * quality; i++) {
    const x = (R() - 0.5) * 340, z = (R() - 0.5) * 340;
    if (!free(x, z, 4) || fbm(x / 30, z / 30, 2) < 0.45) continue;
    const s = 0.7 + R() * 0.5;
    add('deadTree' + (i % 2), () => M.tree(71 + (i % 2) * 7, 1), x, H(x, z) - 0.2, z, R() * 6.28, s, s * 1.2);
    obstacle(x, z, 0.4 * s);
  }
  // 작은 주상절리 무리 (섬 곳곳)
  for (let i = 0; i < 90 * quality; i++) {
    const x = (R() - 0.5) * 340, z = (R() - 0.5) * 340;
    if (!free(x, z, 3)) continue;
    for (let k = 0; k < 7; k++) {
      const a = (k / 6) * Math.PI * 2, rr = k ? 1.6 : 0, xx = x + Math.cos(a) * rr, zz = z + Math.sin(a) * rr;
      add('hexCol', () => HM.hexColumn(), xx, H(xx, zz) - 1, zz, 0, 0.92, 1.5 + 3 * R() * (k ? 0.6 : 1), R(), true, 0.92);
    }
    obstacle(x, z, 2.6);
  }

  const out = [];
  for (const [name, g] of groups) out.push({ name, mesh: g.mesh, inst: new Float32Array(g.list), shadow: g.shadow });
  return out;
}
// 다리 발판 (쇠 테를 두른 검은 나무판)
function box1() {
  const m = new Mesh();
  m.merge(box(2.6, 0.14, 0.62, [0.22, 0.16, 0.14], 1), xf(0, 0, 0));
  m.merge(box(2.7, 0.06, 0.08, [0.3, 0.28, 0.28], 7), xf(0, 0.14, 0));
  return m;
}
