import { PLAN, LOUNGE, ENTRY, GLASS, PORTAL, groundY } from './lodge-world.js';
import { Piece, furniture, walnut, oak, dark, stone, ink, gold, linen, pine, clay, glow, plaster, sky, shade, sides, tau, steel, tile, rug } from './lodge-decor.js';
import { rng } from './math.js';

// 바닥과 지하 전망 사이에는 가림판을 두지 않는다. 네 구역 모두 모듈 타일로 마감.
function floor(m) {
  const {z,rx,rz}=GLASS, rand=rng(891);
  for(const [l,r,a,b] of [[-18,18,-21,z-rz],[-18,18,z+rz,21],[-18,-rx,z-rz,z+rz],[rx,18,z-rz,z+rz]]) {
    m.block(steel,(l+r)/2,-.22,(a+b)/2,r-l,.207,b-a);
    for(let x=l;x<r;x+=3) for(let k=a;k<b;k+=2)
      m.block(shade(tile,.96+rand()*.08),x+1.5,-.02,k+1,2.982,.02,1.984);
  }
  for(const s of sides) {
    for(const [c,o,w,h] of [[ink,.23,.46,.014],[steel,.16,.32,.023],[sky,.34,.04,.024],[stone,.43,.045,.019]]) {
      m.block(c,0,-.21,z+s*(rz+o),rx*2+2*o+w,.21+h,w);
      m.block(c,s*(rx+o),-.21,z,w,.21+h,rz*2+2*o-w);
    }
    for(let i=-5;i<=5;i++) m.disc(ink,i,.023,z+s*(rz+.18),.036,.009);
  }
  // 반사면 아래의 얇은 이중 지지대와 스테인리스 접합부
  for(const x of [-3,0,3]) {
    m.block(ink,x,-.17,z,.084,.16,rz*2);
    m.block(steel,x,-.01,z,.039,.018,rz*2);
  }
  m.block(ink,0,-.18,z,rx*2,.17,.085);
  m.block(steel,0,-.01,z,rx*2,.019,.038);
  for(const x of [-3,0,3]) {
    m.disc(steel,x,.009,z,.119,.018); m.disc(ink,x,.027,z,.044,.008);
  }
}

// 유리 아래로 내려다보이는 원형 수용층. 안쪽은 비워 기존 지옥도 전망을 남긴다.
function gallery(m) {
  const concrete=[.205,.218,.23,26], iron=[.084,.102,.119,24];
  for(let j=0;j<32;j++) {
    const a=j*tau/32;
    const panel=(c,r,y,w,h,d)=>m.block(c,r*Math.sin(a),y,r*Math.cos(a),w,h,d,a);
    panel(concrete,5.1,-5.22,1.36,.29,3.58);
    panel(iron,6.84,-5.1,1.43,5,.3);
    panel(iron,3.45,-4.98,.081,1.52,.081);
    panel(steel,3.45,-3.51,.704,.085,.095);
    panel([.78,.218,.053,25],3.31,-5.13,.679,.072,.067);
    if(j%4===0) {
      panel(steel,6.56,-5,.27,4.91,.31);
      panel(glow,6.38,-2.18,.88,.108,.14);
    }
    if(j%4===2) {
      panel(iron,5.17,-4.94,1.49,.32,2.76);
      panel(rug,5.17,-4.62,1.4,.21,2.68);
      panel(linen,6.06,-4.41,1.01,.19,.57);
      panel(pine,4.67,-4.41,1.42,.16,1.68);
    }
  }
}
function carpet(m) {
  for(const [i,c] of [shade(rug,.6),linen,rug].entries())
    m.cushion(c,0,.008+i*.017,0,12.3-i*.19,.019,13.4-i*.19,.008);
  for(const s of sides) for(let i=0;i<3;i++)
    m.block(shade(linen,.8),0,.061,s*(5.87+i*.13),11.4,.003,.036);
}

function entry(m) {
  const {start,width,tread,rise,count}=ENTRY;
  for(let i=0;i<count;i++) {
    const z=start+i*tread, d=i===count-1?21-z:tread, h=(i+1)*rise;
    m.block(walnut,0,0,z+d/2,width,h-.063,d);
    m.block(stone,0,h-.063,z+d/2-.018,width,.063,d+.036);
    m.block(glow,0,h-.105,z-.015,width-.18,.028,.025);
    m.block(steel,0,h,z+.078,width-.12,.005,.038);
  }
  // 고리를 카메라 뒤 문틀에 붙여 입장할 때 화면을 가리지 않는다.
  for(const [c,r,t] of [[steel,2.5,.11],[sky,2.32,.078],[glow,2.19,.027]])
    m.ring(c,PORTAL.x,groundY(0,PORTAL.z)+2.18,20.83,r,t,tau/4);
  for(const s of sides) {
    m.block(ink,s*3,0,20.65,.51,7.54,.69);
    m.block(sky,s*2.77,.72,20.28,.052,6.15,.065);
  }
  m.block(ink,0,7,20.65,5.6,.54,.69);
}
function rail(m) {
  m.block(steel,0,0,0,.17,.21,7);
  for(let i=0;i<15;i++) m.block(steel,0,.2,-3.4+i*.486,.046,1.83,.046);
  m.block(steel,0,1.97,0,.09,.084,7);
  m.cushion(oak,0,2.04,0,.2,.116,7,.054);
}

