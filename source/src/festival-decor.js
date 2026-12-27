// 겨울 광장. 장식에는 충돌체를 두지 않고, 같은 모양은 인스턴스로 공유한다.
import { addDynamic, vp } from './draw.js';
import { Mesh, box, cyl, lathe, sphere, torus, xf } from './mesh.js';
import { tube, relax } from './skeleton.js';
import { rng } from './math.js';
import { GLASS, SNOW, spotOnTree } from './winter-tree.js';

const { sin, cos, PI, atan2, hypot } = Math, tau = 2*PI;
const red = [.91,.016,.035], wine = [.39,.006,.026], gold = [1,.57,.075], silver = [.76,.88,1];
const snow = [.92,.96,1], pine = [.018,.25,.11], iron = [.034,.045,.074], wood = [.42,.14,.046];
const lamp = [.61,.32,.065], sides = [-1,1], radius = 5.5, speed = .46;
const states = new WeakMap();

function block(m, c, x,y,z, w,h,d, mat=GLASS) {
  m.merge(box(w,h,d,c,mat),xf(x,y,z));
}
function oval(m, c, x,y,z, w,h=w,d=w, mat=GLASS, seg=3) {
  m.merge(sphere(1,seg,c,mat),xf(x,y,z,0,w,h,d));
}
function pipe(m, c, points, r) {
  tube(m,points,points.map(()=>r),5,GLASS,{colour:c});
}

// 한쪽 면은 금속, 앞면은 은은히 빛나는 금색. 위에서부터 2027의 획을 잇는다.
function year() {
  const m = new Mesh();
  block(m,wine,0,0,0,4.34,.21,.52);
  block(m,gold,0,.16,0,4.4,.06,.55);
  const two = [[0,2],[1,2],[1,1],[0,1],[0,0],[1,0]];
  [two,[[0,0],[0,2],[1,2],[1,0],[0,0]],two,[[0,2],[1,2],[.19,0]]].forEach((path,i)=>{
    for (let j=1; j<path.length; j++) {
      const [x,y]=path[j-1], [u,v]=path[j];
      const dx=(u-x)*.68, dy=(v-y)*.59;
      // 국소 y축을 획 방향으로 돌린다. 깊이 방향은 +z.
      const a=atan2(dx,dy), length=hypot(dx,dy);
      const stroke=box(.205,length+.2,.26,gold,GLASS);
      for (let k=0; k<stroke.v.length; k+=10) {
        const p=stroke.v;
        for (const t of [k,k+3]) {
          const X=p[t], Y=p[t+1]-(t===k ? .1 : 0); p[t]=X*cos(a)+Y*sin(a); p[t+1]=Y*cos(a)-X*sin(a);
        }
        if (p[k+5]>.9) { p[k+6]=.54; p[k+7]=.28; p[k+8]=.032; p[k+9]=5; }
      }
      m.merge(stroke,xf(i-1.84+x*.68,.32+y*.59,j%2*.002));
    }
  });
  return m;
}

