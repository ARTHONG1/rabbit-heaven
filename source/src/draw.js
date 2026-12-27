import { cherryLod } from './cherry.js';
// 프레임 그리기: 렌더 타깃, 컬링, 그림자 → 장면 → 물 → 블룸 → 톤매핑
import { device, ctx, buf, ubuf, uploadMesh, FRAME } from './gpu.js';
import { HDR, DEPTH, SAMPLES, SHADOW, NEAR } from './renderer.js';
import { drawBelow } from './overlook.js';
import { drawFX } from './fx-setup.js';
import { perspectiveRZ, ortho, lookAt, mul, invert } from './math.js';

const { GPUTextureUsage: T, GPUBufferUsage: U } = globalThis;
const BLOOM_LV = 5;

// 동적 메시(토끼 부위): main에서 arr을 채우고 count를 지정
export function addDynamic(R, mesh, maxInst) {
  if (R.gl) return R.addDynamic(mesh, maxInst);
  const g = uploadMesh(mesh);
  const d = { ...g, arr: new Float32Array(maxInst * 8), count: 0,
    ib2: device.createBuffer({ size: maxInst * 32, usage: U.VERTEX | U.COPY_DST }) };
  (R.dyn || (R.dyn = [])).push(d);
  return d;
}

export function resize(R, w, h) {
  for (const t of R.targets || []) t.destroy();
  const mk = (ww, hh, fmt, usage, samples = 1) => device.createTexture({ size: [ww, hh], format: fmt, usage, sampleCount: samples });
  const msCol = mk(w, h, HDR, T.RENDER_ATTACHMENT, SAMPLES);
  const msDep = mk(w, h, DEPTH, T.RENDER_ATTACHMENT | T.TEXTURE_BINDING, SAMPLES);
  const ao = mk(Math.max(1, w >> 1), Math.max(1, h >> 1), 'rg16float', T.RENDER_ATTACHMENT | T.TEXTURE_BINDING);
  const hdr = mk(w, h, HDR, T.RENDER_ATTACHMENT | T.TEXTURE_BINDING);
  const scene = mk(w, h, HDR, T.RENDER_ATTACHMENT | T.TEXTURE_BINDING);
  const blooms = [];
  let bw = w, bh = h;
  for (let i = 0; i < BLOOM_LV; i++) {
    bw = Math.max(1, bw >> 1); bh = Math.max(1, bh >> 1);
    blooms.push({ t: mk(bw, bh, HDR, T.RENDER_ATTACHMENT | T.TEXTURE_BINDING), w: bw, h: bh });
  }
  R.targets = [msCol, msDep, ao, hdr, scene, ...blooms.map((b) => b.t)];
  R.w = w; R.h = h;
  const hdrV = hdr.createView();
  R.sceneV = scene.createView();
  R.depthV = msDep.createView();
  R.waterBG = R.water && R.bindWater(R.hmap);
  // 후처리 패스 목록 (유니폼은 패스마다 따로)
  const post = (srcV, srcW, srcH, dstV, pipe, mode, bloomV = hdrV, aoV = R.noAO.createView()) => {
    const u = ubuf(16);
    const data = new Float32Array([1 / srcW, 1 / srcH, 1, mode]);
    device.queue.writeBuffer(u, 0, data);
    const bg = device.createBindGroup({ layout: R.postBGL, entries: [
      { binding: 0, resource: srcV }, { binding: 1, resource: R.linSmp }, { binding: 2, resource: bloomV }, { binding: 3, resource: { buffer: u } }, { binding: 4, resource: aoV }] });
    const desc = { colorAttachments: [{ view: dstV, loadOp: pipe === R.pUp ? 'load' : 'clear', storeOp: 'store', clearValue: [0, 0, 0, 1] }] };
    return { pipe, bg, desc, u, data };
  };
  const bv = blooms.map((b) => b.t.createView());
  R.postPasses = [];
  R.postPasses.push(post(hdrV, w, h, bv[0], R.pDown, 1));
  for (let i = 1; i < BLOOM_LV; i++) R.postPasses.push(post(bv[i - 1], blooms[i - 1].w, blooms[i - 1].h, bv[i], R.pDown, 0));
  for (let i = BLOOM_LV - 1; i > 0; i--) R.postPasses.push(post(bv[i], blooms[i].w, blooms[i].h, bv[i - 1], R.pUp, 0));
  const aoV = ao.createView();
  R.tone = post(hdrV, w, h, null, R.pTone, 0, bv[0]);
  R.tone.withAO = device.createBindGroup({ layout: R.postBGL, entries: [
    { binding: 0, resource: hdrV }, { binding: 1, resource: R.linSmp }, { binding: 2, resource: bv[0] }, { binding: 3, resource: { buffer: R.tone.u } }, { binding: 4, resource: aoV }] });
  R.aoBG = device.createBindGroup({ layout: R.aoBGL, entries: [{ binding: 0, resource: msDep.createView() }, { binding: 1, resource: { buffer: R.aoU } }] });
  R.aoDesc = { colorAttachments: [{ view: aoV, loadOp: 'clear', storeOp: 'store', clearValue: [1, 0, 0, 0] }] };
  const msV = msCol.createView(), dV = R.depthV;
  // 굴절이 필요한 프레임만 원본을 scene에 직접 resolve한다. 나머지는
  // MSAA 색상·깊이를 보관하지 않고 최종 HDR로 바로 resolve한다.
  R.mainDesc = {
    colorAttachments: [{ view: msV, resolveTarget: R.sceneV, loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 1] }],
    depthStencilAttachment: { view: dV, depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'store' },
  };
  R.directDesc = {
    colorAttachments: [{ ...R.mainDesc.colorAttachments[0], resolveTarget: hdrV, storeOp: 'discard' }],
    depthStencilAttachment: { ...R.mainDesc.depthStencilAttachment, depthStoreOp: 'discard' },
  };
  R.waterDesc = {
    colorAttachments: [{ view: msV, resolveTarget: hdrV, loadOp: 'load', storeOp: 'discard' }],
    depthStencilAttachment: { view: dV, depthReadOnly: true }, // 물이 같은 깊이를 읽어 두께와 반사를 구한다
  };
  if (!R.shadowDesc) R.shadowDesc = { colorAttachments: [], depthStencilAttachment: { view: R.shadowTex.createView(), depthClearValue: 1, depthLoadOp: 'clear', depthStoreOp: 'store' } };
}

