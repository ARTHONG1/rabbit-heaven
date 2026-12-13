import { PLAN, PORTAL } from './lodge-world.js';
import { Piece, furniture, walnut, oak, dark, stone, ink, gold, linen, pine, clay, glow, plaster, sky, shade, sides, tau } from './lodge-decor.js';
import { rng } from './math.js';

// 방의 양끝은 ±21. 유리 바닥 아래는 따로 렌더하므로 받침판까지 네 조각으로 분리한다.
function floor(m) {
  const rand = rng(891);
  for(const [left,right,near,far] of [[-18,18,-21,6],[-18,18,12,21],[-18,-4,6,12],[4,18,6,12]]) {
    m.block(dark,(left+right)/2,-.28,(near+far)/2,right-left,.24,far-near);
    for(let z=near;z<far;z+=.75) {
      let x=left;
      while(x<right) {
        const width=Math.min(right-x,x===left ? 1+rand()*5 : 5+rand()*2);
        if(width>.018) m.block(shade(oak,.8+rand()*.26),x+width/2,-.05,z+.375,width-.014,.05,.736);
        x+=width;
      }
    }
  }
  for(const s of sides) {
    for(const [c,r,w,h] of [[walnut,.21,.42,.017],[gold,.075,.15,.035],[gold,.38,.027,.026]]) {
      m.block(c,0,-.24,9+s*(3+r),8+2*r+w,.24+h,w);
      m.block(c,s*(4+r),-.24,9,w,.24+h,6+2*r-w);
    }
    m.block(gold,0,-.085,9+s,8,.095,.052);
  }
  for(const x of [-2,0,2]) {
    m.block(gold,x,-.09,9,.052,.096,6);
    for(const z of [6,8,10,12]) m.disc(gold,x,.01,z,.102,.036);
  }
  // 짙은 비취색 직조 러그와 이중 테두리
  for(const [i,c] of [dark,clay,linen,pine].entries()) m.block(c,0,.012+i*.011,-5,13.65-i*.25,.011,10-i*.25);
  for(const s of sides) {
    for(let i=-11;i<=11;i++) m.block(i%2 ? clay:linen,i*.54,.056,-5+s*4.24,.16,.009,.16,tau/8);
    for(let i=-20;i<=20;i++) m.block(linen,i*.32,.012,-5+s*5.076,.14,.013,.18);
  }
  for(const r of [2.56,2.69]) m.ring([.68,.48,.23,23],0,.055,-5,r,.019);
}

function shell(m) {
  m.block(plaster,0,10,0,36.6,.26,42.6);
  m.block(plaster,0,0,-21.15,36,10,.3);
  m.block(walnut,0,6.7,21.15,5,3.3,.3);
  for(const s of sides) {
    m.block(plaster,s*10.25,0,21.15,15.5,10,.3);
    m.block(plaster,s*18.15,0,0,.3,10,42);
    m.block(walnut,s*2.73,0,20.79,.46,7.1,.52);
    m.block(gold,s*2.53,0,20.5,.069,6.8,.068);
    for(const [c,y,h,d] of [[walnut,0,.58,.38],[gold,.57,.05,.39],[walnut,8.91,.57,.5],[glow,9.48,.09,.53],[oak,9.58,.42,.83]]) {
      m.block(c,s*(18-d/2),y,0,d,h,42);
      if(s<0) continue;
      m.block(c,0,y,-21+d/2,36-d*2,h,d);
      if(y>0.6) m.block(c,0,y,21-d/2,36-d*2,h,d);
      else for(const side of sides) m.block(c,side*10.31,y,21-d/2,14.68,h,d);
    }
    for(const z of [-10,0,10]) {
      m.block(walnut,s*17.77,0,z,.46,9,.64);
      m.block(gold,s*17.526,.65,z,.042,8.26,.08);
    }
  }
  m.block(walnut,0,6.69,20.78,6.3,.54,.56);
  m.block(gold,0,6.7,20.47,5.1,.072,.076);
  // 정원 쪽 하늘을 남겨 두고 황동과 빛의 고리로 문턱을 표시한다.
  for (const [c,r,t] of [[gold,2.42,.11],[glow,2.26,.075],[sky,2.12,.028]])
    m.ring(c,PORTAL.x,2.15,PORTAL.z,r,t,tau/4);
  // 우물 천장과 샴페인 골드 매입 조명
  for(const x of [-12,-6,0,6,12]) {
    m.block(oak,x,9.62,0,.38,.38,41);
    m.block(gold,x,9.6,0,.052,.025,41);
  }
  for(let z=-15;z<=15;z+=5) {
    m.block(walnut,0,9.38,z,35.6,.61,.46);
    m.block(oak,0,9.32,z,35.6,.08,.6);
    for(const x of [-15,-9,-3,3,9,15]) {
      m.disc(gold,x,9.865,z+2.5,.31,.135); m.disc(glow,x,9.84,z+2.5,.238,.033);
    }
  }
}

