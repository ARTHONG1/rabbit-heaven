import { winterFX } from './winter-fx.js';
// 천국 효과 배치: 폭포(섬 가장자리), 빛기둥, 꽃잎·빛 알갱이
import { device, buf, shader } from './gpu.js';
import { FX } from './shaders/fx.js';
import { HDR, DEPTH, SAMPLES } from './renderer.js';

// 섬 중심에서 각도 a로 나아가 가장자리(땅이 끝나는 곳)를 찾음
export function edgeAt(W, cx, cz, a) {
  let r = 2, x = cx, z = cz;
  for (; r < 120; r += 0.5) {
    x = cx + Math.cos(a) * r; z = cz + Math.sin(a) * r;
    if (W.land(x, z) < 0.95) break;
  }
  x = cx + Math.cos(a) * (r - 1.5); z = cz + Math.sin(a) * (r - 1.5);
  return [x, W.height(x, z), z];
}

// 세계별 효과 인스턴스: W.fx가 있으면 그것을, 없으면 천국 배치
function heavenFX(W, inst) {
  // 폭포: [섬 인덱스, 각도, 폭]
  const falls = [[2, Math.PI, 7], [2, Math.PI * 0.72, 4], [0, 0.15, 5], [3, 0.1, 6], [6, Math.PI * 0.55, 5], [4, Math.PI * 1.1, 4]];
  for (const [ii, a, wdt] of falls) {
    const [cx, cz] = W.ISLANDS[ii];
    const [x, y, z] = edgeAt(W, cx, cz, a);
    inst.push(x, y + 0.3, z, 0, a, wdt, y - W.CLOUD_Y + 6, 0);
  }
  // 빛기둥: 달궁, 광장 분수, 굴 입구
  inst.push(W.OBS.x, W.OBS.y, W.OBS.z, 1, 3.2, 160, 0, 0);
  inst.push(W.PLAZA.x, W.PLAZA.y, W.PLAZA.z, 1, 1.4, 38, 0, 0);
  inst.push(W.BURROW.x, W.BURROW.y, W.BURROW.z - 2, 1, 1.0, 14, 0, 0);
}
export function createFX(R, K, petals, S) {
  const W = K.W, inst = [];
  (W.fx || heavenFX)(W, inst, edgeAt);
  if (S.patch) winterFX(K, inst, S.lights, edgeAt);
  K.fxN = inst.length / 8;
  // 꽃잎: 같은 값의 인스턴스를 반복 (정점 셰이더가 인스턴스 번호로 흩뿌림)
  const pv = new Float32Array(petals * 8);
  for (let i = 0; i < petals; i++) pv.set([0, 0, 0, 2, 26, 14, 0, 0], i * 8);
  if (K.year) {
    K.yearCount = K.year.length / 8;
    inst.push(...K.year);
  }
  K.fxBuf = buf(new Float32Array(inst), GPUBufferUsage.VERTEX);
  K.petalBuf = buf(pv, GPUBufferUsage.VERTEX);

  K.pFX = fxPipe(R, S);
}

export function fxPipe(R, S) {
  const label = S.name + '-fx';
  if (R.pipes.has(label)) return R.pipes.get(label);
  const src = FX(S.common);
  const mod = shader(S.patch ? S.patch('fx', src) : src, label), p = { main: null };
  const blend = { color: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' },
    alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' } };
  p.ready = device.createRenderPipelineAsync({
    label, layout: device.createPipelineLayout({ bindGroupLayouts: [R.frameBGL] }),
    vertex: { module: mod, entryPoint: 'vs', buffers: [{ arrayStride: 32, stepMode: 'instance', attributes: [
      { shaderLocation: 0, offset: 0, format: 'float32x4' }, { shaderLocation: 1, offset: 16, format: 'float32x4' }] }] },
    fragment: { module: mod, entryPoint: 'fs', targets: [{ format: HDR, blend }] },
    primitive: { topology: 'triangle-strip' },
    depthStencil: { format: DEPTH, depthWriteEnabled: false, depthCompare: 'greater' },
    multisample: { count: SAMPLES },
  }).then((a) => { p.main = a; });
  p.ready.catch(() => {});
  R.pipes.set(label, p);
  return p;
}

export function drawFX(R, pass) {
  pass.setPipeline(R.pFX.main);
  pass.setVertexBuffer(0, R.fxBuf); pass.draw(4, R.fxN + (R.realm.yearOn ? R.realm.yearCount : 0));
  if (R.petalN) { pass.setVertexBuffer(0, R.petalBuf); pass.draw(4, R.petalN); }
}