// 비단 고리와 제비꼬리 끝단. 굽힘에 맞춰 법선을 다시 구한다.
function bow() {
  const m=new Mesh();
  for (const side of sides) {
    const band=(n,point)=>{
      const from=m.i.length;
      for (let i=0; i<=n; i++) for (let j=-1; j<=1; j++) {
        const [x,y,z]=point(i/n,j), k=m.vert([side*x,y,z],[0,0,1],j===0 ? red : [.68,.006,.019],GLASS);
        if (i && j>-1) {
          if (side>0) { m.tri(k-4,k-1,k); m.tri(k-4,k,k-3); }
          else { m.tri(k-4,k,k-1); m.tri(k-4,k-3,k); }
        }
      }
      relax(m,from,m.i.length);
    };
    band(10,(t,j)=>[.08+.84*sin(PI*t),.20*sin(PI*t)+j*(.09+.26*sin(PI*t)),.23*sin(t*tau)+.07*(1-j*j)]);
    band(6,(t,j)=>[.1+.42*t+.11*sin(5*t)+j*(.10+.1*t),-1.2*t+(!j && t===1 ? .2 : 0),.17*sin(7*t)+.39*t+.05*(1-j*j)]);
  }
  oval(m,red,0,0,.12,.19,.23,.21);
  return m;
}
function bell() {
  const m=lathe([[.01,0],[.29,0],[.29,.06],[.22,.13],[.16,.39],[.09,.46],[.01,.47]],9,gold,GLASS);
  oval(m,gold,0,-.025,0,.086); block(m,gold,0,.46,0,.055,.2,.055);
  return m;
}
function wreath(knot) {
  const m=new Mesh();
  m.merge(torus(.32,.104,14,5,pine),xf(0,0,0,0,1,1,1,PI/2));
  for(let i=0;i<8;i++) oval(m,i%2?red:gold,.32*sin(i*PI/4),.32*cos(i*PI/4),.091,.054,.054,.054,GLASS,2);
  m.merge(knot,xf(0,.29,.13,0,.29,.29,.29));
  return m;
}
function mailbox(ring) {
  const m=lathe([[.43,0],[.43,.16],[.3,.24],[.3,.49],[.4,.51],[.4,1.69],[.47,1.72],[.47,1.81],[.03,2.03]],12,red,GLASS);
  m.merge(lathe([[.48,1.78],[.47,1.87],[.27,2.02],[.001,2.09]],12,snow,SNOW),xf(0,0,0));
  for(const y of [.18,.54,1.68]) m.merge(lathe([[.412,y],[.412,y+.055]],12,gold,GLASS),xf(0,0,0));
  block(m,gold,0,1.37,.39,.59,.21,.07); block(m,iron,0,1.42,.43,.5,.1,.04);
  m.merge(ring,xf(0,.98,.4,0,.76,.76,.76));
  return m;
}
function cane() {
  const m=new Mesh(), p=[];
  for (let i=0;i<=12;i++) p.push([0,i*.155,0]);
  for(let i=1;i<=8;i++) p.push([.34*(1-cos(i*PI/8)),1.86+.34*sin(i*PI/8),0]);
  p.push([.68,1.7,0]);
  // 쪽마다 같은 단면을 공유해 굽은 부분에도 줄무늬가 끊기지 않는다.
  tube(m,p,p.map(()=>.103),7,GLASS,{colour:red});
  for (let i=0;i<p.length;i++) for(let j=0;j<=7;j++) {
    const k=(i*8+j)*10+6;
    if ((i+(j%7)/7*2)%2<1) for(let a=0;a<3;a++) m.v[k+a]=snow[a];
  }
  oval(m,red,.68,1.7,0,.103);
  return m;
}
function bench(ring) {
  const m=new Mesh();
  for (const x of [-1.03,1.03]) {
    for(const z of [-.29,.29]) block(m,iron,x,0,z,.105,z<0?1.22:.75,.105);
    block(m,iron,x,.74,0,.12,.08,.74);
  }
  for (let i=-1;i<=1;i++) block(m,wood,0,.43,.22*i,2.65,.11,.207,1);
  for(const y of [.76,1.02]) block(m,wood,0,y,-.31,2.65,.22,.1,1);
  block(m,snow,0,1.24,-.31,2.69,.062,.15,SNOW);
  m.merge(ring,xf(-.71,1.01,-.22,0,.72,.72,.72));
  return m;
}
function gifts(m,y,s) {
  for (const i of sides) {
    const h=(i>0 ? .46 : .64)*s, x=.27*i*s;
    block(m,i>0?pine:red,x,y,0,.51*s,h,.55*s);
    block(m,gold,x,y,0,.09*s,h+.012,.57*s); block(m,gold,x,y,0,.53*s,h+.012,.08*s);
  }
}
function sleigh() {
  const m=new Mesh();
  for(const i of sides) {
    const z=.49*i;
    pipe(m,gold,[[-1.54,.28,z],[-1.27,.065,z],[1.31,.065,z],[1.62,.24,z],[1.68,.53,z],[1.51,.68,z],[1.35,.56,z]],.061);
    for(const x of [-.83,.83]) block(m,gold,x,.09,z,.12,.35,.11);
    block(m,red,0,.38,z,2.56,.43,.11);
    pipe(m,gold,[[-1.38,1.66,z],[-1.18,1.51,z],[-.95,1.05,z],[-.61,.82,z],[.63,.82,z],[1.17,1.2,z],[1.41,1.08,z]],.058);
  }
  block(m,wine,0,.38,0,2.49,.22,1);
  m.merge(box(1.07,1.15,.2,red,GLASS),xf(-1,.42,0,-PI/2,1,1,1,.26));
  block(m,red,1.16,.42,0,.18,.72,1.05); gifts(m,.6,1.4);
  return m;
}
function hare(lite) {
  const m=new Mesh();
  oval(m,snow,0,.28,0,.42,.32,.58,SNOW,lite?3:4);
  oval(m,snow,0,.52,.3,.33,.31,.31,SNOW,lite?3:4);
  oval(m,snow,0,.36,-.53,.14,.14,.14,SNOW);
  for(const s of sides) {
    m.merge(sphere(1,3,snow,SNOW),xf(.15*s,.92,.22,s*PI/2,.08,.41,.104,.21));
    oval(m,red,.14*s,.56,.58,.043); oval(m,snow,.25*s,.1,.36,.14,.1,.22,SNOW);
  }
  oval(m,[1,.28,.14],0,.49,.615,.045,.031,.034);
  return m;
}