// 사전 할당 행렬/평면
const proj = new Float32Array(16), view = new Float32Array(16);
export const vp = new Float32Array(16); // 이름표 투영에도 사용
const ivp = new Float32Array(16);
const lview = new Float32Array(16), lproj = new Float32Array(16), lvp = new Float32Array(16);
let FU, NU; // 프레임 상수와, 투영만 가까운 그림자용으로 바꾼 사본
const AU = new Float32Array(8), nvp = new Float32Array(16), planes = new Float32Array(20);
const SH_HALF = 132, SH_CX = -6, SH_CZ = -40; // 고정 태양: 섬 전체를 한 번 굽는 그림자
// 가까운 그림자: 해가 낮아 바닥에서는 세로 축이 약 3배 늘어난다. 그만큼 좁게 잡아 해상도를 맞춘다.
const NEAR_X = 18, NEAR_Y = 10, NEAR_DEPTH = 600;
let nearOn = false, nearCx = 0, nearCy = 0, nearCz = 0;
function fitNear(R, cam, player) {
  const W = R.realm.W;
  // 보통 이하의 설경은 고정 달빛 그림자와 토끼 발밑의 접촉 그림자를 사용한다.
  nearOn = R.quality > (R.realm.tracks ? .95 : .7) && !W.INDOORS;
  if (!nearOn) return;
  let fx = cam.tx - cam.x, fz = cam.tz - cam.z; const l = Math.hypot(fx, fz) || 1; fx /= l; fz /= l;
  let x = cam.x + fx * 12, y = player[1], z = cam.z + fz * 12;
  if (Math.hypot(player[0] - cam.x, player[2] - cam.z) > 16) {
    const { half, res, n } = W.HF, gx = Math.round((x + half) / res), gz = Math.round((z + half) / res);
    y = gx >= 0 && gz >= 0 && gx < n && gz < n ? W.HGRID[gz * n + gx] : y;
  }
  if (Math.abs(cam.y - y) > 45) { nearOn = false; return; } // 높은 전망에서는 전체 그림자로 충분하다
  // 텍셀 단위로 맞춰 카메라가 움직여도 그림자 가장자리가 떨리지 않게 한다.
  const sx = 2 * NEAR_X / NEAR, sy = 2 * NEAR_Y / NEAR;
  nearCx = Math.round((lview[0] * x + lview[4] * y + lview[8] * z + lview[12]) / sx) * sx;
  nearCy = Math.round((lview[1] * x + lview[5] * y + lview[9] * z + lview[13]) / sy) * sy;
  nearCz = z;
}
function castsNear(x, y, z, r) {
  return Math.abs(lview[0] * x + lview[4] * y + lview[8] * z + lview[12] - nearCx) < NEAR_X + r
    && Math.abs(lview[1] * x + lview[5] * y + lview[9] * z + lview[13] - nearCy) < NEAR_Y + r;
}

