import { Mesh, xf, box, sphere, lathe, torus } from './mesh.js';
import { PITCH } from './omok-view.js';

const gold=[.87,.61,.23], walnut=[.42,.19,.077];
// 같은 중심을 가진 둥근 사각 단면들을 연결해 턱과 황동 테두리를 깎는다.
export function omokBoard() {
  const m=new Mesh();
  m.merge(box(90,.05,90,[0,0,0],5),xf(0,-.46,0));
  function rim(r,y) {
    const out=[];
    for(let k=0;k<4;k++) for(let i=0;i<=10;i++) {
      const a=k*Math.PI/2+i*Math.PI/20;
      out.push([(k===0||k===3?4.14:-4.14)+r*Math.cos(a),y,(k<2?4.14:-4.14)+r*Math.sin(a)]);
    }
    return out;
  }
  let base=rim(.22,-.408);
  for(const [radius,y,col,mat] of [[.31,-.33,walnut,3],[.31,-.235,walnut,3],[.32,-.22,gold,2],
    [.32,-.17,gold,2],[.31,-.155,gold,2],[.31,-.083,[.71,.36,.14],3],[.23,0,[.87,.55,.26],3]]) {
    const top=rim(radius,y);
    base.forEach(([x,h,z],i)=>{
      const j=(i+1)%base.length, dx=base[j][0]-x,dz=base[j][2]-z;
      const n=[dz,(dx*(top[i][2]-z)-dz*(top[i][0]-x))/(y-h),-dx];
      const [a,b,c,d]=[base[i],base[j],top[j],top[i]].map(p=>m.vert(p,n,col,mat));
      m.tri(a,c,b); m.tri(a,d,c);
    });
    base=top;
  }
  const face=p=>m.vert(p,[0,1,0],gold,10), center=face([0,0,0]), edge=base.map(face);
  edge.forEach((v,i)=>m.tri(center,edge[(i+1)%edge.length],v));
  return m;
}
export function omokStone(color) {
  const m=new Mesh(), r=PITCH*.44;
  m.merge(sphere(1,13,color===1?[.048,.056,.084]:[.965,.94,.866],10+color),xf(0,.097,0,0,r,.096,r));
  return m;
}
export function bowl(color) {
  const m=lathe([[.01,0],[.42,0],[.62,.16],[.67,.36],[.59,.51],[.53,.5],[.5,.38],[0,.38]],48,walnut,3);
  m.merge(torus(.575,.028,48,8,gold,2),xf(0,.51,0));
  const stone=omokStone(color);
  for(let i=0;i<7;i++) {
    const a=i*Math.PI/3, r=i===6?0:.335;
    m.merge(stone,xf(r*Math.cos(a),i===6?.49:.39,r*Math.sin(a),a,.68,.68,.68,.29));
  }
  return m;
}
export function tableModels() {
  return {board:omokBoard(),black:omokStone(1),white:omokStone(2),ink:bowl(1),ivory:bowl(2),
    glow:torus(.605,.036,48,8,[.99,.88,.47],6),shadow:box(1.4,.001,1.4,[0,0,0],7)};
}
