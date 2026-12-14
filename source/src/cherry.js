import { Mesh } from './mesh.js';
import { rng } from './math.js';

// Keep the world builder's transforms, seeds and collision proxies; only swap the draw mesh.
export function cherryLevels(protos) {
  return protos.flatMap(p => {
    const id = /^tree([012])$/.exec(p.name);
    if (!id) return p;
    return [0,1,2].map(lod => ({ ...p, lod, shadow: p.shadow && lod === 1,
      mesh: grow(11 + 13 * Number(id[1]), lod) }));
  });
}
export function cherryLod(d2, quality) {
  return d2 < (10 + 10*quality)**2 ? 0 : d2 < (26 + 26*quality)**2 ? 1 : 2;
}

const {cos,sin,PI} = Math, golden = PI*(3-Math.sqrt(5));
const add = (a,b,t=1) => a.map((v,i)=>v+b[i]*t);
const sub = (a,b) => add(a,b,-1);
const mix = (a,b,t) => add(a,sub(b,a),t);
const unit = a => { const d=Math.hypot(...a)||1; return a.map(v=>v/d); };
const cross = ([x,y,z],[u,v,w]) => [y*w-z*v,z*u-x*w,x*v-y*u];
const up = [0,1,0], polar = (a,y=0) => [cos(a),y,sin(a)];
function side(d,a) {
  const u=unit(cross(d,Math.abs(d[1])>.9?[1,0,0]:up)), v=cross(d,u);
  return u.map((x,i)=>x*cos(a)+v[i]*sin(a));
}

function grow(seed,lod) {
  const m = new Mesh(), R = rng(seed), h=6+3*R();
  const near=lod===0, far=lod===2;
  const wood=[.26,.135,.11];
  function tube(points,radii,sides) {
    let u;
    for (let j=0;j<points.length;j++) {
      const d=unit(sub(points[j+1]||points[j],points[j-1]||points[j]));
      u=u ? unit(cross(cross(d,u),d)) : side(d,0);
      const v=cross(d,u), start=m.count;
      for (let k=0;k<sides;k++) {
        const a=k*2*PI/sides;
        const n=u.map((x,i)=>x*cos(a)+v[i]*sin(a));
        m.vert(add(points[j],n,radii[j]*(1+.064*sin(a*5+j*.6))),n,wood,29);
        if(j) {
          const b=start+k, c=start+(k+1)%sides;
          m.tri(b-sides,c-sides,b); m.tri(b,c-sides,c);
        }
      }
    }
  }
  function spray(base,d,size,light,r) {
    const w=side(d,2*PI*r()), n=unit(cross(w,d)), q=m.count;
    const u=Math.floor(2*r())*.5, v=Math.floor(2*r())*.5;
    for(const k of [0,1,3,2]) {
      const t=k>>1, b=k&1;
      m.vert(add(add(base,d,t*size),w,(b-.5)*size),n,[u+.004+.492*b,v+.496-.492*t,light],28);
    }
    m.tri(q,q+1,q+2); m.tri(q,q+2,q+3);
  }
  const trunk=[[0,0,0],[0,.56,0],[-.08,.26*h,.04],[.09,.42*h,.09],[-.13,.59*h,.04],[.05,.74*h,-.12],[-.07,.89*h,0],[0,h,0]];
  tube(trunk,[.42,.31,.265,.243,.215,.17,.122,.052],near?15:far?5:8);
  if (near) for(let j=0;j<7;j++) {
    const d=polar(j*.898);
    tube([add(trunk[1],d,.15),add([0,.25,0],d,.36),add([0,-.08,0],d,.78+.16*sin(j))],[.13,.12,.013],6);
  }
  for(let i=0;i<14;i++) {
    // Mirror models.tree's golden-angle canopy envelopes, independently of detail RNG.
    const t=i/14, a=i*golden, rad=2.4*sin(PI*(.25+.7*t));
    const center=[cos(a)*rad,h*(.55+.55*t),sin(a)*rad];
    const s=1.7*(1.1-.5*t)*(.8+.4*R());
    const tint=.88+.14*R()+.06*R(); R(); // original lobe yaw
    const root=trunk[2+Math.floor(t*5)];
    const bend=add(add(mix(root,center,.47),polar(a+PI/2),.28*sin(i*7+seed)),up,-.28);
    const fork=add(mix(bend,center,.53),up,.11);
    const thickness=.145-.063*t;
    if(far) tube([root,bend,center],[thickness,.081,.026],3);
    else tube([root,bend,fork,center],[thickness,thickness*.76,.06,.026],near?7:4);
    const count=near?8:far?6:5;
    for(let j=0;j<count;j++) {
      const r=rng(seed*973+i*51+j), ang=a+j*golden;
      const dir=unit(polar(ang,.76*sin(j*2.2+i)+.18));
      const start=j%3===0?fork:center;
      const tip=add(center,dir,s*(.49+.23*r()));
      const elbow=add(mix(start,tip,.56),up,s*(r()-.35)*.33);
      if(far) {
        spray(add(center,dir,-.55*s),dir,1.78*s,tint*(.81+.27*r()),r);
        continue;
      }
      if(near) tube([start,elbow,tip],[.044,.024,.007],4);
      else tube([start,tip],[.035,.009],3);
      for(let k=0;k<(near?6:3);k++) {
        const f=.13+.86*r();
        const base=near?(f<.5?mix(start,elbow,f*2):mix(elbow,tip,2*f-1)):mix(start,tip,f);
        const d=unit(add(dir,polar(r()*PI*2,2*r()-1),1.5));
        const light=tint*(.72+.34*r()+.09*d[1]+.12*t);
        spray(base,d,s*(near?.39+.27*r():.72+.32*r()),light,r);
      }
    }
  }
  return m;
}

// 천국도 전용. 1m 격자에 접지 음영을 한 번만 굽고 두 렌더러의 지형 정점에 복사한다.
export function contactField(protos, { n, half, res }) {
  const field = new Uint8Array(n*n);
  const radii = { house:5.6, fountain:6.5, lantern:1.6, tree:3.5, pine:3.2, bush:1.9, rockB:1.7, rockS:1.6, edge:1.8, fence:1.6, pedestal:2.5 };
  for (const {name,inst} of protos) {
    const radius = radii[name.replace(/\d+$/, '')];
    if (!radius) continue;
    for (let k=0;k<inst.length;k+=8) {
      const x=(inst[k]+half)/res, z=(inst[k+2]+half)/res, r=Math.max(1.25,radius*inst[k+4]/res);
      for (let j=Math.max(0,Math.ceil(z-r)); j<=Math.min(n-1,z+r); j++) {
        for (let i=Math.max(0,Math.ceil(x-r)); i<=Math.min(n-1,x+r); i++) {
          const d=((i-x)**2+(j-z)**2)/(r*r);
          if (d<1) field[j*n+i]=Math.max(field[j*n+i],Math.round(255*(1-d)**2));
        }
      }
    }
  }
  return field;
}
