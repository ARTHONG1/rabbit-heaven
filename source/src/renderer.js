import { stonePixels } from './stone-tile.js';
import { WINTER } from './season.js';
import { winterPost } from './shaders/winter.js';
// 렌더러: 자원 생성과 파이프라인
import { device, format, buf, ubuf, shader, MESH_LAYOUT, INST_LAYOUT, uploadMesh, FRAME } from './gpu.js';
import { lanternField } from './lantern-field.js';
import { TERRAIN } from './shaders/terrain.js';
import { blossomAtlas } from './blossom-atlas.js';
import { flora, contactField } from './cherry.js';
import { OBJECT, CHERRY } from './shaders/object.js';
import { SKY, GRASS } from './shaders/sky-grass.js';
import { WATER, POST } from './shaders/water-post.js';
import { AO } from './shaders/ao.js';
import { cloudNoise, rippleField, mips } from './sky-noise.js';

export const HDR = 'rgba16float', DEPTH = 'depth32float', SAMPLES = 4, SHADOW = matchMedia('(pointer:coarse)').matches ? 2048 : 4096, NEAR = SHADOW / 2;
const { GPUBufferUsage: U, GPUTextureUsage: T } = globalThis;

// 두 세계가 함께 쓰는 자원 (그림자 텍스처, 프레임 유니폼, 레이아웃, 후처리)
export function createRenderer(quality) {
  const R = { quality, quality0: quality, shadowDirty: true, realms: {} };
  R.frameU = ubuf(FRAME * 4); R.nearU = ubuf(FRAME * 4);
  R.shadowTex = device.createTexture({ size: [SHADOW, SHADOW], format: DEPTH, usage: T.RENDER_ATTACHMENT | T.TEXTURE_BINDING });
  // 플레이어 둘레만 촘촘히, 매 프레임 다시 그리는 그림자 (움직이는 토끼와 흔들리는 가지 포함)
  R.nearTex = device.createTexture({ size: [NEAR, NEAR], format: DEPTH, usage: T.RENDER_ATTACHMENT | T.TEXTURE_BINDING });
  R.cmpSmp = device.createSampler({ compare: 'less', magFilter: 'linear', minFilter: 'linear' });
  R.linSmp = device.createSampler({ magFilter: 'linear', minFilter: 'linear', addressModeU: 'clamp-to-edge', addressModeV: 'clamp-to-edge' });

  // 구름과 물결 무늬: 시작할 때 한 번 굽고 모든 세계가 함께 쓴다. 휴대폰은 구름을 절반 크기로 굽는다.
  const noise = (map, bytes = false) => {
    const levels = mips(map, bytes), t = device.createTexture({ size: [map.n, map.n], mipLevelCount: levels.length, format: bytes ? 'rgba8unorm' : 'rgba16float', usage: T.TEXTURE_BINDING | T.COPY_DST });
    levels.forEach(({ size, data }, mipLevel) => device.queue.writeTexture({ texture: t, mipLevel }, data, { bytesPerRow: size * 4 * data.BYTES_PER_ELEMENT }, [size, size]));
    return t.createView();
  };
  const cloudV = noise(cloudNoise(SHADOW > 2048 ? 512 : 256)), rippleV = noise(rippleField());
  // 선형 RGB + 거칠기. 노멀과 미세 그림자를 함께 평균 내어 원경의 반짝임 방지.
  const stoneV = noise({ n: 64, px: stonePixels() }, true);
  const tileSmp = device.createSampler({ magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear', addressModeU: 'repeat', addressModeV: 'repeat', maxAnisotropy: 4 });

  // ── 파이프라인 ──
  const frameBGL = device.createBindGroupLayout({ entries: [
    { binding: 0, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: {} },
    { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'depth' } },
    { binding: 2, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'comparison' } },
    { binding: 3, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'depth' } },
    { binding: 4, visibility: GPUShaderStage.FRAGMENT, texture: {} },
    { binding: 5, visibility: GPUShaderStage.FRAGMENT, texture: {} },
    { binding: 6, visibility: GPUShaderStage.FRAGMENT, sampler: {} },
    { binding: 7, visibility: GPUShaderStage.FRAGMENT, texture: {} },
  ] });
  // 그림자 패스용: 그림자 텍스처를 묶을 수 없으므로 더미 깊이 텍스처
  const dummy = device.createTexture({ size: [1, 1], format: DEPTH, usage: T.TEXTURE_BINDING });
  R.bindFrame = (buffer, map = R.shadowTex, near = R.nearTex) => device.createBindGroup({ layout: frameBGL, entries: [
    { binding: 0, resource: { buffer } }, { binding: 1, resource: map.createView() }, { binding: 2, resource: R.cmpSmp }, { binding: 3, resource: near.createView() },
    { binding: 4, resource: cloudV }, { binding: 5, resource: rippleV }, { binding: 6, resource: tileSmp }, { binding: 7, resource: stoneV }] });
  R.frameBG = R.bindFrame(R.frameU);
  R.frameBGsh = R.bindFrame(R.frameU, dummy, dummy);
  R.nearBG = R.bindFrame(R.nearU, dummy, dummy);

  const texBGL = (entries) => device.createBindGroupLayout({ entries });
  const ft = (b) => ({ binding: b, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, texture: { sampleType: 'unfilterable-float' } });
  const grassBGL = texBGL([ft(0), ft(1), { binding: 2, visibility: GPUShaderStage.VERTEX, buffer: {} }]);
  const waterBGL = texBGL([{ binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: {} }, ft(1), { binding: 2, visibility: GPUShaderStage.FRAGMENT, sampler: {} },
    { binding: 3, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'depth', multisampled: true } }]);
  // 물 패스 자원: 장면 색과 깊이. 화면 크기나 세계가 바뀌면 다시 묶는다.
  R.bindWater = (hmap) => device.createBindGroup({ layout: waterBGL, entries: [
    { binding: 0, resource: R.sceneV }, { binding: 1, resource: hmap.createView() }, { binding: 2, resource: R.linSmp }, { binding: 3, resource: R.depthV }] });

  const lay = (...g) => device.createPipelineLayout({ bindGroupLayouts: g });
  const L0 = lay(frameBGL), LG = lay(frameBGL, grassBGL), LW = lay(frameBGL, waterBGL);
  const ms = { count: SAMPLES };
  const dsMain = { format: DEPTH, depthWriteEnabled: true, depthCompare: 'greater' };
  const dsSh = { format: DEPTH, depthWriteEnabled: true, depthCompare: 'less' };
  const tgt = [{ format: HDR }];
  const mk = (code, label, layout, buffers, opts = {}) => {
    // 셰이더 컴파일은 비동기로 돌려 화면이 멈추지 않게 한다. 같은 이름은 한 번만 만든다.
    if (R.pipes.has(label)) return R.pipes.get(label);
    const mod = shader(code, label), p = { main: null, sh: null };
    const main = device.createRenderPipelineAsync({
      label, layout, vertex: { module: mod, entryPoint: 'vs', buffers },
      fragment: { module: mod, entryPoint: opts.fs || 'fs', targets: opts.targets || tgt },
      primitive: { topology: opts.topo || 'triangle-list', cullMode: opts.cull || 'none', stripIndexFormat: undefined },
      depthStencil: opts.ds || dsMain, multisample: ms,
    });
    const sh = opts.noShadow ? null : device.createRenderPipelineAsync({
      fragment: opts.cutout ? { module: mod, entryPoint: 'fsShadow', targets: [] } : undefined,
      label: label + '-sh', layout, vertex: { module: mod, entryPoint: 'vsShadow', buffers },
      primitive: { topology: opts.topo || 'triangle-list', cullMode: 'none' },
      depthStencil: { ...dsSh, depthBias: 2, depthBiasSlopeScale: 2.0 },
    });
    p.ready = Promise.all([main, sh]).then(([a, b]) => { p.main = a; p.sh = b; });
    p.ready.catch(() => {}); // 실패는 기다리는 쪽(realmReady)에서 알린다
    R.pipes.set(label, p);
    return p;
  };
  R.pipes = new Map(); R.mk = mk; R.lay = { L0, LG, LW, grassBGL };
  R.frameBGL = frameBGL;

  // 후처리
  const postBGL = texBGL([{ binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: {} }, { binding: 1, visibility: GPUShaderStage.FRAGMENT, sampler: {} },
    { binding: 2, visibility: GPUShaderStage.FRAGMENT, texture: {} }, { binding: 3, visibility: GPUShaderStage.FRAGMENT, buffer: {} },
    { binding: 4, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'unfilterable-float' } }]);
  // 접촉 음영: 다중 샘플 깊이를 절반 해상도로 읽는다
  R.aoBGL = texBGL([{ binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'depth', multisampled: true } },
    { binding: 1, visibility: GPUShaderStage.FRAGMENT, buffer: {} }]);
  R.aoU = ubuf(32);
  R.noAO = device.createTexture({ size: [1, 1], format: 'rg16float', usage: T.TEXTURE_BINDING | T.COPY_DST });
  device.queue.writeTexture({ texture: R.noAO }, new Uint16Array([0x3c00, 0]), { bytesPerRow: 4 }, [1, 1]);
  const am = shader(AO, 'ao');
  const aoPipe = device.createRenderPipelineAsync({ label: 'ao', layout: lay(R.aoBGL), vertex: { module: am, entryPoint: 'vs' },
    fragment: { module: am, entryPoint: 'fs', targets: [{ format: 'rg16float' }] }, primitive: { topology: 'triangle-list' } });
  const pm = shader(WINTER ? winterPost(POST) : POST, 'post');
  const pp = (entry, fmt, blend) => device.createRenderPipelineAsync({ layout: lay(postBGL), vertex: { module: pm, entryPoint: 'vs' },
    fragment: { module: pm, entryPoint: entry, targets: [{ format: fmt, blend }] }, primitive: { topology: 'triangle-list' } });
  const add = { color: { srcFactor: 'one', dstFactor: 'one', operation: 'add' }, alpha: { srcFactor: 'one', dstFactor: 'one', operation: 'add' } };
  R.ready = Promise.all([pp('down', HDR), pp('up', HDR, add), pp('tonemap', format), aoPipe]).then(([d, u, t, a]) => { R.pDown = d; R.pUp = u; R.pTone = t; R.pAO = a; });
  R.ready.catch(() => {});
  R.postBGL = postBGL;
  return R;
}