function shell(m) {
  m.block(plaster,0,10,0,36.6,.26,42.6);
  m.block(dark,0,0,-21.15,36,10,.3);
  for(let i=0;i<18;i++) {
    const x=i*2-17;
    m.block(shade(oak,.93+.05*Math.cos(i*3)),x,.21,-20.959,1.981,8,.079);
    m.block(walnut,x,5.76,-20.81,2,.24,.31);
    m.block(glow,x,5.705,-20.72,2,.06,.096);
    m.block(oak,x,6.006,-20.82,1.98,2.17,.33);
  }
  // 침대 옆 간접등은 모서리 너머 운동 공간까지 이어진다.
  m.block(oak,17.71,5.77,-10.9,.37,2.4,19.59);
  m.block(glow,17.59,5.71,-10.9,.087,.073,19.59);
  m.block(ink,0,7.4,21.15,6,2.6,.3);
  for(const s of sides) {
    m.block(walnut,s*10.5,0,21.15,15,10,.3);
    m.block(dark,s*18.15,0,0,.3,10,42);
    for(let j=0;j<14;j++) {
      const z=j*3-19.5;
      m.block(j%3?oak:shade(oak,.94),s*17.95,.24,z,.095,7.98,2.975);
      m.block(steel,s*17.91,0,z,.18,.24,3);
    }
    for(let j=0;j<5;j++) m.block(oak,s*(4.5+j*3),.2,20.96,2.97,8,.08);
    for(const [c,y,h,d] of [[ink,8.19,.29,.23],[glow,8.49,.135,.28],[plaster,8.63,1.36,.51]]) {
      m.block(c,s*(18-d/2),y,0,d,h,42);
      m.block(c,0,y,s*(21-d/2),36-2*d,h,d);
    }
  }
  // 얇은 몰딩 안쪽의 큰 확산광 패널. 내장 조명만 두고 시야를 비운다.
  for(const x of [-12,0,12]) for(const z of [-15,-5,5,15]) {
    m.block(steel,x,9.86,z,9.97,.14,7.96);
    m.block(plaster,x,9.83,z,9.83,.04,7.82);
    for(const s of sides) m.block([.89,.938,.907,25],x+s*2.32,9.79,z,4.57,.05,7.28);
  }
  for(const s of sides) for(const x of [6,16.65]) {
    m.block(ink,s*x,9.81,0,.32,.19,40.8);
    for(let i=-6;i<=6;i++) m.disc(glow,s*x,9.765,i*3,.115,.05);
  }
}