// 기관차의 진행 방향은 +x. 각 객차를 따로 궤도 접선에 맞춘다.
function train(engine) {
  const m=new Mesh(), length=engine?1.66:1.28;
  block(m,iron,0,.255,0,length,.13,.67);
  block(m,gold,0,.385,0,length,.051,.71);
  for (const side of sides) for(const x of sides) {
    const at=xf(x*length*.31,.21,side*.274,0,1,1,1,side*PI/2);
    m.merge(cyl(.16,.16,.084,8,iron),at);
    m.merge(lathe([[.129,.085],[.129,.097],[.001,.097]],8,red,GLASS),at);
    oval(m,gold,x*length*.31,.21,side*.375,.052,.052,.032,GLASS,2);
  }
  if (engine) {
    block(m,red,-.492,.43,0,.63,.61,.67);
    block(m,lamp,-.492,.708,0,.41,.26,.68,5);
    block(m,iron,-.49,1.02,0,.82,.105,.81);
    block(m,red,-.49,1.118,0,.74,.055,.75);
    const along=(x)=>xf(x,.636,0,PI/2,1,1,1,PI/2);
    m.merge(cyl(.253,.253,.96,10,red,GLASS),along(-.18));
    for (const x of [-.08,.31,.7]) m.merge(lathe([[.262,0],[.262,.046]],10,gold,GLASS),along(x));
    m.merge(cyl(.174,.174,.061,8,iron),along(.77));
    oval(m,lamp,.835,.64,0,.048,.101,.101,5);
    m.merge(lathe([[.089,.85],[.084,1.026],[.159,1.145],[.16,1.201],[.019,1.201]],8,iron),xf(.536,0,0));
    block(m,gold,.537,1.12,0,.27,.038,.28);
  } else {
    block(m,red,0,.42,0,length,.26,.7); block(m,gold,0,.658,0,length+.02,.047,.72);
    gifts(m,.51,.94);
  }
  return m;
}
function track(lite) {
  const m=new Mesh(), n=lite?48:72;
  for(const s of sides) m.merge(lathe([[radius+s*.31-.026,.025],[radius+s*.31-.026,.064],[radius+s*.31+.026,.064],[radius+s*.31+.026,.025]],n,silver,GLASS),xf(0,0,0));
  const tie=box(.135,.034,.89,wood,1);
  for(let i=0;i<n;i++) {
    const a=tau*i/n; m.merge(tie,xf(radius*sin(a),.007,radius*cos(a),a));
  }
  return m;
}

