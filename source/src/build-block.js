import { Piece, steel, ink, gold, oak, linen, pine, sides, tau, shade, glow } from './lodge-decor.js';
import { cyl, torus } from './mesh.js';
import { GLASS } from './lodge-world.js';
import { lodgeAbove } from './build-lodge.js';
import { RADIUS, CEILING, HALL, DUEL, END, PLAN } from './block-world.js';

const iron=[.053,.068,.084,24], rust=[.395,.119,.046,24], slab=[.26,.278,.299,26];
const amber=[1,.241,.037,25], ice=[.48,.84,1.25,25], red=[1,.036,.009,25];
const felt=[.084,.117,.145,23], oxblood=[.32,.021,.032,23], mirror=[.22,.29,.36,27];
const quarter=tau/4;
function band(m,c,r,t,y) { m.put(torus(r,t,96,6,c,c[3]),0,y,0); }

function cot(m) {
  m.shadow(2.6,4.42,.009,slab);
  for(const x of sides) for(const z of sides) {
    const h=z<0?1.26:.76;
    m.disc(iron,x*.96,0,z*1.88,.066,h);
    m.orb(steel,x*.96,h,z*1.88,.072);
    m.disc(steel,x*.96,0,z*1.88,.107,.08);
  }
  for(const y of [.89,1.2]) m.block(iron,0,y,-1.88,1.92,.065,.09);
  for(let i=-3;i<=3;i++) m.disc(steel,i*.23,.49,-1.88,.031,.71);
  m.block(iron,0,.28,0,2,.18,3.84);
  m.cushion(shade(linen,.8),0,.46,0,1.91,.26,3.74,.12);
  m.cushion(linen,.04,.72,-1.24,1.42,.26,.78,.125,-.085,.04);
  m.cushion(pine,0,.693,.58,2.02,.165,2.52,.076);
  m.cushion(shade(pine,1.32),0,.836,-.48,2.04,.093,.42,.04);
  for(const z of [1.34,1.47]) m.block(linen,0,.856,z,1.92,.006,.051);
  for(let i=-3;i<=3;i++) m.orb(shade(pine,1.04),i*.25,.845,.47,.086,.026,.57,.06*i);
  // 침상 아래의 양철 대야
  m.disc(steel,0,.02,1.84,.28,.18,.41); m.disc(iron,0,.20,1.84,.39,.008); m.ring(steel,0,.21,1.84,.4,.022);
}
function rations(m) {
  m.shadow(3.93,1.97,.011,slab);
  for(const s of sides) {
    m.block(iron,s*1.52,0,0,.108,1.23,1.24);
    m.block(steel,s*1.52,.11,0,.19,.084,1.45);
  }
  m.block(steel,0,1.16,0,3.5,.14,1.5);
  for(let i=-1;i<=1;i++) {
    const x=i*1.09;
    m.cushion(iron,x,1.3,0,.99,.058,1.26,.02);
    m.disc(linen,x,1.36,.217,.27,.14,.36);
    m.disc(oak,x,1.498,.217,.325,.011);
    m.orb([.79,.403,.11,23],x,1.54,.22,.29,.16,.19);
    for(const s of sides) m.orb(linen,x+.083*s,1.68,.22,.028,.022,.093,.3);
    m.block(linen,x-.19,1.36,-.31,.33,.51,.34);
    m.block(pine,x-.19,1.47,-.31,.34,.15,.35);
    for(const s of sides) m.block(linen,x-.19,1.87,-.31+s*.16,.33,.238,.022,0,-s*.73);
    m.block(pine,x-.19,2.035,-.31,.33,.056,.024);
    m.disc(steel,x+.23,1.36,-.313,.14,.27,.165); m.disc(ink,x+.23,1.63,-.313,.14,.01);
  }
}
function bay(m) {
  // 바깥 콘크리트와 철창 사이에 깊이를 두어 사선에서도 벽이 닫힌다.
  m.block(slab,0,0,.42,2.93,CEILING,.46);
  m.block(iron,0,.53,.159,2.43,4.22,.11);
  for(let i=-3;i<=3;i++) m.disc(steel,i*.337,.49,-.03,.043,4.36);
  for(const y of [.42,1.46,3.79,4.72]) m.block(iron,0,y,-.04,2.66,.116,.17);
  for(const s of sides) {
    m.block(iron,s*1.283,0,-.04,.18,6.7,.41);
    for(const y of [.35,1.53,3.85,4.8,6.29]) m.orb(steel,s*1.283,y,-.26,.047);
  }
  for(const y of [0,4.85,6.34]) m.block(steel,0,y,0,2.82,.3,.39);
  for(let i=-4;i<=4;i++) m.block(ink,i*.19,5.48,.173,.092,.49,.044);
}
function lantern(m) {
  m.block(rust,0,-.17,.05,.56,1.21,.17);
  m.disc(amber,0,0,-.185,.16,.86);
  for(const y of [-.05,.82]) m.disc(iron,0,y,-.185,.25,.098);
  for(const y of [.16,.42,.68]) m.ring(iron,0,y,-.185,.214,.019);
  for(const s of sides) m.disc(iron,s*.136,.04,-.345,.019,.79);
}
function cell(m) {
  m.put(cyl(10.95,10.95,.22,96,slab,26),0,-.22,0);
  for(const [c,r,t] of [[iron,4.15,.044],[gold,4.02,.023],[iron,3.89,.026],[steel,1.32,.036],[rust,1.2,.025]]) band(m,c,r,t,.002);
  for(let i=0;i<48;i++) {
    const a=i*tau/48;
    const line=(c,r,w,d)=>m.block(c,Math.sin(a)*r,.004,Math.cos(a)*r,w,.009,d,a);
    line(i%4?steel:gold,3.62,i%4?.04:.12,i%4?.22:.46);
    if(i%2) line(iron,7.22,.026,6.08);
  }
  for(const r of [9.69,9.97]) band(m,r<9.8?rust:iron,r,.1,5.54);
  band(m,ice,9.92,.041,6.16);
  for(const s of sides) {
    const z=s*10.13;
    m.block(slab,0,5.08,z,5.65,1.85,.57);
    m.block(iron,0,4.72,z,5.55,.49,.7);
    m.block(s>0?amber:red,0,4.77,z-s*.372,4.66,.078,.046);
    for(const t of sides) m.block(iron,t*2.57,0,z,.36,4.88,.71);
    // 2칸을 비워 둔 둥근 벽과 문틀 사이의 잼
    for(const t of sides) m.block(steel,t*2.72,0,z,.17,6.73,.87);
    m.block(steel,0,6.32,z,5.56,.29,.39);
  }
  m.block(slab,0,-.21,10.38,5.42,.207,.99);
  m.block(iron,0,0,10.86,5.45,5,.24);
  for(const s of sides) m.block(amber,s*2.26,0,10.54,.105,4.72,.15);
  for(let i=-6;i<=6;i++) m.disc(steel,i*.333,0,10.53,.052,4.78);
  m.ring(amber,0,2.28,10.4,1.87,.078,quarter);
  // 배식구, 반대편 벽의 큰 아날로그 시계
  m.block(iron,10.02,1.12,0,.26,2.69,3.86);
  for(let i=-6;i<=6;i++) m.block(steel,9.873,2.66,i*.24,.091,.98,.065);
  m.block(amber,9.85,3.72,0,.09,.063,3.4);
  const clock=new Piece(.6);
  clock.disc(iron,0,0,0,1.46,.14); clock.disc(linen,0,.14,0,1.34,.028);
  for(let i=0;i<12;i++) {
    const a=i*tau/12; clock.block(ink,Math.sin(a)*1.12,.175,Math.cos(a)*1.12,.072,.03,.245,a);
  }
  clock.block(ink,0,.211,-.49,.064,.03,1.1); clock.block(rust,.32,.247,0,.83,.03,.085);
  clock.disc(gold,0,.28,0,.103,.059); m.put(clock,-9.94,3.28,0,quarter,quarter);
}