// 홈을 낸 패널, 반투명 유리처럼 빛나는 세로 띠와 선반장.
function inset(m) {
  m.block(walnut,0,.38,.11,7.85,7.25,.16);
  for(let j=-12;j<=12;j++) m.block(shade(oak,.87),j*.301,.52,.22,.227,6.96,.063);
  for(const s of sides) {
    m.block(steel,s*2.45,1.37,.27,1.49,5.48,.1);
    m.block(sky,s*2.45,1.45,.34,1.33,5.32,.055);
    for(let j=-2;j<=2;j++) m.block(steel,s*2.45+j*.23,1.46,.377,.024,5.3,.025);
  }
  m.block(linen,0,2.16,.28,2.88,3.94,.1);
  m.block(pine,0,2.31,.34,2.58,3.64,.04);
  m.orb(clay,-.35,4.75,.39,.69,.69,.04);
  for(let i=-3;i<=3;i++) m.block(linen,i*.31,2.6,.4,.083,1.22+.56*Math.sin(i),.03);
}
function shelves(m) {
  const rand=rng(481);
  m.block(walnut,0,0,-.45,7.9,7,.37);
  for(const x of [-3.86,-1.3,1.3,3.86]) m.block(oak,x,0,0,.16,7,1.28);
  for(let i=0;i<5;i++) {
    const y=1.38+i*1.37;
    m.block(oak,0,y,0,7.79,.13,1.29);
    if(!i) for(let j=-2.5;j<3;j++) m.block(oak,j*1.26,.14,.46,1.23,1.19,.17);
    if(i===4) break;
    m.block(glow,0,y+1.32,.38,7.53,.046,.071);
    for(let j=-1;j<=1;j++) {
      const x=j*2.58;
      if((j+i)%3===0) m.vase(x,y+.13,.17,.62);
      else if((i+j)%2===0) {
        for(let k=-4;k<=4;k++) {
          const h=.55+rand()*.48;
          m.block([pine,linen,oak,clay,ink][Math.floor(rand()*5)],x+k*.22,y+.13,.13,.203,h,.59);
          m.block(stone,x+k*.22,y+h,.433,.15,.034,.016);
        }
      } else for(let k=0;k<3;k++) m.cushion(k===1?rug:linen,x,y+.13+k*.216,.16,1.7,.21,.85,.096);
    }
  }
}
// 창 너머 하늘, 겹산, 수면을 직접 그린다. 먼 능선은 푸른 공기색에 가깝게 둔다.
function panorama(m) {
  m.block(walnut,0,0,-.44,15.9,8.18,.53);
  for(let i=0;i<7;i++) {
    const k=m.count;
    for(const j of [0,1]) {
      const t=(i+j)/7;
      for(const x of [-7.4,7.4]) m.vert([x,1.42+6.24*t,-.144],[0,0,1],[.62-.52*t,.78-.56*t,.89-.26*t],25);
    }
    m.tri(k,k+1,k+2);m.tri(k+1,k+3,k+2);
  }
  for(let j=0;j<5;j++) {
    const c=[[.31,.485,.74,25],[.18,.31,.51,25],[.083,.163,.29,25],[.058,.128,.167,25],[.026,.064,.081,25]][j];
    const z=-.115+.027*j, a=m.count;
    for(let i=0;i<=160;i++) {
      const x=(i-80)*.0925;
      const y=4.82-.42*j+.44*Math.sin(x*.68+2*j)+.27*Math.sin(1.39*x-j)+.099*Math.sin(4.3*x+j)+.044*Math.sin(x*17);
      m.vert([x,2.15,z],[0,0,1],shade(c,1.42),25); m.vert([x,y,z],[0,0,1],c,25);
      if(i) { const k=a+i*2; m.tri(k-2,k,k+1); m.tri(k-2,k+1,k-1); }
    }
  }
  m.block([.28,.48,.64,25],0,1.38,0,14.81,.89,.044);
  const rand=rng(817);
  for(let i=0;i<96;i++) m.block(sky,(rand()-.5)*14,1.48+rand()*.77,.032,.1+rand()*.69,.012,.012);
  for(const s of sides) {
    m.block(oak,s*7.66,0,.03,.5,8.18,.47);
    for(let j=0;j<4;j++) m.block(walnut,s*(7.48+.118*j),0,.29,.059,8.18,.061);
    m.block(steel,s*3.65,1.41,.08,.066,6.3,.07);
  }
  m.block(oak,0,7.64,.02,14.88,.54,.75);
  m.block(sky,0,7.54,.07,14.8,.09,.2);
  m.block(dark,0,0,.1,15.1,1.27,1.18);
  for(let i=-4;i<=4;i++) m.block(oak,i*1.64,.18,.69,1.61,1.08,.12);
  m.block(stone,0,1.27,.13,14.88,.12,1.36);
  m.block(glow,0,1.15,.75,14.8,.076,.061);
  m.vase(-5,1.39,.48,1.37); m.vase(5.25,1.39,.48,.95);
}

export function buildLodge(quality=1) {
  const groups=new Map(), rand=rng(571);
  function add(name,build,x=0,z=0,ry=0) {
    if(!groups.has(name)) {
      const mesh=new Piece(quality);
      build(mesh,name);
      groups.set(name,{mesh,list:[]});
    }
    groups.get(name).list.push(x,0,z,ry,1,1,1,rand());
  }
  add('floor',floor); add('shell',shell); add('entry',entry);
  add('gallery',gallery,0,GLASS.z);
  add('carpet',carpet,LOUNGE.x,LOUNGE.z);
  for(const s of sides) add('inset',inset,s*9.6,21,tau/2);
  const special={panorama,rail,shelves};
  for(const [name,x,z,ry] of PLAN) add(name,special[name] || furniture,x,z,ry);
  return Array.from(groups,([name,g])=>({name:'lodge-'+name,mesh:g.mesh,inst:new Float32Array(g.list),shadow:false}));
}

// 감옥동에서 올려다볼 때도 같은 유리 프레임·목재 벽·천장 패널을 쓴다.
export function lodgeAbove(m) {
  floor(m); shell(m); entry(m);
  for(const [name,x,z,a] of PLAN) if(['palm','rail','wardrobe','galley'].includes(name)) {
    const piece=new Piece(.6);
    if(name==='rail') rail(piece); else furniture(piece,name);
    m.put(piece,x,0,z,a);
  }
}
