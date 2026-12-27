import { Mesh, xf, box, sphere, lathe, torus } from './mesh.js';
import { rabbitBody, rabbitEar, rabbitHead, rabbitLeg } from './rabbit.js';
import { rabbitScale } from './growth.js';
import { PITCH, pitchFor } from './omok-view.js';

// 공용 렌더러의 기본 15줄 셰이더 대신 포인트 판만 19줄·화점 9개로 새긴다.
export const pointSurface={shade:`
  if(m==10){
    vec2 p=P.xz, grid=abs(p)/view.w;
    vec2 d=abs(grid-round(grid));
    float px=fwidth(grid.x), line=min(d.x,d.y);
    float ink=(1.-smoothstep(0.,max(.035,px*1.4),line))
              *(1.-smoothstep(9.,9.+px,max(grid.x,grid.y)));
    float star=length(min(grid,abs(grid-6.)));
    ink=max(ink,1.-smoothstep(.085,.085+px,star));
    float g=p.y+.017*sin(3.*p.x+sin(5.*p.y))+.06*sin(1.3*p.x+2.*p.y);
    c=mix(vec3(1.,.831,.548),vec3(.878,.577,.288),clamp(.48+.075*p.y+.034*p.x,0.,1.));
    c+=.023*sin(47.*g)+.014*sin(153.*g)+.024*sin(12.*g)+.035*noise;
    c-=.078*smoothstep(4.,4.37,max(abs(p.x),abs(p.y)));
    c=mix(c,vec3(.235,.117,.074),ink);
    frag=vec4(c*(.61+.39*vis),1.);return;
  }`};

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
export function omokStone(color,size=15) {
  const m=new Mesh(), pitch=pitchFor(size), r=pitch*.44, scale=pitch/PITCH;
  m.merge(sphere(1,13,color===1?[.048,.056,.084]:[.965,.94,.866],10+color),xf(0,.097*scale,0,0,r,.096*scale,r));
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
// 위에서 보아도 얼굴과 두 귀가 나뉘도록 앉은 몸 위에서 머리를 들고 앞발을 뻗는다.
function pointRabbit() {
  const bunny=new Mesh(),paw=new Mesh(),ear=rabbitEar(true),front=rabbitLeg(false,true),back=rabbitLeg(true,true);
  bunny.merge(rabbitBody(true),xf(0,0,0,0,1.1,.9,.75));
  bunny.merge(rabbitHead(true),xf(0,.93,.23,0,1.42,1.32,1.2,-.87));
  for(const side of [-1,1]) {
    bunny.merge(ear,xf(.13*side,1.04,.066,-.65*side,1.34,1.29,1,-1.23));
    bunny.merge(back,xf(.32*side,.38,-.08,.23*side));
    (side===1?paw:bunny).merge(front,xf(.28*side,.56,.29,.15*side,1.24,.92,1,-.86));
  }
  return {bunny,paw};
}
export function pointPlayers(withRabbit=true) {
  const cushion=color=>{
    const m=new Mesh();
    m.merge(sphere(1,16,color),xf(0,.058,0,0,.86,.088,.56));
    m.merge(torus(1,.026,48,8,gold,2),xf(0,.101,0,0,.78,.74,.51));
    return m;
  };
  return {...(withRabbit?pointRabbit():{}),darkSeat:cushion([.135,.155,.25]),lightSeat:cushion([.99,.81,.54])};
}

export function pointSeat(near,look,{room,sin,cos},reach=0) {
  const scale=1.48*room*rabbitScale(look,0),y=-.41+.135*scale;
  const distance=4.54+.67*scale+(near?(y+scale)*cos/sin:0)-.045*reach;
  return [0,y,near?distance:-distance,near?Math.PI:0,scale,look];
}

export function tableModels(size=15) {
  return {board:omokBoard(),black:omokStone(1,size),white:omokStone(2,size),ink:bowl(1),ivory:bowl(2),
    glow:torus(.605,.036,48,8,[.99,.88,.47],6),shadow:box(1.4,.001,1.4,[0,0,0],7)};
}
