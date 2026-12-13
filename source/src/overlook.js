// 섬 사이의 구름/용암 틈. 같은 카메라에서 아래 세계의 좌표계로 옮겨 그린다.
import { GLASS } from './lodge-world.js';
import { device, buf, ubuf } from './gpu.js';
import { lookAt, mul, invert } from './math.js';

export const vistas = {
  lodge: { below:'hell', label:'지옥도', eye:[0,5.5,GLASS.z+.44], target:[0,-32,GLASS.z-2.56], scale:.32, centerZ:-16, rx:GLASS.rx, rz:GLASS.rz, plane:0 },
  heaven: { below:'hell', label:'지옥도', eye:[0,20,-38], target:[0,-72,-67], scale:.32, centerZ:-16, rx:23, rz:20 },
  hell: { below:'exile', label:'유배지', eye:[0,21,-22], target:[0,-72,-63], scale:.52, centerZ:0, rx:23, rz:19 },
};
for (const v of Object.values(vistas)) {
  const [x,y,z] = v.eye, [tx,ty,tz] = v.target;
  // 전망 시선이 구름바다나 유리 바닥을 통과하는 곳에 틈을 고정한다.
  v.plane ??= -14;
  const t = (v.plane-y)/(ty-y);
  v.x = x+(tx-x)*t; v.z = z+(tz-z)*t;
}

export function overlookCamera(cam, v, aspect) {
  // 세로 화면은 같은 시선 위로 물러나 섬 양옆까지 담는다.
  const k = v === vistas.lodge ? 1 : Math.max(1, .86/aspect);
  const [tx,ty,tz] = v.target;
  cam.tx=tx; cam.ty=ty; cam.tz=tz;
  cam.x=tx+(v.eye[0]-tx)*k; cam.y=ty+(v.eye[1]-ty)*k; cam.z=tz+(v.eye[2]-tz)*k;
}

// 전망용 위치 버퍼는 최초 한 번만 업로드한다. 플레이 중인 세계의 컬링/그림자와 분리.
function prepare(R, K) {
  const u = ubuf(272);
  const bg = device.createBindGroup({layout:R.frameBGL, entries:[
    {binding:0,resource:{buffer:u}}, {binding:1,resource:R.shadowTex.createView()}, {binding:2,resource:R.cmpSmp},
  ]});
  const omitted = new Set(['wire','cage','bars','cctv','drum','pallet','chain','rack','drain']);
  const parts = K.protos.filter(p=>!omitted.has(p.name)).map(p=>({p, instances:buf(p.src,GPUBufferUsage.VERTEX)}));
  return {u,bg,parts};
}
const frame = new Float32Array(68), view = new Float32Array(16);
const lowerVP = frame.subarray(0,16), inverse = frame.subarray(16,32);