function extractPlanes(m) {
  // 왼/오/아래/위/가까운 평면 (역 Z 무한 원근이므로 먼 평면 없음)
  const rows = [[3, 0, 1], [3, 0, -1], [3, 1, 1], [3, 1, -1], [3, 2, -1]];
  for (let p = 0; p < 5; p++) {
    const [a, b, s] = rows[p];
    let x = m[a] + s * m[b], y = m[4 + a] + s * m[4 + b], z = m[8 + a] + s * m[8 + b], w = m[12 + a] + s * m[12 + b];
    if (p === 4) { x = m[3] - m[2]; y = m[7] - m[6]; z = m[11] - m[10]; w = m[15] - m[14]; }
    const l = Math.hypot(x, y, z);
    planes[p * 4] = x / l; planes[p * 4 + 1] = y / l; planes[p * 4 + 2] = z / l; planes[p * 4 + 3] = w / l;
  }
}
// 원래 격자의 연속된 행만 그린다. firstInstance를 유지해 풀과 꽃의
// 위치, 난수, 합성 순서는 그대로다. 지형 전체 높이와 바람·발걸음으로
// 휘는 폭(3m), 셀 정렬과 무작위 흔들림(2칸)까지 포함해 넉넉히 잡는다.
function drawGrass(pass, layer, px, pz) {
  const { side, spacing, minY, maxY } = layer;
  const pad = 3 + 2 * spacing, half = side * spacing * 0.5;
  let first = 0, end = side;
  for (let i = 0; i < planes.length; i += 4) {
    const x = planes[i], y = planes[i + 1], z = planes[i + 2];
    // 각 행에서 이 평면을 향해 가장 멀리 뻗을 수 있는 점의 부호 거리.
    const d = x * px + Math.abs(x) * (half + pad) + y * (y > 0 ? maxY + 2 : minY - 1)
      + z * (pz - half) + Math.abs(z) * pad + planes[i + 3];
    if (z > 1e-6) first = Math.max(first, Math.floor(-d / (z * spacing)));
    if (z < -1e-6) end = Math.min(end, Math.floor(-d / (z * spacing)) + 2);
  }
  if (end <= first) return;
  pass.setBindGroup(1, layer.bg);
  pass.draw(10, (end - first) * side, 0, first * side);
}
function pondInView({ POND: pond, WATER_Y }) {
  for (let i = 0; i < planes.length; i += 4) {
    const x = planes[i], z = planes[i + 2];
    const distance = x * pond.x + planes[i + 1] * WATER_Y + z * pond.z + planes[i + 3];
    const extent = 1.4 * (Math.abs(x) * pond.rx + Math.abs(z) * pond.rz);
    if (distance + extent < -0.1) return false;
  }
  return true;
}
function inFrustum(x, y, z, r) {
  for (let p = 0; p < 4; p++) {
    if (planes[p * 4] * x + planes[p * 4 + 1] * y + planes[p * 4 + 2] * z + planes[p * 4 + 3] < -r) return false;
  }
  return true;
}

