// WebGPU 공통 도우미
export let device, ctx, format;

// 일부 드라이버는 어댑터/장치 요청을 거절하지도, 완료하지도 않는다.
// 제한 시간이 지나면 기존 WebGL 경로로 넘기고, 늦게 온 장치는 캔버스에 연결하지 않는다.
async function requestGPU() {
  if (!navigator.gpu) throw new Error('no-webgpu');
  const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
  if (!adapter) throw new Error('no-adapter');
  // 그래픽 장치 없이 CPU로 흉내 내는 WebGPU는 너무 느리다.
  if (adapter.isFallbackAdapter || adapter.info?.isFallbackAdapter) throw new Error('software-adapter');
  const feats = [];
  if (adapter.features.has('timestamp-query')) feats.push('timestamp-query');
  if (adapter.features.has('float32-filterable')) feats.push('float32-filterable');
  const gpuDevice = await adapter.requestDevice({
    requiredFeatures: feats,
    requiredLimits: {
      maxBufferSize: Math.min(adapter.limits.maxBufferSize, 1 << 30),
      maxStorageBufferBindingSize: Math.min(adapter.limits.maxStorageBufferBindingSize, 1 << 30),
    },
  });
  return { device: gpuDevice, feats, info: adapter.info || {} };
}

export async function initGPU(canvas) {
  const pending = requestGPU();
  let timer, gpu;
  try {
    gpu = await Promise.race([pending, new Promise(resolve => {
      timer = setTimeout(() => resolve(null), 5000);
    })]);
  } finally { clearTimeout(timer); }
  if (!gpu) {
    pending.then(late => late.device.destroy(), () => {});
    throw new Error('webgpu-timeout');
  }
  device = gpu.device;
  device.lost.then((info) => { if (info.reason !== 'destroyed') console.error('GPU device lost', info.message); });
  device.addEventListener('uncapturederror', (e) => console.error('GPU error', e.error.message));
  ctx = canvas.getContext('webgpu');
  format = navigator.gpu.getPreferredCanvasFormat();
  ctx.configure({ device, format, alphaMode: 'opaque' });
  return gpu;
}

export function buf(data, usage) {
  const b = device.createBuffer({ size: Math.ceil(data.byteLength / 4) * 4, usage: usage | GPUBufferUsage.COPY_DST, mappedAtCreation: true });
  const Ctor = data.constructor;
  new Ctor(b.getMappedRange()).set(data);
  b.unmap();
  return b;
}

export function ubuf(size) {
  return device.createBuffer({ size, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
}

export function tex(w, h, fmt, usage, extra = {}) {
  return device.createTexture({ size: [w, h, extra.layers || 1], format: fmt, usage, sampleCount: extra.samples || 1 });
}

export function shader(code, label) {
  const m = device.createShaderModule({ code, label });
  m.getCompilationInfo().then((info) => {
    for (const msg of info.messages) {
      if (msg.type === 'error') console.error(`[${label}] ${msg.lineNum}:${msg.linePos} ${msg.message}`);
    }
  });
  return m;
}

// 메시 정점 레이아웃: pos3 nrm3 col3 mat1
export const MESH_LAYOUT = {
  arrayStride: 40,
  attributes: [
    { shaderLocation: 0, offset: 0, format: 'float32x3' },
    { shaderLocation: 1, offset: 12, format: 'float32x3' },
    { shaderLocation: 2, offset: 24, format: 'float32x3' },
    { shaderLocation: 3, offset: 36, format: 'float32' },
  ],
};
// 인스턴스: posRot(4) scaleSeed(4)
export const INST_LAYOUT = {
  arrayStride: 32, stepMode: 'instance',
  attributes: [
    { shaderLocation: 4, offset: 0, format: 'float32x4' },
    { shaderLocation: 5, offset: 16, format: 'float32x4' },
  ],
};

export function uploadMesh(mesh) {
  return {
    vb: buf(new Float32Array(mesh.v), GPUBufferUsage.VERTEX),
    ib: buf(new Uint32Array(mesh.i), GPUBufferUsage.INDEX),
    n: mesh.i.length,
  };
}
// 프레임 공통 값(Frame 구조체)의 float 개수
export const FRAME = 88;