export function drawBelow(R, pass, cam, proj, main, visible) {
  const v = vistas[R.realm.name];
  R.stats.below = 0;
  if (!v || cam.y <= v.plane || !visible(v.x,v.plane,v.z,Math.hypot(v.rx,v.rz))) return;
  const plane = v.plane;
  // 틈을 둘러싼 사각형의 화면 범위로 한정. 근평면을 가로지르면 전체 화면으로 둔다.
  const m = main;
  let left=1, right=-1, top=1, bottom=-1;
  for (let i=0;i<4;i++) {
    const x=v.x+((i&1)?1:-1)*v.rx*1.2, z=v.z+((i&2)?1:-1)*v.rz*1.2;
    const w=m[3]*x+m[7]*plane+m[11]*z+m[15];
    if (w<=0) { left=top=-1; right=bottom=1; break; }
    const a=(m[0]*x+m[4]*plane+m[8]*z+m[12])/w, b=-(m[1]*x+m[5]*plane+m[9]*z+m[13])/w;
    left=Math.min(left,a); right=Math.max(right,a); top=Math.min(top,b); bottom=Math.max(bottom,b);
  }
  const x0=Math.max(0,Math.floor((1+left)*R.w/2)-2), x1=Math.min(R.w,Math.ceil((1+right)*R.w/2)+2);
  const y0=Math.max(0,Math.floor((1+top)*R.h/2)-2), y1=Math.min(R.h,Math.ceil((1+bottom)*R.h/2)+2);
  if (x0>=x1 || y0>=y1) return;
  pass.setScissorRect(x0,y0,x1-x0,y1-y0);
  const K = R.realms[v.below];
  const B = K.preview ||= prepare(R,K);
  const x=(cam.x-v.target[0])/v.scale, y=(cam.y-v.target[1])/v.scale, z=(cam.z-v.target[2])/v.scale+v.centerZ;
  lookAt(view,x,y,z,x+cam.tx-cam.x,y+cam.ty-cam.y,z+cam.tz-cam.z);
  mul(lowerVP,proj,view); invert(inverse,lowerVP);
  // 역 Z: 먼 풍경을 [0, 0.00001)로 보낸다. 원래 역행렬로 하늘 광선 정밀도 유지.
  lowerVP[14] = .0001;
  frame.set(main.subarray(48),48);
  frame[48]=x; frame[49]=y; frame[50]=z;
  frame[60]=frame[62]=10000; frame[66]=.55; frame[67]=1;
  device.queue.writeBuffer(B.u,0,frame);
  pass.setBindGroup(0,B.bg);
  pass.setPipeline(K.pTerrain.main);
  pass.setVertexBuffer(0,K.terrain.vb); pass.setIndexBuffer(K.terrain.ib,'uint32'); pass.drawIndexed(K.terrain.n);
  let count=K.terrain.n;
  pass.setPipeline(K.pObject.main);
  for (const {p,instances} of B.parts) {
    pass.setVertexBuffer(0,p.vb); pass.setVertexBuffer(1,instances); pass.setIndexBuffer(p.ib,'uint32');
    pass.drawIndexed(p.n,p.cnt); count+=p.n*p.cnt;
  }
  pass.setPipeline(K.pSky.main); pass.draw(3);
  pass.setScissorRect(0,0,R.w,R.h);
  pass.setBindGroup(0,R.frameBG);
  R.stats.below=count/3;
}

// 위에서는 안쪽이 투명한 구름/용암, 아래에서는 자체 바다만 그린다(재귀 없음).
export function openingShader(name) {
  const v = vistas[name];
  if (!v) return '';
  // 실내에는 구름 대신 유리 가장자리, 비스듬히 반사되는 천장 채광창을 합성한다.
  if (name === 'lodge') return /* wgsl */ `
  if (d.y < -0.002 && F.cam.y > 0.0) {
    let hit = F.cam.xz - d.xz * (F.cam.y / d.y);
    let size = vec2f(${v.rx}.0,${v.rz}.0);
    let q = abs(hit - vec2f(0.0,${v.z.toFixed(2)})) / size;
    if (max(q.x,q.y) <= 1.0) {
      let rim = smoothstep(.92,1.0,max(q.x,q.y));
      let ceiling = hit - d.xz * (9.79 / d.y);
      let cell = abs(fract(ceiling / vec2f(12.0,10.0) + vec2f(.5,0.0))-.5);
      let panel = (1.0-smoothstep(.34,.39,max(cell.x,cell.y))) * smoothstep(.0,.015,cell.x);
      let sheen = max(0.0,1.0+d.y);
      return vec4f(mix(vec3f(.24,.47,.53),vec3f(.77,.92,.91),panel*.7), .13+.11*panel+.16*rim+.52*smoothstep(.10,.66,1.0+d.y)*sheen);
    }
  }`;
  return /* wgsl */ `
  if (F.misc.w == 0.0 && d.y < -0.002 && F.cam.y > CLOUD_Y) {
    let p = F.cam.xz + d.xz * ((CLOUD_Y - F.cam.y) / d.y);
    let q = (p - vec2f(${v.x.toFixed(4)},${v.z.toFixed(4)})) / vec2f(${v.rx}.0,${v.rz}.0);
    if (dot(q,q) < 1.44) {
      let noise = fbm2(p * 0.12 + F.cam.w * vec2f(0.026,0.014), 4);
      let r = length(q) + (noise - 0.46) * 0.26;
      let rim = smoothstep(0.74, 1.08, r);
      let haze = select(vec3f(.34,.27,.49), vec3f(.28,.053,.018), REALM == 1.0);
      let edge = select(vec3f(.88,.73,1.0), vec3f(1.5,.36,.06), REALM == 1.0);
      var c = mix(haze, edge, smoothstep(.66, .97, r));
      c = mix(c, cloudSea(d), smoothstep(.94,1.08,r));
      return vec4f(c, max(rim, smoothstep(.50, .93, r)*.4));
    }
  }`;
}