// 해 쪽으로 이어진 기둥 안의 물체와 토끼만 다시 그린다.
function drawNear(R, enc, ts) {
  const D = R.nearDesc ||= { colorAttachments: [], depthStencilAttachment: { view: R.nearTex.createView(), depthClearValue: 1, depthLoadOp: 'clear', depthStoreOp: 'store' } };
  D.timestampWrites = ts ? { querySet: R.tsBegin.querySet, beginningOfPassWriteIndex: 0 } : undefined;
  const pass = enc.beginRenderPass(D);
  pass.setBindGroup(0, R.nearBG);
  const { half, res, n } = R.realm.W.HF, rows = R.terrain.rows;
  const a = Math.max(0, Math.min(n - 1, Math.floor((nearCz - 130 + half) / res))), b = Math.max(a, Math.min(n - 1, Math.ceil((nearCz + 45 + half) / res)));
  if (rows[b] > rows[a]) {
    pass.setPipeline(R.pTerrain.sh);
    pass.setVertexBuffer(0, R.terrain.vb); pass.setIndexBuffer(R.terrain.ib, 'uint32');
    pass.drawIndexed(rows[b] - rows[a], 1, rows[a]);
  }
  // 털 한 올의 그림자는 맵의 한 픽셀보다 작다. 자세 버퍼는 그대로 쓰고
  // 이미 업로드한 원경 메시만 빌린다. 램프·장식 같은 다른 인스턴스는 그대로 둔다.
  function proxy(pair) {
    if (!pair || pair[0].body.caster) return;
    for(const key of ['body','head','ear','front','back']) pair[0][key].caster=pair[1][key];
  }
  proxy(R.rabbits); proxy(R.lambs);
  const parts = (list, inst, count) => {
    for (const p of list) {
      if (!p[count] || p.lod !== undefined || p === R.snowMarks) continue;
      const g=p.caster || p;
      pass.setVertexBuffer(0, g.vb); pass.setVertexBuffer(1, p[inst]); pass.setIndexBuffer(g.ib, 'uint32');
      pass.drawIndexed(g.n, p[count]);
    }
  };
  pass.setPipeline(R.pObject.sh);
  parts(R.protos, 'near', 'nNear');
  parts(R.dyn, 'ib2', 'count');
  if (R.realm.grove) {
    drawGrove(R, pass, 'sh', 'near', 'nNear');
  }
  pass.end();
}

// 껍질을 모두 그린 뒤 잎과 꽃을 그린다. 가까운 등급부터 그려 먼 것을 가린다.
function drawGrove(R, pass, kind, inst, count) {
  const { grove } = R.realm;
  pass.setBindGroup(1, grove.bg);
  for (const leaf of [false, true]) {
    pass.setPipeline((leaf ? grove : grove.wood)[kind]);
    for (let lod = 0; lod < 3; lod++) for (const p of R.protos) {
      const n = leaf ? p.n - p.nWood : p.nWood;
      if (p.lod !== lod || !p[count] || n <= 0) continue;
      pass.setVertexBuffer(0, p.vb); pass.setVertexBuffer(1, p[inst]); pass.setIndexBuffer(p.ib, 'uint32');
      pass.drawIndexed(n, p[count], leaf ? p.nWood : 0);
    }
  }
}

