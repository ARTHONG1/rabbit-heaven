import { Mesh, box, cyl, sphere, torus, xf } from './mesh.js';
import { HALL, shell, beds } from './exile-hall.js';
import { mural } from './exile-mural.js';

const stone=[.54,.39,.28], ash=[.175,.134,.105], ink=[.045,.025,.021];
const gold=[.68,.332,.088], teal=[.046,.124,.13], ember=[1,.33,.062];
const pi=Math.PI;
// 30 안료와 직물, 31 사암, 32 발광, 33 황동, 34 일식 원판, 35 석재 바닥.
function slab(m,x,y,z,w,h,d,c=stone,mat=31,ry=0) {
  m.merge(box(w,h,d,c,mat),xf(x,y,z,ry));
}
function ring(m,x,y,z,r,t,c,mat,vertical=false) {
  m.merge(torus(r,t,64,6,c,mat),xf(x,y,z,0,1,1,1,vertical?pi/2:0));
}
function room() {
  const m=new Mesh();
  for(const [x,z,w,d,y,top] of shell) slab(m,x,y,z,2*w,top-y,2*d);
  slab(m,0,-.1,0,23.6,.1+HALL.slab,20,[.29,.213,.173],35);
  // 상·하인방, 켜켜이 쌓은 주두, 벽화 받침과 출구의 불빛.
  for(const s of [-1,1]) {
    for(const [y,h,depth,color] of [[.06,.55,.34,ash],[.62,.07,.28,gold],[.74,.32,.22,teal],[1.09,.05,.26,gold],[7.51,.12,.28,gold],[7.65,.45,.34,teal],[8.1,.46,.51,ash],[8.56,.06,.52,ember],[8.66,.76,.74,ink]]) {
      const mat=color===ember?32:color===gold?33:31;
      slab(m,0,y,s*10,22,h,depth,color,mat);
      if(y>7.5) slab(m,s*11,y,0,depth,h,20,color,mat);
      else for(const t of [-1,1]) slab(m,s*11,y,t*6.4,depth,h,7.2,color,mat);
    }
    for (const t of [-1,1]) {
      for(const [x,z] of [[10.8,3.14],[10.78,9.78],[4.15,9.88]]) {
        slab(m,s*x,0,t*z,.61,8.65,.61,ash);
        for(const y of [1.2,7.38,7.78]) slab(m,s*x,y,t*z,.7,.095,.7,gold,33);
        slab(m,s*x,1.35,t*z,.63,5.96,.63,teal);
      }
      for(const x of [10.48,11.84]) slab(m,s*x,.37,t*3.14,.04,6.78,.074,ember,32);
      slab(m,s*11.4,0,t*3.14,1,.58,.7,ash);
      slab(m,s*11.82,0,t*3.14,.22,7.5,.74,teal);
      slab(m,s*11.95,.4,t*3.14,.06,6.72,.095,ember,32);
    }
    slab(m,s*11.86,7.51,0,.25,.43,7,ash);
    // 바깥에서도 찾을 수 있는 두 출구, 돌출된 처마.
    slab(m,0,9.68,s*10.81,24,.52,.48,ash);
    slab(m,s*11.82,9.68,0,.48,.52,21.6,ash);
    slab(m,s*11.81,8.45,0,.12,.06,21.6,ember,32);
    for(const y of [1.35,7.2]) slab(m,0,y,s*9.94,21,.047,.08,ink,30);
  }
  for(let i=-2;i<=2;i++) slab(m,i*4.55,9.05,0,.46,.44,20,ink);
  // 천장의 채광 원과 바닥에 박은 황동 천문도.
  m.merge(cyl(3.8,3.8,.22,64,ink,30),xf(0,8.81,0));
  for(const r of [1.6,3.35,3.72]) ring(m,0,8.79,0,r,.055,ember,32);
  for(const r of [1.18,1.38,3.95,4.42]) ring(m,0,.066,0,r,.032,gold,33);
  for(let i=0;i<48;i++) {
    const a=i*pi/24;
    slab(m,4.18*Math.sin(a),.064,4.18*Math.cos(a),.061,.012,i%4?.14:.34,i%4?gold:ember,i%4?33:32,a);
  }
  return m;
}
function dial() {
  const m=new Mesh();
  slab(m,0,0,0,7.68,8.55,.44,ink);
  slab(m,0,.32,.26,7.38,7.96,.16,teal);
  for(const s of [-1,1]) {
    slab(m,s*3.61,.49,.36,.09,7.58,.09,gold,33);
    for(const y of [.58,7.99]) slab(m,s*1.77,y,.36,3.57,.065,.08,gold,33);
  }
  const y=4.23;
  m.merge(cyl(2.94,2.94,.19,96,ink,34),xf(0,y,.35,0,1,1,1,pi/2));
  for(const [r,t,c,mat] of [[2.88,.087,gold,33],[2.99,.032,ember,32],[3.44,.06,gold,33]]) ring(m,0,y,.51,r,t,c,mat,true);
  for(let i=0;i<60;i++) {
    const a=i*pi/30;
    m.merge(sphere(.066,6,i%5?gold:ember,i%5?33:32),xf(Math.sin(a)*3.22,y+Math.cos(a)*3.22,.49,0,1,1,1));
  }
  slab(m,0,.06,.5,7.86,.29,.62,ash);
  return m;
}
function cot() {
  const m=new Mesh();
  slab(m,0,.06,0,2.16,.38,4.02,ash);
  slab(m,0,.44,0,2.03,.23,3.92,[.65,.515,.356],30);
  slab(m,0,.66,.57,2.06,.047,2.67,[.27,.13,.077],30);
  for(const z of [-.59,1.69]) slab(m,0,.706,z,2.07,.01,.069,gold,30);
  m.merge(sphere(1,12,[.81,.69,.55],30),xf(0,.72,-1.45,0,.84,.18,.44));
  return m;
}
function hatch() {
  const m=new Mesh();
  slab(m,0,.06,0,4.76,4,.34,ash);
  slab(m,0,1.23,.2,3.78,2.2,.15,ink,30);
  for(const x of [-2,2]) slab(m,x,1.24,.29,.2,2.24,.31,gold,33);
  slab(m,0,3.45,.31,4.2,.15,.48,teal);
  slab(m,0,3.37,.44,3.75,.065,.09,ember,32);
  slab(m,0,1.14,.54,4.3,.16,1,stone);
  for(const x of [-1,0,1]) m.merge(sphere(.16,10,[.68,.3,.076],30),xf(x,1.44,.58,.43,1,1,2.65));
  return m;
}
export function addHall(add,Y) {
  const place=(name,mesh,x,z,a=0,y=0)=>add(name,mesh,x,Y+y,HALL.z+z,a,1,1,.5,false);
  place('exileHall',room,0,0);
  place('eclipse',dial,0,-9.77);
  place('breadWindow',hatch,0,9.81,pi);
  for(const [x,z] of beds) place('sleepMat',cot,x,z,z>0?pi:0);
  for(const s of [-1,1]) {
    place('fresco'+(s+1),()=>mural(s+1),s*7.43,-9.93,0,1.44);
    place('fresco'+(s+2),()=>mural(s+2),s*7.43,9.93,pi,1.44);
    for(const t of [-1,1]) {
      const v=1+s+(t>0?1:0);
      place('fresco'+v,()=>mural(v),s*10.92,t*6.42,-s*pi/2,1.44);
    }
  }
}