// 색인을 껍질, 잎 순서로 모으고 껍질 색인 수를 돌려준다.
function woodFirst(mesh) {
  const wood = [], leaf = [], { v, i } = mesh;
  for (let t = 0; t < i.length; t += 3) (v[i[t] * 10 + 9] === 28 ? leaf : wood).push(i[t], i[t + 1], i[t + 2]);
  mesh.i = wood.concat(leaf);
  return wood.length;
}

// Generated once per heaven realm. Downsample with premultiplied alpha before reading back
// straight RGBA, so transparent borders don't darken the pink petals at a distance.
function createGrove(R, S) {
  const code = patched(S, 'cherry', CHERRY(S.common));
  let image = blossomAtlas(), covered = 0;
  const coverage = (data, gain) => { let n=0; for (let k=3;k<data.length;k+=4) n+=data[k]*gain>102; return n/(data.length/4); };
  const mipLevelCount = 1 + Math.log2(image.width);
  const texture = device.createTexture({ size:[image.width,image.height], mipLevelCount,
    format:'rgba8unorm', usage:T.TEXTURE_BINDING | T.COPY_DST });
  for (let mipLevel=0; mipLevel<mipLevelCount; mipLevel++) {
    const w=image.width;
    const data=image.getContext('2d').getImageData(0,0,w,w).data;
    // 멀어질수록 가는 가지와 꽃이 사라지지 않도록, 줄일 때마다 덮인 넓이를 처음 값에 맞춘다.
    if (!mipLevel) covered=coverage(data,1);
    else if (w>=32) {
      let lo=1, hi=4;
      for (let k=0;k<9;k++) { const mid=(lo+hi)/2; if (coverage(data,mid)<covered) lo=mid; else hi=mid; }
      if (coverage(data,1)<covered) for (let k=3;k<data.length;k+=4) data[k]=Math.min(255,data[k]*hi);
    }
    device.queue.writeTexture({texture,mipLevel},data,{bytesPerRow:w*4},[w,w]);
    if(w===1) break;
    const half=document.createElement('canvas');
    half.width=half.height=w/2;
    half.getContext('2d').drawImage(image,0,0,w/2,w/2);
    image=half;
  }
  const layout=device.createBindGroupLayout({entries:[
    {binding:0,visibility:GPUShaderStage.FRAGMENT,texture:{}},
    {binding:1,visibility:GPUShaderStage.FRAGMENT,sampler:{}},
  ]});
  const sampler=device.createSampler({magFilter:'linear',minFilter:'linear',mipmapFilter:'linear',maxAnisotropy:4});
  const bg=device.createBindGroup({layout,entries:[{binding:0,resource:texture.createView()},{binding:1,resource:sampler}]});
  const pipelineLayout=device.createPipelineLayout({bindGroupLayouts:[R.frameBGL,layout]});
  // 파이프라인은 나중에 채워지므로 복사하지 않고 같은 객체에 묶음만 붙인다.
  const p=R.mk(code,'cherry',pipelineLayout,[MESH_LAYOUT,INST_LAYOUT],{cutout:true});
  p.wood=R.mk(code,'cherry-wood',pipelineLayout,[MESH_LAYOUT,INST_LAYOUT],{fs:'fsWood'});
  p.bg=bg;
  return p;
}