// cam: {x,y,z, tx,ty,tz, fov}, sun: [x,y,z,intensity], player: [x,y,z,speed]
export function drawFrame(R, cam, sun, player, time, exposure) {
  const w = R.w, h = R.h;
  // 기기를 돌려 달 위치가 바뀌면 고정 그림자도 한 번 갱신한다.
  if (R.shadowSun !== sun) { R.shadowSun = sun; R.shadowDirty = true; }
  perspectiveRZ(proj, cam.fov, w / h, 0.08);
  lookAt(view, cam.x, cam.y, cam.z, cam.tx, cam.ty, cam.tz);
  mul(vp, proj, view); invert(ivp, vp);
  // 그림자: 고정 방향 광원 뷰, 플레이어 중심을 텍셀 단위로 스냅
  lookAt(lview, sun[0] * 400, sun[1] * 400, sun[2] * 400, 0, 0, 0);
  const px = player[0], py = player[1], pz = player[2];
  const cx = lview[0] * SH_CX + lview[8] * SH_CZ + lview[12];
  const cy = lview[1] * SH_CX + lview[9] * SH_CZ + lview[13];
  const cz = lview[2] * SH_CX + lview[10] * SH_CZ + lview[14];
  ortho(lproj, cx - SH_HALF, cx + SH_HALF, cy - SH_HALF, cy + SH_HALF, -cz - 300, -cz + 300);
  mul(lvp, lproj, lview);
  fitNear(R, cam, player);
  if (nearOn) {
    ortho(lproj, nearCx - NEAR_X, nearCx + NEAR_X, nearCy - NEAR_Y, nearCy + NEAR_Y, -cz - NEAR_DEPTH / 2, -cz + NEAR_DEPTH / 2);
    mul(nvp, lproj, lview);
  }
  if (!FU) { FU = new Float32Array(FRAME); NU = new Float32Array(FRAME); }

  FU.set(vp, 0); FU.set(ivp, 16); FU.set(lvp, 32);
  FU[48] = cam.x; FU[49] = cam.y; FU[50] = cam.z; FU[51] = time;
  FU[52] = sun[0]; FU[53] = sun[1]; FU[54] = sun[2]; FU[55] = sun[3];
  FU[56] = w; FU[57] = h; FU[58] = 1 / w; FU[59] = 1 / h;
  FU[60] = px; FU[61] = py; FU[62] = pz; FU[63] = player[3];
  FU[64] = R.winterLight ?? exposure; FU[65] = 1 / SHADOW; FU[66] = R.quality; FU[67] = 0;
  FU.set(nvp, 68);
  FU[84] = 0.5 / NEAR_X; FU[85] = 0.5 / NEAR_Y; FU[86] = R.quality > 0.95 ? 1 : 0; FU[87] = nearOn ? 1 : 0;
  device.queue.writeBuffer(R.frameU, 0, FU);
  if (nearOn) { NU.set(FU); NU.set(nvp, 32); device.queue.writeBuffer(R.nearU, 0, NU); }

  // 컬링
  extractPlanes(vp);
  let tris = 0;
  for (let pi = 0; pi < R.protos.length; pi++) { const p = R.protos[pi];
    const s = p.src; let nm = 0, ns = 0, nn = 0;
    for (let k = 0; k < s.length; k += 8) {
      const x = s[k], y = s[k + 1], z = s[k + 2], sc = Math.max(s[k + 4], s[k + 5], s[k + 6]), r = p.rad * sc;
      const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z, d2 = dx * dx + dy * dy + dz * dz;
      const far = 45 + r * 70 * R.quality;
      let visible = true;
      if (p.lod !== undefined) {
        const fir = p.name === 'bigFir';
        const lod = cherryLod(fir ? d2 * .15 : d2, R.quality);
        // 보통 이하에서는 겹치는 바늘잎 대신 같은 가지를 묶은 중거리 메시를 쓴다.
        visible = p.lod === (fir && R.quality < 1 ? Math.max(1, lod) : lod);
      }
      if (visible && d2 < far * far && inFrustum(x, y, z, r)) { for (let j = 0; j < 8; j++) p.mainArr[nm * 8 + j] = s[k + j]; nm++; }
      if (nearOn && p.near && castsNear(x, y, z, r)) { for (let j = 0; j < 8; j++) p.nearArr[nn * 8 + j] = s[k + j]; nn++; }
      if (R.shadowDirty && p.shadow) { for (let j = 0; j < 8; j++) p.shArr[ns * 8 + j] = s[k + j]; ns++; }
    }
    p.nMain = nm; tris += nm * p.n / 3;
    if (nm) device.queue.writeBuffer(p.main, 0, p.mainArr, 0, nm * 8);
    if (ns) device.queue.writeBuffer(p.sh, 0, p.shArr, 0, ns * 8);
    if (R.shadowDirty) p.nSh = ns;
    p.nNear = nn; if (nn) device.queue.writeBuffer(p.near, 0, p.nearArr, 0, nn * 8);
  }
  for (let di = 0; di < R.dyn.length; di++) { const d = R.dyn[di]; if (d.count) device.queue.writeBuffer(d.ib2, 0, d.arr, 0, d.count * 8); }
  R.stats.tris = tris;

  const enc = device.createCommandEncoder();
  const ts = R.query && R.timing;
  // ── 그림자 ──
  let pass;
  if (R.shadowDirty) {
  R.shadowDirty = false;
  pass = enc.beginRenderPass(R.shadowDesc);
  pass.setBindGroup(0, R.frameBGsh);
  pass.setPipeline(R.pTerrain.sh);
  pass.setVertexBuffer(0, R.terrain.vb); pass.setIndexBuffer(R.terrain.ib, 'uint32');
  if (R.terrain.n) pass.drawIndexed(R.terrain.n);
  pass.setPipeline(R.pObject.sh);
  for (let pi = 0; pi < R.protos.length; pi++) { const p = R.protos[pi]; if (!p.nSh) continue;
    if (p.lod !== undefined) continue;
    pass.setVertexBuffer(0, p.vb); pass.setVertexBuffer(1, p.sh); pass.setIndexBuffer(p.ib, 'uint32');
    pass.drawIndexed(p.n, p.nSh);
  }
  if (R.realm.grove) {
    drawGrove(R, pass, 'sh', 'sh', 'nSh');
  }
  pass.end();
  }
  if (nearOn) drawNear(R, enc, ts);

  // ── 장면 ──
  // 물 셰이더의 정점은 평면 그대로다. 파문은 픽셀 색만 바꾸므로
  // 사각형 전체가 한 시야 평면 바깥일 때만 굴절 패스를 생략한다.
  const waterVisible = R.water && cam.y > R.realm.W.WATER_Y && pondInView(R.realm.W); // 수면보다 낮은 시점에서는 물 윗면을 그리지 않는다
  const sceneDesc = waterVisible ? R.mainDesc : R.directDesc;
  const useAO = R.quality > 0.95 && !R.noContact;
  R.directDesc.depthStencilAttachment.depthStoreOp = useAO ? 'store' : 'discard';
  sceneDesc.timestampWrites = ts && !nearOn ? R.tsBegin : undefined;
  pass = enc.beginRenderPass(sceneDesc);
  pass.setBindGroup(0, R.frameBG);
  pass.setPipeline(R.pTerrain.main);
  pass.setVertexBuffer(0, R.terrain.vb); pass.setIndexBuffer(R.terrain.ib, 'uint32');
  if (R.terrain.n) pass.drawIndexed(R.terrain.n);
  pass.setPipeline(R.pObject.main);
  for (let pi = 0; pi < R.protos.length; pi++) { const p = R.protos[pi]; if (!p.nMain) continue;
    if (p.lod !== undefined) continue;
    pass.setVertexBuffer(0, p.vb); pass.setVertexBuffer(1, p.main); pass.setIndexBuffer(p.ib, 'uint32');
    pass.drawIndexed(p.n, p.nMain);
  }
  if (R.realm.grove) {
    drawGrove(R, pass, 'main', 'main', 'nMain');
  }
  pass.setPipeline(R.pObject.main);
  for (let di = 0; di < R.dyn.length; di++) { const d = R.dyn[di]; if (!d.count) continue;
    pass.setVertexBuffer(0, d.vb); pass.setVertexBuffer(1, d.ib2); pass.setIndexBuffer(d.ib, 'uint32');
    pass.drawIndexed(d.n, d.count);
  }
  if (R.grass.length) pass.setPipeline(R.pGrass.main);
  for (let gi = 0; gi < Math.min(R.grassLayers || 9, R.grass.length); gi++) drawGrass(pass, R.grass[gi], px, pz);
  drawBelow(R, pass, cam, proj, FU, inFrustum);
  pass.setPipeline(R.pSky.main); pass.draw(3);

  // 물이 없는 곳도 빗줄기와 불씨를 같은 순서, 같은 깊이 검사로 합성한다.
  if (waterVisible) {
    pass.end();
    pass = enc.beginRenderPass(R.waterDesc);
    pass.setBindGroup(0, R.frameBG);
    pass.setPipeline(R.pWater.main); pass.setBindGroup(1, R.waterBG);
    pass.setVertexBuffer(0, R.water); pass.draw(6);
  }
  if (R.pFX) drawFX(R, pass);
  pass.end();

  // ── 접촉 음영 ──
  if (useAO) {
    AU[0] = 1 / proj[0]; AU[1] = 1 / proj[5]; AU[2] = proj[14]; AU[3] = R.realm.W.INDOORS ? 0.45 : 0.7; AU[4] = w; AU[5] = h;
    device.queue.writeBuffer(R.aoU, 0, AU);
    pass = enc.beginRenderPass(R.aoDesc);
    pass.setPipeline(R.pAO); pass.setBindGroup(0, R.aoBG); pass.draw(3); pass.end();
  }
  // ── 블룸 ──
  for (let k = 0; k < R.postPasses.length; k++) { const pp = R.postPasses[k];
    // 끝 타임스탬프는 마지막 블룸 패스에 (캔버스 대기 시간 제외)
    pp.desc.timestampWrites = ts && k === R.postPasses.length - 1 ? R.tsEnd : undefined;
    pass = enc.beginRenderPass(pp.desc);
    pass.setPipeline(pp.pipe); pass.setBindGroup(0, pp.bg); pass.draw(3); pass.end();
  }
  // ── 톤매핑 → 캔버스 ──
  const pm = (R.realmId || 0) + (R.quality < 0.6 ? 4 : 0);
  if (R.tone.data[2] !== exposure || R.tone.data[3] !== pm) { R.tone.data[2] = exposure; R.tone.data[3] = pm; device.queue.writeBuffer(R.tone.u, 0, R.tone.data); }
  R.tone.desc.colorAttachments[0].view = ctx.getCurrentTexture().createView();
  pass = enc.beginRenderPass(R.tone.desc);
  pass.setPipeline(R.tone.pipe); pass.setBindGroup(0, useAO ? R.tone.withAO : R.tone.bg); pass.draw(3); pass.end();
  if (ts) R.resolveTiming(enc);
  device.queue.submit([enc.finish()]);
  if (ts) R.readTiming();
}