// 세로로 긴 창: 푸른 상부에서 따뜻한 수평선으로 이어지는 빛과 주름 커튼.
function windowBay(m) {
  m.block(walnut,0,.91,.09,8.1,7.6,.21);
  const a=m.count;
  for(const [x,y] of [[-3.8,1.16],[3.8,1.16],[3.8,8.28],[-3.8,8.28]])
    m.vert([x,y,.21],[0,0,1],y>3?sky:[1,.923,.763],25);
  m.tri(a,a+1,a+2); m.tri(a,a+2,a+3);
  for(let i=-2;i<=2;i++) m.block(walnut,i*1.28,1.13,.247,.078,7.21,.114);
  for(const y of [2.69,6.81]) m.block(walnut,0,y,.27,7.7,.121,.116);
  m.block(stone,0,.84,.27,8.39,.215,.58);
  m.block(gold,0,8.59,.38,9,.09,.1);
  for(const s of sides) for(let i=0;i<6;i++) {
    const x=s*(3.27+i*.18);
    m.disc(shade(linen,i%2?.78:.96),x,.38,.39,.17,8.19,.13);
    m.disc(gold,x,3.07,.39,.167,.18);
  }
}

function suiteWall(m,name) {
  if(name==='divider') {
    m.block(walnut,0,0,0,.5,10,11);
    for(const s of sides) for(let i=-2;i<=2;i++) {
      m.block(oak,s*.265,.63,i*2.1,.054,8.28,1.95);
      m.block(walnut,s*.297,.73,i*2.1,.027,8.08,1.77);
    }
  } else if(name==='wing') {
    m.block(walnut,0,0,0,2.2,10,.5);
    for(const s of sides) {
      m.block(oak,0,.47,s*.26,1.91,8.49,.083);
      m.block(pine,0,.61,s*.31,1.69,8.21,.041);
      m.block(gold,0,3.26,s*.41,.41,2.11,.19);
      m.disc(glow,0,3.57,s*.56,.205,1.51);
    }
  } else {
    m.block(walnut,0,6,0,5.11,4,.5); m.block(gold,0,5.98,0,5.2,.14,.58);
    m.ring(gold,0,7.62,.29,.88,.054,tau/4);
    m.orb(glow,0,7.62,.3,.46,.46,.069);
  }
}
function library(m) {
  const rand=rng(158);
  m.block(dark,0,0,-.47,4,7.5,.33);
  for(const s of sides) m.block(walnut,1.91*s,0,0,.18,7.51,1.26);
  for(let i=0;i<=6;i++) {
    const y=.24+i*1.18;
    m.block(oak,0,y,0,3.68,.14,1.24);
    m.block(gold,0,y+.08,.63,3.68,.036,.037);
    if(i===6) break;
    for(let j=-6;j<=6;j++) {
      const c=[pine,clay,stone,ink,oak][Math.floor(rand()*5)], h=.51+.5*rand();
      m.block(c,j*.264,y+.14,.05,.25,h,.63);
      m.block(gold,j*.264,y+h,.375,.19,.029,.02);
    }
  }
}
function hearth(m) {
  m.block(ink,0,0,-.46,7.74,10,1.23);
  m.block(stone,0,0,.25,8,.39,1.64);
  for(const s of sides) {
    m.block(stone,3.12*s,.39,.47,1.1,2.56,.87);
    m.block(gold,s*2.56,.39,.88,.075,2.63,.12);
    for(let i=0;i<6;i++) m.block(oak,s*(2.75+.19*i),3.39,.21,.124,6.61,.22);
  }
  m.block(gold,0,2.88,.52,7.81,.16,.99);
  m.block(stone,0,3,.41,8,.42,1.24);
  m.block(glow,0,2.8,.47,5.11,.09,.19);
  for(let i=-6;i<=6;i++) {
    const h=.34+.34*Math.cos(8*i)**2;
    m.orb([1,.245,.055,25],i*.34,.63,.47,.26,h,.17);
    m.orb(glow,i*.34,.59,.62,.135,h*.6,.096);
  }
  // 초승달과 별이 새겨진 황동 천구의
  const y=6.22;
  for(const r of [2.16,2.37]) m.ring(gold,0,y,.34,r,.039,tau/4);
  m.orb(glow,0,y,.32,1.73,1.73,.105);
  m.orb(ink,.55,y+.36,.48,1.42,1.42,.122);
  for(let i=0;i<12;i++) {
    const a=i*tau/12; m.orb(gold,2.27*Math.cos(a),y+2.27*Math.sin(a),.35,.09);
  }
  for(const [x,v,r] of [[.55,.36,.41],[1.25,.03,.21],[.14,1,.16]]) {
    m.orb(glow,x,y+v,.614,r,.062,.032); m.orb(glow,x,y+v,.615,.061,r*1.36,.032);
  }
}
function pendant(m) {
  m.disc(gold,0,9.18,0,.62,.22);
  for(const [r,y] of [[2.23,6.79],[1.44,6.15]]) {
    m.ring(gold,0,y,0,r,.097); m.ring(glow,0,y-.094,0,r,.055);
    for(let i=0;i<8;i++) {
      const a=i*tau/8,x=r*Math.sin(a),z=r*Math.cos(a);
      m.disc(gold,x,y,z,.022,9.99-y);
      m.orb(glow,x,y-.16,z,.207);
    }
  }
  m.disc(gold,0,6.92,0,.04,2.32); m.orb(glow,0,6.55,0,.56);
}