function create(R,W,lite) {
  const all=[], fixed=[], tips=[], chimneys=[], y=W.PLAZA.y;
  function batch(mesh,capacity) {
    const d=addDynamic(R,mesh,capacity); d.count=0; all.push(d); return d;
  }
  function place(mesh,bounds,poses) {
    const d=batch(mesh,poses.length);
    poses.forEach(([x,h,z,a=0,s=1],i)=>{
      fixed.push({d,x,y:y+h,z,a,s,r:bounds*s,detail:poses.length>4 && i>=3});
    });
  }
  const knot=bow(), ring=wreath(knot);
  place(year(),2.65,[[4,0,6.68]]);
  place(track(lite),6.04,[[0,0,0]]);
  place(mailbox(ring),2.2,[[-3.35,0,8.36,.23]]);
  place(bench(ring),1.95,[[-9.1,0,-1.8,1.36],[8.75,0,-2.7,-1.23]]);
  place(sleigh(),2.36,[[-6.73,0,6.45,.42]]);
  place(hare(lite),1.42,[[-5.3,0,7.54,.3,.92],[-4.65,0,7.39,-.13,.64],[6.74,0,6.21,-.4],[7.48,0,6.12,-.86,.62],[-2.1,0,-7.25,PI]]);
  place(cane(),2.43,[[-2.42,0,7.81],[6.42,0,6.83,PI],[-7.54,0,-4.38,.61],[7.54,0,-4.38,PI-.61]]);
  // 튀어나온 큰 가지 끝에만 큰 장식을 매단다. 기존 트리의 씨앗과 LOD에 공통이다.
  function tip(id,offset,scale) {
    const [x,h,z]=spotOnTree(id,1), a=atan2(x,z);
    tips.push([x,y+h,z]);
    return [x+.43*sin(a),h+offset,z+.43*cos(a),a,scale];
  }
  place(knot,1.57,[61,126,185,210,56,111,89,155,189,238].map((id,i)=>tip(id,.06,i<2?1.55:1.12)));
  place(bell(),.75,[40,59,63,96,125,157,217,131,182,53].map(id=>tip(id,-.81,1.25)));
  const groups=[[68,97,156,211,84,140],[60,77,120,183,88,153],[41,87,127,203,93,161]];
  [silver,red,gold].forEach((color,i)=>{
    const m=sphere(.37,lite?3:4,color,GLASS);
    m.merge(lathe([[.1,.34],[.1,.46],[.026,.47],[.022,.71]],6,gold,GLASS),xf(0,0,0));
    place(m,.8,groups[i].map(id=>tip(id,-.61,1)));
  });
  // models.house(7)와 동일한 굴뚝·처마 치수, 실제 생성된 집의 변환만 사용한다.
  const r=rng(7), wall=2.6+.6*r(), h=2.6+.5*r(), peak=2.4+.8*r();
  const houses=(R.realm?.protos || R.protos || []).find(p=>p.name==='house')?.src;
  for(let i=0;i<(houses?.length||0);i+=8) {
    const {p}=xf(...houses.slice(i,i+7));
    chimneys.push(p(.45*wall,h+peak*.5+1.6,-.2*wall));
    tips.push(p(0,h,wall+1),p(wall+1,h,0));
  }
  const engine=batch(train(true),1), wagon=batch(train(false),2);
  const dust=batch(sphere(1,2,[.82,.9,1],SNOW),40+9*tips.length+chimneys.length*6);
  const state={all,fixed,engine,wagon,dust,tips,chimneys,landing:1};
  states.set(R,state); return state;
}