function hall(m) {
  const length=-10-END, mid=END+length/2;
  m.block(iron,0,-.21,mid,5.59,.203,length+.15);
  m.block(iron,0,5.07,mid,5.72,.28,length+.2);
  for(const s of sides) {
    m.block(slab,s*(HALL+.2),0,mid,.4,5.17,length+.25);
    m.block(iron,s*HALL,0,mid,.19,1.02,length);
    m.block(red,s*2.56,.28,mid,.102,.046,length);
    for(let i=0;i<3;i++) m.disc(i===1?rust:steel,s*(2.47-.23*i),4.39,END,.083,length,.083,quarter);
  }
  for(let i=0;i<16;i++) {
    const z=END+(i+.5)*length/16;
    m.block(shade(slab,i%2?.7:.64),0,-.028,z,4.03,.031,length/16-.019);
    for(const s of sides) {
      for(let j=0;j<9;j++) m.block(steel,s*2.27,0,z+(j-4)*.164,.48,.024,.047);
      m.block(gold,s*1.87,0,z,.038,.007,1.47);
    }
  }
}
function arch(m) {
  for(const s of sides) {
    m.block(iron,s*2.55,0,0,.31,4.97,.36);
    m.block(steel,s*2.4,.13,0,.098,3.95,.22);
    m.block(red,s*2.34,.76,0,.043,1.05,.08);
    m.block(iron,s*2.36,3.89,0,.32,1.23,.27,s*quarter,-.77);
  }
  m.block(steel,0,4.77,0,5.38,.25,.37);
  m.block(iron,0,4.6,0,2.56,.22,.69);
  m.block(ice,0,4.57,0,2.21,.066,.5);
}
function mirrors(m) {
  m.block(ink,0,-.26,0,14,.26,14);
  m.block(iron,0,6.93,0,14,.28,14);
  for(let j=0;j<4;j++) {
    const a=j*quarter, wall=new Piece(.6);
    for(let i=-3;i<=3;i++) {
      const opening=j===0 && Math.abs(i)<2;
      const y=opening?5.05:0;
      // 통로 양옆 30cm는 문설주로 막는다.
      wall.block(mirror,i*2,y,7.1,2,7-y,.2);
      wall.block(iron,i*2-.97,y,6.95,.064,7-y,.1);
      if(i%2===0) wall.block(red,i*2-.97,y,6.88,.028,6.81-y,.04);
    }
    for(const s of sides) if(!j) wall.block(iron,s*2.87,0,7,.35,5.1,.42);
    wall.block(ice,0,6.59,6.91,14,.053,.094);
    wall.block(iron,0,6.66,6.96,14,.22,.25);
    if(j) wall.block(red,0,.19,6.92,14,.04,.07);
    m.put(wall,0,0,0,a);
  }
  for(const [c,r,t] of [[red,4.88,.045],[gold,4.66,.038],[steel,4.49,.036]]) band(m,c,r,t,.004);
  for(const r of [2.25,3.22]) {
    band(m,iron,r,.126,5.8); band(m,r<3?ice:red,r,.069,5.69);
    for(const s of sides) m.disc(steel,s*r,5.84,0,.033,1.14);
  }
}
function board(m) {
  m.shadow(5.35,3.56,.009,ink);
  m.disc(steel,0,0,0,1.08,.18,.93); m.disc(iron,0,.18,0,.71,.87,.46);
  m.disc(gold,0,.44,0,.67,.07,.65);
  m.cushion(red,0,.978,0,3.91,.038,2.47,.014);
  for(const [c,y,h,w,d] of [[iron,1,.16,4,2.55],[gold,1.16,.054,3.95,2.5],[oxblood,1.214,.07,3.93,2.48]]) m.cushion(c,0,y,0,w,h,d,.074);
  m.block(ink,0,1.284,0,2.08,.032,2.08);
  for(let i=-3;i<=3;i++) for(const s of sides) {
    m.block(gold,s<0?i*.29:0,1.317,s>0?i*.29:0,s<0?.012:1.77,.006,s>0?.012:1.77);
  }
  for(const s of sides) {
    m.disc(iron,s*1.53,1.29,0,.32,.14,.35);
    m.ring(gold,s*1.53,1.43,0,.34,.02);
    for(let i=-2;i<=2;i++) m.orb(s<0?steel:linen,s*(i%2?.29:.58),1.37,i*.29,.126,.063,.126);
  }
}
function chair(m) {
  m.shadow(1.69,1.79,.014,ink);
  for(const x of sides) for(const z of sides) m.disc(steel,x*.55,0,z*.55,.048,z<0?2.47:.76);
  m.cushion(iron,0,.65,0,1.39,.14,1.31,.06);
  m.cushion(oxblood,0,.79,0,1.33,.21,1.32,.1);
  m.cushion(felt,0,1.1,-.55,1.36,1.48,.25,.115);
  m.block(gold,0,2.29,-.55,1.38,.039,.28);
}
export function buildBlock(q=1) {
  const groups=new Map();
  function add(make,x=0,z=0,a=0,y=0) {
    if(!groups.has(make)) {
      const mesh=new Piece(q); make(mesh);
      groups.set(make,{mesh,list:[]});
    }
    groups.get(make).list.push(x,y,z,a,1,1,1,.5);
  }
  add(cell); add(lodgeAbove,0,-GLASS.z,0,CEILING);
  for(let i=0;i<24;i++) {
    if(i%12===0 || i%12===11) continue;
    const a=(i+.5)*tau/24;
    add(bay,RADIUS*Math.sin(a),RADIUS*Math.cos(a),a);
    if([1,4,7,10].includes(i%12)) add(lantern,10.12*Math.sin(a),10.12*Math.cos(a),a,3);
  }
  add(hall); add(mirrors,0,DUEL);
  for(let i=0;i<=8;i++) add(arch,0,END+i*(-10-END)/8);
  const parts={cot,rations,board,chair};
  for(const [name,x,z,a] of PLAN) add(parts[name],x,z,a);
  return Array.from(groups,([make,g])=>({name:'block-'+make.name,mesh:g.mesh,inst:new Float32Array(g.list),shadow:false}));
}