export function buildLodge(quality=1) {
  const groups=new Map(), rand=rng(571);
  function add(name,build,x=0,z=0,ry=0,s=1) {
    if(!groups.has(name)) {
      const mesh=new Piece(quality);
      build(mesh,name);
      groups.set(name,{mesh,list:[]});
    }
    groups.get(name).list.push(x,0,z,ry,s,1,s,rand());
  }
  add('floor',floor); add('shell',shell);
  for(const s of sides) {
    for(const z of [-15.5,-5,5,15.5]) if(s<0 || z!==5) add('window',windowBay,s*18,z,-s*tau/4);
    add('window',windowBay,s*13.25,-21,0,.93);
    add('window',windowBay,s*9.6,21,tau/2);
  }
  for(const [x,z,s] of [[0,-5,1],[0,10,1],[-12,5,.61],[12,5,.61],[-13.25,-15,.55],[13.25,-15,.55]]) add('pendant',pendant,x,z,0,s);
  const special={hearth,books:library,divider:suiteWall,wing:suiteWall,lintel:suiteWall};
  for(const [name,x,z,ry] of PLAN) add(name,special[name] || furniture,x,z,ry);
  return Array.from(groups,([name,g])=>({name:'lodge-'+name,mesh:g.mesh,inst:new Float32Array(g.list),shadow:false}));
}