// 세계 하나의 파이프라인. 이름으로 한 번만 만들므로 미리 불러 두면 첫 진입 때 기다리지 않는다.
const patched = (S, kind, code) => S.patch ? S.patch(kind, code) : code;
export function realmPipes(R, W, S) {
  const p = {};
  const terrLayout = { arrayStride: 40, attributes: [
    { shaderLocation: 0, offset: 0, format: 'float32x3' }, { shaderLocation: 1, offset: 12, format: 'float32x3' }, { shaderLocation: 2, offset: 24, format: 'float32x4' }] };
  p.pTerrain = R.mk(patched(S, 'terrain', TERRAIN(S.common, S.alb)), S.name + '-terrain', R.lay.L0, [terrLayout], { cull: 'back' });
  p.pObject = R.mk(patched(S, 'object', OBJECT(S.common)), S.name + '-object', R.lay.L0, [MESH_LAYOUT, INST_LAYOUT]);
  const skyBlend = { color: {srcFactor:'src-alpha',dstFactor:'one-minus-src-alpha'}, alpha: {srcFactor:'one',dstFactor:'one-minus-src-alpha'} };
  p.pSky = R.mk(SKY(S.common, S.name), S.name + '-sky', R.lay.L0, [], { targets:[{format:HDR,blend:skyBlend}], ds: { format: DEPTH, depthWriteEnabled: false, depthCompare: 'greater-equal' }, noShadow: true });
  if (S.name !== 'heaven') return p;
  // 토끼가 그려진 샘플에서만 풀잎을 옅게 합성한다. 여러 잎이 겹쳐도 마스크를 유지한다.
  const grassBlend = { color: { srcFactor: 'dst-alpha', dstFactor: 'one-minus-dst-alpha' },
    alpha: { srcFactor: 'zero', dstFactor: 'one' } };
  p.pGrass = R.mk(patched(S, 'grass', GRASS(S.common)), S.name + '-grass', R.lay.LG, [],
    { topo: 'triangle-strip', noShadow: true, targets: [{ format: HDR, blend: grassBlend }] });
  p.pWater = R.mk(patched(S, 'water', WATER(S.common, W)), S.name + '-water', R.lay.LW, [{ arrayStride: 12, attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }] }],
    { ds: { format: DEPTH, depthWriteEnabled: false, depthCompare: 'greater' }, noShadow: true });
  return p;
}

