// 지형 재생성 없이 눈가루·발자국·전구·작은 불꽃을 그린다.
import { device } from './gpu.js';
import { Mesh } from './mesh.js';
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
  K.tracks = { offset:inst.length*4, index:0, data:new Float32Array(16) };
  for(let i=0;i<STEPS*2;i++) inst.push(0,0,0,8,-100,0,0,0);
}

// 같은 인스턴스로 발밑의 좁은 접촉 음영과 GL의 눌린 눈을 표현한다.
// 외곽은 눈빛이 반사되고 안쪽일수록 푸른 그늘. 무광 기본 재질(겨울 덧눈 제외).
function hollow() {
  const m=new Mesh(), up=[0,1,0];
  m.vert([0,0,0],up,[.105,.15,.24],40);
  for(let j=0;j<10;j++) {
    const a=j*Math.PI/5;
    m.vert([Math.sin(a),0,Math.cos(a)],up,[.48,.54,.62],40);
    m.tri(0,j+1,(j+1)%10+1);
  }
  return m;
}
function mark(a,k,f,size) {
  a[k]=f.x; a[k+1]=f.y+.009; a[k+2]=f.z; a[k+3]=f.ry;
  a[k+4]=size*.096; a[k+5]=1; a[k+6]=size*.162; a[k+7]=f.tilt;
}
export function snowContact(R,p,floor,addDynamic,tilt) {
  if(R.quality<.7 || p.y-floor>.36*p.scale) return;
  const W=p.world;
  const d=R.snowMarks ??= addDynamic(R,hollow(),STEPS*2+16); // 근거리 최대 4마리
  for(let i=0;i<4;i++) {
    const f=p.feet[i];
    f.size=0;
    if(!p.ground) f.y=W.groundY(f.x,f.z);
    const pressure=1-(f.lift+Math.max(0,p.y-floor)/p.scale)/.31;
    if(pressure<=0 || Math.abs(f.y-floor)>.18*p.scale) continue;
    const r=p.scale*.105, dx=Math.cos(f.ry)*r, dz=Math.sin(f.ry)*r;
    const side=W.groundY(f.x+dx,f.z-dz)-f.y, along=W.groundY(f.x+dz,f.z+dx)-f.y;
    if(Math.abs(side)+Math.abs(along)>r) continue;
    f.tilt=tilt(0,Math.atan2(side,r),-Math.atan2(along,r));
    f.size=p.scale*(p.lamb?.83:i<2?.91:1.28);
    if(pressure>.06) mark(d.arr,d.count++*8,f,f.size*pressure*1.28);
  }
}

function covered(W,x,z) {
  return W.onBridge(x,z)>=0 || (z>73 && z<90 && Math.abs(x)<3) ||
    (z< -109 && z> -122 && Math.abs(x+61)<5.5) || W.height(x,z)<=W.WATER_Y;
}

// 눈에 닿은 순간의 두 발을 그대로 저장한다. 양은 앞·뒤 대각선, 토끼는 좌우 한 쌍.
function stamp(R,t,time,a,b) {
  const W=R.realm.W;
  if(!a.strike || !b.strike || !a.size || !b.size || covered(W,a.x,a.z) || covered(W,b.x,b.z)) return;
  for(let i=0;i<2;i++) {
    const f=i?b:a, k=i*8;
    if(R.gl) mark(t.data,t.index*16+k,f,f.size);
    else {
      const d=t.data;
      d[k]=f.x; d[k+1]=f.y+.023; d[k+2]=f.z; d[k+3]=8;
      // 기존 쿼드의 두 방향벡터에 성장 배율도 담는다.
      d[k+4]=time; d[k+5]=Math.sin(f.ry)*f.size; d[k+6]=Math.cos(f.ry)*f.size;
    }
  }
  if(R.gl) t.born[t.index]=time;
  else device.queue.writeBuffer(R.realm.fxBuf,t.offset+t.index*64,t.data);
  t.index=(t.index+1)%STEPS;
}
export function trackSnow(R,P,time) {
  const K=R.realm, p=R.pawPose;
  if(!R.gl) K.yearOn=yearVisible(Date.now());
  if(!p || p.world!==K.W || R.quality<.7 || P.travel || P.out) return;
  if(R.gl && !K.tracks) K.tracks={index:0,data:new Float32Array(STEPS*16),born:new Float64Array(STEPS).fill(-Infinity)};
  const t=K.tracks;
  if(!t || t.last===time) return;
  t.last=time;
  if(p.ground && (p.landed || P.speed>.2) && !covered(K.W,P.x,P.z)) {
    const f=p.feet;
    stamp(R,t,time,f[0],f[p.lamb?3:1]);
    stamp(R,t,time,f[p.lamb?1:2],f[p.lamb?2:3]);
  }
  // GL의 불투명 오브젝트 패스에서는 가장자리부터 눈이 다시 덮인다.
  if(!R.gl || !R.snowMarks) return;
  const d=R.snowMarks;
  for(let i=0;i<STEPS;i++) {
    const age=time-t.born[i];
    if(age>=7) continue;
    const size=Math.min(1,(7-age)*.32);
    for(let j=i*16;j<i*16+16;j+=8) {
      if((t.data[j]-P.x)**2+(t.data[j+2]-P.z)**2>32*32) continue;
      const k=d.count++*8;
      for(let c=0;c<8;c++) d.arr[k+c]=t.data[j+c];
      d.arr[k+4]*=size; d.arr[k+6]*=size;
    }
  }
}