// draw() 직전이므로 두 렌더러가 공유하는 직전 프레임의 투영 행렬을 약간 넉넉하게 쓴다.
function visible(x,y,z,r,far,P) {
  const w=vp[3]*x+vp[7]*y+vp[11]*z+vp[15];
  if (!vp[3] && !vp[7] && !vp[11]) return (x-P.x)**2+(z-P.z)**2 < (far+r)**2;
  if (w < -r || w > far+r) return false;
  for(let i=0;i<2;i++) {
    const c=vp[i]*x+vp[i+4]*y+vp[i+8]*z+vp[i+12];
    if(Math.abs(c)>w+r*extent[i]) return false;
  }
  return true;
}
const extent=new Float32Array(2);
function put(d,x,y,z,a,s) {
  const k=8*d.count++, b=d.arr;
  b[k]=x; b[k+1]=y; b[k+2]=z; b[k+3]=a; b[k+4]=b[k+5]=b[k+6]=s; b[k+7]=.5;
}
export function festivalDecor(R,W,P,time,dt,active,lite,cam) {
  let state=states.get(R);
  if (state) for(const d of state.all) d.count=0;
  if (!active) {
    if (state) { state.ground=undefined; state.landing=1; }
    return;
  }
  state ??= create(R,W,lite);
  for(let i=0;i<2;i++) extent[i]=hypot(1,vp[i],vp[i+4],vp[i+8]);
  const far=lite?38:54, y=W.PLAZA.y;
  for(const o of state.fixed) {
    if (lite && o.detail) continue;
    if (visible(o.x,o.y,o.z,o.r,far,P)) put(o.d,o.x,o.y,o.z,o.a,o.s);
  }
  const puff=(x,h,z,s)=>{
    if(s>.004 && visible(x,h,z,s,far,P)) put(state.dust,x,h,z,0,s);
  };
  const angle=time*speed;
  for(let i=0;i<(lite?2:3);i++) {
    const a=angle-(i===0?0:i===1 ? .30 : .56), x=radius*sin(a), z=radius*cos(a);
    if(visible(x,y+.55,z,1.15,far,P)) put(i?state.wagon:state.engine,x,y,z,a,1);
  }
  // 생성 순간의 굴뚝 위치를 역산한다. 객차와 같이 끌려가지 않는 연기.
  for(let i=0;i<(lite?4:7);i++) {
    const t=((time*6)%1+i)/7, a=angle-speed*t*7/6;
    puff(radius*sin(a)+.536*cos(a)+.36*t*t,y+1.22+1.45*t,radius*cos(a)-.536*sin(a),(.065+.2*t)*(1-t**4));
  }
  for(const [x,h,z] of state.chimneys) {
    if (!visible(x,h+2,z,3,far,P)) continue;
    const n=lite?3:6;
    for(let i=0;i<n;i++) {
      const t=((time*1.33+Math.abs(x))%1+i)/n;
      puff(x+1.65*t*t+.13*sin(8*t+z),h+.11+4*t,z+.31*t*sin(time+t),(.13+.43*t)*(1-t**5));
    }
  }
  // 가지와 처마가 번갈아 눈을 턴다. 낙하가 끝나면 남는 인스턴스가 없다.
  for(let i=0;i<state.tips.length;i++) {
    const t=(time+8.7852*i)%23;
    if (t>1.36) continue;
    const [x,h,z]=state.tips[i];
    for(let j=0;j<(lite?4:9);j++) {
      const age=t-.028*j, height=h-8.9*age*age;
      if(age>0 && age<1.12 && height>y) puff(x+age*.58*cos(j*2.4),height,z+age*.58*sin(j*2.4),(.04+.026*(j%3))*(1-age*.88));
    }
  }
  if (P.travel || P.out) { state.ground=undefined; state.landing=1; return; }
  const head=(P.lamb?R.lambs:R.rabbits)?.[0]?.head?.arr, s=head?.[4] || 1, yaw=head?.[3] ?? P.ry ?? 0;
  // 정면에서 불투명한 겨울 입김이 코와 눈을 가리지 않게 옆모습에서만 서서히 키운다.
  let breath=1;
  if(P.lamb && head && cam){
    const dx=cam.x-head[0],dz=cam.z-head[2];
    const facing=(dx*sin(yaw)+dz*cos(yaw))/Math.max(.001,hypot(dx,dz));
    breath=Math.max(0,Math.min(1,(.76-facing)*4));
  }
  for(let i=0;breath>0 && i<(lite?2:4);i++) {
    const t=time%2.48-i*.078;
    if(t<0 || t>.87) continue;
    const d=(.42+.74*t)*s;
    puff((head?.[0]??P.x)+d*sin(yaw)+t*t*.2,(head?.[1]??P.y+s)+(.36*t-(P.lamb?.082:.035))*s,(head?.[2]??P.z)+d*cos(yaw),s*breath*(.038+.12*t)*(1-t**3));
  }
  if (P.ground && state.ground===false) {
    state.landing=0; state.x=P.x; state.y=P.y; state.z=P.z;
  }
  state.ground=P.ground;
  const t=state.landing;
  if (t<1) {
    state.landing+=dt*1.95;
    for(let i=0;i<(lite?7:14);i++) {
      const d=(.21+t*(.64+.17*(i%3)))*s;
      puff(state.x+d*sin(i*2.4),state.y+.054+t*(1-t)*(.7+.25*(i%4)),state.z+d*cos(i*2.4),.084*(1-t));
    }
  }
}
