// 지형 재생성 없이 같은 효과 패스에서 눈가루·발자국·전구·작은 불꽃을 그린다.
import { device } from './gpu.js';
import { treeLights } from './winter-tree.js';

const NEW_YEAR = Date.UTC(2026, 11, 31, 15);
export const yearVisible = now => now >= NEW_YEAR && now < NEW_YEAR + 60000;
const STEPS = 24;
export function winterFX(K, inst, lights, edgeAt) {
  const W = K.W;
  // 분수의 기둥은 별을 가리므로 제거한다.
  inst.splice(inst.length - 16, 8);
  for (const [x,y,z,s,h,p,t] of treeLights()) inst.push(x, y + W.PLAZA.y, z, 5, s,h,p,t);
  for (const [x,y,z,s,h,p] of lights) inst.push(x,y,z,5,s,h,p,0);
  for (const [x,z] of W.ISLANDS) for (let i=0;i<10;i++) {
    const a = 2.4*i;
    const [u,y,v] = edgeAt(W,x,z,a);
    for (let j=0;j<4;j++) inst.push(u,y+.24,v,9, Math.cos(a), Math.sin(a), i*.36+j*.23, j);
  }
  const {x,y,z} = W.OBS;
  for (let i=0;i<96;i++) {
    const a = i*2.4, h = (i%48)/24-.98, r = Math.sqrt(1-h*h);
    inst.push(x,y+38,z,6,9*r*Math.cos(a),9*h,9*r*Math.sin(a),i<48?0:1);
  }
  // 0시를 넘겨 계속 접속 중인 경우에도 새해 첫 1분에만 인스턴스 범위를 확장한다.
  K.year = [];
  const digits = [[7,1,7,4,7],[7,5,5,5,7],[7,1,7,4,7],[7,1,2,2,2]];
  digits.forEach((rows,i) => rows.forEach((bits,j) => {
    for(let k=0;k<3;k++) if(bits & (4>>k)) K.year.push(x+(i*4+k-7)*2.3,y+64-j*2.3,z,7,0,0,0,0);
  }));
  K.tracks = { offset: inst.length * 4, index:0, x:Infinity, z:Infinity, data:new Float32Array(16) };
  for(let i=0;i<STEPS*2;i++) inst.push(0,0,0,8,-100,0,0,0);
}

export function trackSnow(R, P, time) {
  const K = R.realm, W = K.W, t = K.tracks;
  K.yearOn = yearVisible(Date.now());
  if (!t || R.quality < .7 || !P.ground || P.speed < .2 || P.travel) return;
  if ((P.x-t.x)**2 + (P.z-t.z)**2 < .55 || W.onBridge(P.x,P.z)>=0 || (P.z>73 && Math.abs(P.x)<3)) return;
  const c=Math.cos(P.ry),s=Math.sin(P.ry);
  for(let i=0;i<2;i++) {
    const u=i ? .15 : -.15, x=P.x+c*u, z=P.z-s*u;
    const a=t.data, k=i*8;
    a[k]=x; a[k+1]=W.height(x,z)+.032; a[k+2]=z; a[k+3]=8;
    a[k+4]=time; a[k+5]=s; a[k+6]=c; a[k+7]=0;
  }
  device.queue.writeBuffer(K.fxBuf,t.offset+t.index*64,t.data);
  t.x=P.x; t.z=P.z; t.index=(t.index+1)%STEPS;
}
