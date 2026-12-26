import { addDynamic } from './draw.js';
import { Mesh, sphere, torus, xf, cyl } from './mesh.js';

export const gate={x:9,z:15,y:1.6};
const pools=new WeakMap(), gold=[1,.57,.09], ice=[.075,.64,.91], white=[.93,.99,1];
function arch() {
  const m=new Mesh();
  for(const [r,w,c,mat] of [[2.32,.21,ice,36],[2.55,.055,gold,36],[2.08,.055,white,39]])
    m.merge(torus(r,w,36,6,c,mat),xf(0,2,0,0,1,1,1,Math.PI/2));
  const jewel=sphere(.124,4,gold,39);
  for(let i=0;i<24;i++) {
    const a=i*Math.PI/12;
    m.merge(jewel,xf(2.32*Math.cos(a),2+2.32*Math.sin(a),.18));
  }
  for(const k of [-1,1]) {
    m.merge(sphere(1,6,white,38),xf(2*k,0,0,0,.92,.66,1));
    m.merge(cyl(.24,.001,1.05,6,ice,36),xf(2.59*k,.23,.25));
  }
  m.merge(cyl(2.2,2.2,.055,28,ice,36),xf(0,0,0));
  m.merge(torus(2.2,.08,28,4,white,39),xf(0,.06,0));
  return m;
}
function star() {
  const m=new Mesh();
  for(const s of [1,-1]) {
    const mid=m.vert([0,0,s*.27],[0,0,s],gold,39),points=[];
    for(let i=0;i<10;i++) {
      const a=i*Math.PI/5,r=i%2?.47:1;
      points.push(m.vert([Math.sin(a)*r,Math.cos(a)*r,0],[Math.sin(a),Math.cos(a),s],gold,39));
    }
    for(let i=0;i<10;i++) m.tri(mid,points[i],points[(i+s+10)%10]);
  }
  return m;
}
function put(d,x,y,z,yaw,s,h=s) {
  const k=d.count++*8,a=d.arr;
  a[k]=x; a[k+1]=y; a[k+2]=z; a[k+3]=yaw; a[k+4]=a[k+6]=s; a[k+5]=h; a[k+7]=.2;
}
export function drawGate(R,time,active,near,wish,trail,finish) {
  let p=pools.get(R);
  if(p) for(const group of Object.values(p)) group.count=0;
  if(!active) return;
  if(!p) pools.set(R,p={arch:addDynamic(R,arch(),1),star:addDynamic(R,star(),2),
    spark:addDynamic(R,sphere(1,3,[1,.82,.25],39),56),track:addDynamic(R,sphere(1,4,[.52,.73,.87]),32)});
  if(near) {
    put(p.arch,gate.x,gate.y,gate.z,0,1);
    put(p.star,gate.x,6+.10*Math.sin(time*2),15.23,time,.56);
    for(let i=0;i<18;i++) {
      const a=i*2.4+time*.64, r=1.81+.2*Math.sin(time+i);
      put(p.spark,9+r*Math.cos(a),3.6+r*Math.sin(a),15+.3*Math.sin(a*4),0,.043+.022*Math.sin(i+time*3));
    }
  }
  for(const t of trail) if(time-t.time<5) put(p.track,t.x,t.y+.012,t.z,0,t.r*Math.min(1,5-time+t.time),.016);
  if(finish && time-finish.time<1.5) {
    const u=(time-finish.time)/1.5,s=finish.scale;
    for(let i=0;i<17;i++) put(p.spark,finish.x+Math.sin(i*2.4)*u*2*s,finish.y+s*(.3+(2+i%3)*Math.sin(u*Math.PI)),finish.z+Math.cos(i*2.4)*u*2*s,0,.085*s*(1-u));
  }
  if(!wish) return;
  const age=time-wish.time;
  for(let i=0;i<17;i++) {
    const u=Math.min(1,Math.max(0,(age-i*.033)/3.5)),v=1-u;
    if(u===1 && i) continue;
    const a=wish.index*.64-1.28;
    const x=wish.x*v+Math.sin(a)*4.5*u+Math.sin(u*6.28)*1.8;
    const y=(wish.y+1.7)*v+10*u+Math.sin(u*Math.PI)*5+.13*Math.sin(time*3);
    const z=wish.z*v+Math.cos(a)*4.5*u;
    put(i?p.spark:p.star,x,y,z,a+v*time*2,i?.09-i*.004:.51);
  }
}