// 세계 하나의 자원: 지형·높이/풀 텍스처·물·인스턴스·파이프라인. S = { name, common, alb }
export function createRealm(R, W, protos, S) {
  if (R.gl) return R.createRealm(W, protos, S);
  const K = { name: S.name, W, protos: [] };
  // ── 지형 메시 (높이 격자와 동일) ──
  const { n, half, res } = W.HF;
  const heaven = S.name === 'heaven';
  // 천국도는 풀 텍스처가 격자 전체를 읽는다. 나머지는 실제 삼각형에
  // 연결된 정점만 채운다. 법선의 이웃 높이는 항상 전체 원본 격자에서 읽는다.
  const used = heaven ? null : new Uint8Array(n * n);
  const ti = new Uint32Array((n - 1) * (n - 1) * 6);
  let p = 0;
  const HG = W.HGRID, cut = W.CLOUD_Y - 3, rows = new Uint32Array(n);
  for (let gz = 0; gz < n - 1; gz++) for (let gx = 0; gx < n - 1; gx++) {
    if (!gx) rows[gz] = p; // 가까운 그림자는 필요한 행만 그린다
    const a = gz * n + gx, b = a + 1, c = a + n, d = c + 1;
    if (Math.max(HG[a], HG[b], HG[c], HG[d]) < cut) continue; // 구름 아래 칸 생략
    if (used) used[a] = used[b] = used[c] = used[d] = 1;
    ti[p++] = a; ti[p++] = c; ti[p++] = b; ti[p++] = b; ti[p++] = c; ti[p++] = d;
  }
  rows[n - 1] = p;
  const tv = new Float32Array(n * n * 10);
  for (let gz = 0; gz < n; gz++) for (let gx = 0; gx < n; gx++) {
    if (used && !used[gz * n + gx]) continue;
    const x = gx * res - half, z = gz * res - half, k = (gz * n + gx) * 10;
    const h = W.HGRID[gz * n + gx];
    const hl = W.HGRID[gz * n + Math.max(gx - 1, 0)], hr = W.HGRID[gz * n + Math.min(gx + 1, n - 1)];
    const hd = W.HGRID[Math.max(gz - 1, 0) * n + gx], hu = W.HGRID[Math.min(gz + 1, n - 1) * n + gx];
    let nx = hl - hr, ny = 2 * res, nz = hd - hu; const l = Math.hypot(nx, ny, nz);
    const m = Math.abs(x) < 165 && Math.abs(z) < 165 ? W.surfaceMask(x, z) : [0, 0, 0, 0];
    tv.set([x, h, z, nx / l, ny / l, nz / l, m[0], m[1], m[2], m[3]], k);
  }
  const lanterns = S.name === 'hell' && lanternField(protos,W.HF);
  const contact = heaven && contactField(protos,W.HF);

  // 등불은 지형 정점에 저장한다. 풀·연못이 없는 맵에는 해당 텍스처가 필요 없다.
  if (lanterns) for (let k = 0; k < n * n; k++) tv[k * 10 + 9] = lanterns[k];
  if (heaven) {
    // ── 높이/풀 텍스처 ──
    K.hmap = device.createTexture({ size: [n, n], format: 'r32float', usage: T.TEXTURE_BINDING | T.COPY_DST });
    device.queue.writeTexture({ texture: K.hmap }, W.HGRID, { bytesPerRow: n * 4 }, [n, n]);
    const gm = new Uint8Array(n * n * 4);
    for (let gz = 0; gz < n; gz++) for (let gx = 0; gx < n; gx++) {
      const k = gz * n + gx, x = gx * res - half, z = gz * res - half;
      const a = k * 10 + 6, ny = tv[a - 2];
      let d = (1 - tv[a]) * (1 - tv[a+1]) * (1 - tv[a+2]) * Math.min(1, Math.max(0, (ny - 0.8) / 0.1));
      if (W.HGRID[k] < W.GRASS_MIN) d = 0;
      gm[k * 4] = d * 255;
      gm[k * 4 + 1] = tv[a+3] > 0.5 ? 0 : (Math.sin(x * 12.9898 + z * 78.233) * 43758.5453 % 1 > 0.6 ? 255 : 0);
      gm[k * 4 + 2] = ((Math.floor(x / 9) * 7 + Math.floor(z / 9) * 13) & 3) * 85;
      if (contact) { gm[k*4+3]=contact[k]; tv[a+3]=contact[k]/255; }
    }
    K.gmap = device.createTexture({ size: [n, n], format: 'rgba8unorm', usage: T.TEXTURE_BINDING | T.COPY_DST });
    device.queue.writeTexture({ texture: K.gmap }, gm, { bytesPerRow: n * 4 }, [n, n]);

    // ── 물: 연못 위 사각형 ──
    const P = W.POND, wx0 = P.x - P.rx * 1.4, wx1 = P.x + P.rx * 1.4, wz0 = P.z - P.rz * 1.4, wz1 = P.z + P.rz * 1.4;
    K.water = buf(new Float32Array([wx0, W.WATER_Y, wz0, wx1, W.WATER_Y, wz0, wx0, W.WATER_Y, wz1, wx1, W.WATER_Y, wz0, wx1, W.WATER_Y, wz1, wx0, W.WATER_Y, wz1]), U.VERTEX);
  }
  if (S.doors) {
    // 전구 수와 무관하게 문 앞과 광장 등불의 빛을 이웃 정점에 한 번만 굽는다.
    const pool = (x,z,gain) => {
      const u=(x+half)/res, v=(z+half)/res, radius=6/res;
      for(let j=Math.max(0,Math.ceil(v-radius));j<=Math.min(n-1,v+radius);j++) {
        for(let i=Math.max(0,Math.ceil(u-radius));i<=Math.min(n-1,u+radius);i++) {
          const d2=((u-i)**2+(v-j)**2)*res*res;
          if (d2<36) tv[(j*n+i)*10+9]-=gain*(1-d2/36)**2/(1+.42*d2);
        }
      }
    };
    for (const [x,z] of S.doors) pool(x,z,1.25);
    for (const p of protos) if (p.name==='lantern') {
      for(let k=0;k<p.inst.length;k+=8) pool(p.inst[k],p.inst[k+2],1.5);
    }
  }
  K.terrain = { vb: buf(tv, U.VERTEX), ib: buf(ti.subarray(0, p), U.INDEX), n: p, rows };

  // ── 인스턴스 원형 ──
  if (heaven) K.grove = createGrove(R,S);
  for (const pr of heaven ? flora(protos) : protos) {
    const nWood = pr.lod === undefined ? 0 : woodFirst(pr.mesh), g = uploadMesh(pr.mesh);
    const cnt = pr.inst.length / 8;
    // 경계 반지름 (컬링용)
    let rad = 0; for (let k = 0; k < pr.mesh.v.length; k += 10) rad = Math.max(rad, Math.hypot(pr.mesh.v[k], pr.mesh.v[k + 1], pr.mesh.v[k + 2]));
    K.protos.push({
      ...g, nWood, lod: pr.lod, name: pr.name, src: pr.inst, cnt, rad, shadow: pr.shadow,
      main: device.createBuffer({ size: pr.inst.byteLength, usage: U.VERTEX | U.COPY_DST }),
      sh: device.createBuffer({ size: pr.inst.byteLength, usage: U.VERTEX | U.COPY_DST }),
      mainArr: new Float32Array(pr.inst.length), shArr: new Float32Array(pr.inst.length), nMain: 0, nSh: 0, nNear: 0,
      ...(pr.shadow && { near: device.createBuffer({ size: pr.inst.byteLength, usage: U.VERTEX | U.COPY_DST }), nearArr: new Float32Array(pr.inst.length) }),
    });
  }


  Object.assign(K, realmPipes(R, W, S));
  K.grass = [];
  if (!heaven) return K;
  // 풀 레이어 (가까운 촘촘한 층, 먼 성긴 층)
  const layers = S.patch ? [[.27, 23, .032, 0, .75]] : [[0.11, 16, 0.022, 0, 1.0], [0.26, 48, 0.05, 14, 1.15]];
  let minY = Infinity, maxY = -Infinity;
  for (const y of W.HGRID) { minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
  K.grass = layers.map(([sp, rad, w, inner, hm]) => {
    const spacing = sp / Math.sqrt(R.quality0), side = Math.ceil((2 * rad) / spacing);
    const u = buf(new Float32Array([spacing, rad, side, w, inner, hm, 0, 0]), U.UNIFORM);
    const bg = device.createBindGroup({ layout: R.lay.grassBGL, entries: [{ binding: 0, resource: K.hmap.createView() }, { binding: 1, resource: K.gmap.createView() }, { binding: 2, resource: { buffer: u } }] });
    return { bg, count: side * side, side, spacing, minY, maxY };
  });
  return K;
}

// 세계를 그리는 데 필요한 파이프라인이 모두 준비될 때까지 기다린다.
export function realmReady(R, K) {
  if (R.gl || !K) return Promise.resolve();
  return Promise.all([R.ready, K.pTerrain, K.pObject, K.pSky, K.pGrass, K.pWater, K.grove, K.grove?.wood, K.pFX].map((p) => p && (p.ready || p)));
}

// 활성 세계 전환: 그리기 경로가 보는 포인터만 바꾼다
export function useRealm(R, K) {
  if (R.gl) { R.realm=K; return; }
  for (const k of ['terrain', 'hmap', 'gmap', 'water', 'protos', 'grass', 'pTerrain', 'pObject', 'pGrass', 'pSky', 'pWater', 'fxBuf', 'fxN', 'pFX', 'petalBuf']) R[k] = K[k];
  R.realm = K; R.shadowDirty = true;
  if (R.sceneV && K.water) R.waterBG = R.bindWater(K.hmap);
}
