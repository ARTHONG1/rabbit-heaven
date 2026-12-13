// 생활동 전용 팔레트 (선형 RGB, 재질). 실외 건물의 색상과 독립적이다.
import { Mesh, box, cyl, sphere, torus, lathe, xf } from './mesh.js';
export const walnut = [.32,.165,.072,21], oak = [.59,.37,.159,21], dark = [.076,.042,.022,21];
export const stone = [.74,.715,.62,22], ink = [.028,.042,.043,22], gold = [.57,.42,.23,24];
export const linen = [.76,.77,.67,23], pine = [.095,.237,.238,23], clay = [.68,.359,.069,23];
export const glow = [1,.891,.64,25], plaster = [.69,.714,.66,26], sky = [.68,.87,.91,25];
export const tile = [.51,.455,.383,22], steel = [.233,.312,.317,24], rug = [.47,.423,.34,23];
export const sides = [-1,1], tau = Math.PI * 2;
export const shade = (c,k) => [c[0]*k,c[1]*k,c[2]*k,c[3]];

// 모든 치수는 m. 상자와 회전체는 밑면 기준, 구와 고리는 중심 기준.
export class Piece extends Mesh {
  constructor(q) { super(); this.seg = q < .7 ? 10 : 16; }
  put(m,x,y,z,ry=0,rx=0) { this.merge(m,xf(x,y,z,ry,1,1,1,rx)); }
  block(c,x,y,z,w,h,d,ry=0,rx=0) { this.put(box(w,h,d,c,c[3]),x,y,z,ry,rx); }
  disc(c,x,y,z,r,h,top=r,rx=0) { this.put(cyl(r,top,h,this.seg,c,c[3]),x,y,z,0,rx); }
  orb(c,x,y,z,a,b=a,d=a,ry=0,rx=0) {
    this.merge(sphere(1,this.seg/2,c,c[3]),xf(x,y,z,ry,a,b,d,rx));
  }
  ring(c,x,y,z,r,t,rx=0) { this.put(torus(r,t,this.seg*3,6,c,c[3]),x,y,z,0,rx); }
  // 둥근 모서리와 봉긋한 상하 테두리. 둘레 정점의 법선을 공유해 이음매를 없앤다.
  cushion(c,x,y,z,w,h,d,r,rx=0,ry=0) {
    const m = new Mesh(), steps = this.seg < 16 ? 4 : 8, n = steps+4;
    const radius = Math.min(r,h*.47,w*.47,d*.47);
    for (const angle of [-90,-40,0,0,40,90]) {
      const t = angle*tau/360, s = Math.sin(t), a = Math.cos(t);
      const v = (m.count >= 3*n ? h-radius : radius)+s*radius;
      for (let k=0;k<n;k++) {
        const quadrant = Math.floor(k*4/n), u = tau*(k-quadrant)/steps;
        const dx = Math.cos(u), dz = Math.sin(u);
        const px = (quadrant===0 || quadrant===3 ? 1:-1)*(w/2-radius);
        const pz = (quadrant<2 ? 1:-1)*(d/2-radius);
        m.vert([px+dx*a*radius,v,pz+dz*a*radius],[dx*a,s,dz*a],shade(c,.91+.09*s),c[3]);
      }
    }
    for (let j=0;j<5;j++) for (let k=0;k<n;k++) {
      const a=j*n+k, b=j*n+(k+1)%n;
      m.tri(a,a+n,b+n); m.tri(a,b+n,b);
    }
    for (const [a,b,d] of [[0,1,2],[0,2,3]]) {
      m.tri(a*n/4,b*n/4,d*n/4); m.tri(5*n+a*n/4,5*n+d*n/4,5*n+b*n/4);
    }
    this.put(m,x,y,z,ry,rx);
  }
  // 투명 오버레이 대신 받침면 색으로 부드럽게 사라지는 밀착 음영.
  shadow(w,d,y,c=tile,x=0,z=0) {
    const n=24, start=this.count;
    for (const [r,k] of [[.58,.15],[.86,.39],[1,.87]]) for (let i=0;i<n;i++) {
      const f=t=>Math.sign(t)*Math.sqrt(Math.abs(t))*r*.52;
      this.vert([x+w*f(Math.cos(i*tau/n)),y,z+d*f(Math.sin(i*tau/n))],[0,1,0],shade(c,k),c[3]);
    }
    for (let i=0;i<n;i++) {
      const a=start+i,b=start+(i+1)%n;
      if (i>0 && i<n-1) this.tri(start,b,a);
      for (const j of [0,n]) { this.tri(a+j,b+j,b+n+j); this.tri(a+j,b+n+j,a+n+j); }
    }
  }
  vase(x,y,z,s=1) {
    const m=lathe([[.18,0],[.32,.24],[.29,.45],[.13,.62],[.12,.77],[.16,.79],[.1,.81],[.09,.72]],this.seg,pine,22);
    this.merge(m,xf(x,y,z,0,s,s,s));
    this.disc(gold,x,y+.73*s,z,.15*s,.05*s);
    for (let i=0;i<5;i++) {
      const a=i*tau/5, h=(.66+i*.079)*s;
      this.block(pine,x,y+.63*s,z,.023*s,h,.023*s,a,.36);
      this.orb(i%2 ? clay:glow,x+.35*h*Math.sin(a),y+.63*s+h*.94,z+.35*h*Math.cos(a),.13*s,.18*s,.13*s,a,.52);
    }
  }
  light(x,y,z,s) {
    this.disc(gold,x,y,z,.37*s,.09*s,.28*s);
    this.disc(gold,x,y+.08*s,z,.045*s,s*.78);
    this.disc(glow,x,y+.72*s,z,.49*s,.53*s,.33*s);
    for (const [v,r] of [[.7,.5],[1.25,.34]]) this.disc(gold,x,y+v*s,z,r*s,.034*s);
  }
}

function seating(m,name) {
  if (name==='sofa') {
    m.shadow(8,2.99,.064,rug);
    m.cushion(dark,0,.08,0,7.12,.29,2.14,.1);
    m.cushion(walnut,0,.32,0,7.17,.09,2.2,.04);
    m.cushion(shade(linen,.72),0,.41,0,7.4,.46,2.38,.18);
    m.cushion(shade(linen,.76),0,.66,-.9,7.34,1.27,.55,.26);
    for (let i=-1;i<=1;i++) {
      m.cushion(shade(linen,.78),i*2.01,.73,.28,2,.11,1.88,.045);
      m.cushion(linen,i*2.01,.78,.28,2,.46,1.86,.22);
      m.cushion(linen,i*2.01,1.13,-.39,2.02,1.08,.68,.32,-.21);
    }
    for (const s of sides) {
      m.cushion(linen,s*3.33,.69,0,.74,.86,2.35,.31);
      m.cushion(shade(linen,1.23),s*2.48,1.18,.22,1,1.04,.45,.22,-.3,-s*.28);
      m.cushion(s<0?shade(rug,.79):shade(linen,.84),s*1.91,1.19,.52,.8,.72,.41,.2,-.26,s*.18);
    }
  } else if (name==='bench') {
    m.shadow(5.6,2.22,.012); m.cushion(walnut,0,.43,0,5,.25,1.8,.11);
    for (const s of sides) m.block(gold,s*1.85,0,0,.16,.46,1.54);
    m.cushion(pine,0,.65,0,5,.45,1.8,.22);
    for (let i=-4;i<=4;i++) m.orb(gold,i*.48,1.1,0,.035,.015,.035);
  } else {
    const chair=name==='chair', w=chair?1.45:1.15;
    m.shadow(w+.32,w+.32,.012);
    for (const s of sides) for (const t of sides) {
      m.block(walnut,s*w*.36,0,t*w*.36,.115,.89,.115);
      m.block(gold,s*w*.36,0,t*w*.36,.128,.15,.128);
    }
    m.cushion(shade(pine,1.24),0,.82,0,w,.3,w,.14);
    if(chair) {
      m.cushion(walnut,0,.84,-.62,w,1.47,.22,.1,-.075);
      m.cushion(pine,0,1.16,-.55,w-.12,1,.22,.1,-.075);
    } else m.block(gold,0,.38,.4,.92,.075,.08);
  }
}

function cabinet(m,w,h,d,n) {
  m.shadow(w+.28,d+.3,.009);
  m.block(dark,0,.02,0,w-.2,.21,d-.18);
  m.block(walnut,0,.22,-.04,w,h-.34,d-.08);
  for(let i=0;i<n;i++) {
    const x=w*((i+.5)/n-.5);
    m.block(oak,x,.25,d/2-.04,w/n-.05,h-.42,.09);
    m.block(shade(oak,.94),x,.31,d/2+.008,w/n-.17,h-.54,.018);
    m.block(gold,x,h-.35,d/2+.06,.38,.048,.094);
  }
  m.cushion(stone,0,h-.14,0,w+.12,.14,d+.12,.06);
}
function kitchen(m,name) {
  const wall=name==='galley', w=wall?10:6.6, h=1.6;
  cabinet(m,w,h,2,wall?7:5);
  if(wall) {
    m.block(stone,0,h,-.87,w,1.95,.13);
    for(let i=-3;i<=3;i++) {
      const x=i*1.428;
      m.block(walnut,x,3.47,-.42,1.407,1.53,1.01);
      m.block(plaster,x,3.49,.11,1.39,1.48,.056);
      m.block(gold,x,3.68,.16,.49,.045,.063);
    }
    m.block(glow,0,3.418,-.18,9.85,.05,.1);
    m.block(ink,2.4,h,.09,2.76,.06,1.43);
    for(const s of sides) for(const t of sides) m.ring(gold,2.4+s*.64,h+.06,.09+t*.34,.255,.021);
    for(let i=0;i<3;i++) {
      const x=-4.35+i*.66, a=.53+i*.13;
      m.disc(linen,x,h,-.45,.27,a); m.disc(oak,x,h+a,-.45,.29,.095);
    }
    m.vase(-1.51,h,-.35,.92);
  } else {
    m.cushion(ink,1.44,h-.01,0,2.1,.06,1.31,.03);
    m.cushion([.135,.28,.31,22],1.44,h+.05,0,1.92,.03,1.14,.01);
    m.disc(gold,1.44,h,-.78,.063,.84);
    m.block(gold,1.44,h+.79,-.45,.126,.105,.73);
    m.disc(gold,1.44,h+.64,-.13,.071,.2);
    m.disc(stone,-1.8,h,0,.43,.28,.69);
    for(let i=0;i<6;i++) m.orb(i%2?clay:gold,-1.8+.35*Math.sin(i),h+.34,.35*Math.cos(i),.22);
  }
}

// 둥근 침구 위에 주름이 진 천을 씌운다. 위에서 옆으로 이어지는 단면의 법선도 함께 돌린다.
function singleBed(m) {
  const white=[.91,.926,.914,23], blue=[.033,.215,.49,23];
  m.shadow(3.39,5.93,.014);
  m.block(dark,0,.02,0,2.34,.24,4.77);
  m.block(oak,0,.24,0,2.75,.42,5.14);
  for(const s of sides) {
    m.block(walnut,s*1.37,.29,0,.04,.31,4.99);
    for(const z of [-1.18,1.18]) {
      m.block(oak,s*1.385,.3,z,.026,.298,2.31);
      m.block(gold,s*1.406,.51,z,.035,.045,.4);
    }
  }
  m.cushion(linen,0,.66,.1,2.69,.52,4.89,.19);
  m.cushion(white,0,1.16,-1.73,2.11,.51,.93,.24,.27);
  m.cushion(blue,0,1.2,-1.37,1.91,.63,.59,.272,-.26);
  const n=m.seg, start=m.count;
  for(let j=0;j<=n;j++) for(let i=0;i<=n;i++) {
    const z=-.96+3.51*j/n, u=2*i/n-1, a=u**9*tau*.25;
    const fold=.036*Math.sin(z*11+u*2)+.024*Math.cos(z*7-u*9);
    const x=u*1.42+fold*Math.sin(a), y=1.43-.112*u*u-.47*u**12+fold-.11*(j/n)**12;
    m.vert([x,y,z],[Math.sin(a),Math.cos(a),0],shade(white,.95+fold*1.9),23);
    if(i && j) {
      const k=start+j*(n+1)+i;
      m.tri(k-n-2,k-1,k); m.tri(k-n-2,k,k-n-1);
    }
  }
  m.cushion(white,0,1.075,.83,2.79,.29,3.55,.14);
  m.cushion(white,0,1.346,-.7,2.84,.204,.58,.096);
}

function vanity(m) {
  cabinet(m,1.9,1.53,1.36,2);
  m.block(walnut,0,1.53,-.58,1.93,3.87,.24);
  m.block(gold,0,1.85,-.433,1.55,3.21,.077);
  m.block([.44,.589,.67,24],0,1.9,-.38,1.46,3.1,.06);
  for(const s of sides) {
    m.block(glow,s*.838,1.78,-.36,.077,3.4,.078);
    m.block(oak,s*.924,1.53,-.29,.082,3.87,.56);
  }
  m.block(oak,0,5.29,-.26,1.94,.11,.92);
  m.block(glow,0,5.22,-.02,1.78,.059,.079);
  m.block(ink,-.55,1.61,-.423,.43,.17,.073);
  for(const x of [-.65,-.46]) m.disc(steel,x,1.697,-.38,.056,.02,.056,tau/4);
  for(const [x,h,c] of [[.38,.38,stone],[.64,.56,pine]]) {
    m.disc(c,x,1.53,.05,.12,h); m.disc(gold,x,1.53+h,.05,.08,.092);
  }
  m.block(shade(pine,.55),-.3,1.54,.28,.28,.035,.48,-.22);
}

function wardrobe(m) {
  m.block(dark,0,0,-.84,6.1,7.4,.16);
  for(const x of [-2.97,-1.16,1.16,2.97]) m.block(oak,x,0,0,.15,7.4,1.78);
  for(const y of [.11,1.49,5.76,7.23]) m.block(oak,0,y,0,6,.14,1.8);
  m.block(glow,0,5.69,.54,5.88,.066,.078);
  for(const s of sides) {
    for(const y of [.28,.888,5.92]) {
      m.block(oak,s*2.06,y,.77,1.65,y>5?1.28:.58,.12);
      m.block(gold,s*2.06,y+.29,.84,.51,.041,.051);
    }
    for(let i=0;i<5;i++) {
      const y=1.75+i*.75;
      m.block(oak,s*2.06,y,0,1.66,.077,1.66);
      for(let j=0;j<2;j++) m.cushion((i+j)%4?linen:pine,s*2.06,y+.08+j*.233,.07,1.26,.226,1.29,.11);
    }
  }
  m.block(gold,0,5.18,0,2.23,.067,.067);
  for(let i=-2;i<=2;i++) {
    m.block(gold,i*.403,4.77,0,.032,.45,.032);
    m.cushion([stone,linen,pine,ink,rug][i+2],i*.403,2.11+.14*i,0,.38,2.72-.14*i,1.25,.17,0,-.15);
  }
}

function treadmill(m) {
  const belt=[.018,.023,.032,23], red=[.75,.044,.014,22];
  m.shadow(2.92,5.33,.018);
  m.cushion(ink,0,.06,0,2.37,.31,4.77,.14);
  m.block(belt,0,.36,.38,1.83,.025,3.95);
  for(let j=0;j<26;j++) m.block(shade(belt,1.68),0,.386,2.27-j*.15,1.78,.006,.016);
  m.cushion(ink,0,.34,-1.89,2.31,.31,.92,.15);
  for(const s of sides) {
    m.block(steel,s*1.04,.32,0,.25,.1,4.64);
    m.block(ink,s*1.04,.4,-1.55,.164,2.01,.205,0,.215);
    m.cushion(ink,s*1.04,2.15,-.51,.19,.19,1.55,.09);
    m.block(red,s*1.04,2.14,.05,.195,.2,.066);
  }
  m.block(ink,0,2.22,-1.17,2.19,.17,.41);
  m.block(steel,0,2.31,-1.08,1.7,.84,.17,0,-.41);
  m.block(belt,0,2.38,-1.003,1.52,.67,.052,0,-.41);
  for(let i=0;i<10;i++) m.block(sky,-.59+i*.13,2.49,-1.016,.08,.12+.094*Math.sin(i*1.5),.034,0,-.41);
  m.disc(red,0,2.37,-.982,.118,.08);
}

export function furniture(m,name) {
  switch(name) {
    case 'sofa': case 'bench': case 'chair': case 'stool': return seating(m,name);
    case 'side':
      m.shadow(1.74,1.74,.014);
      m.disc(walnut,0,0,0,.62,.83,.46); m.disc(stone,0,.83,0,.72,.09);
      m.disc(steel,0,.92,0,.21,.13,.16); m.orb(glow,0,1.27,0,.265); break;
    case 'galley': case 'island': return kitchen(m,name);
    case 'console':
      cabinet(m,8,1.4,1.5,6); m.vase(-2.6,1.4,0,1.2); m.light(2.66,1.4,0,1.14);
      for(let i=0;i<3;i++) m.block([pine,clay,linen][i],.4,1.4+i*.15,0,1.1,.15,.81,i*.13); break;
    case 'bed': return singleBed(m);
    case 'headboard':
      m.block(walnut,0,.05,0,2.8,2.84,.34);
      m.cushion(shade(oak,.86),0,.94,.16,2.73,1.71,.15,.073);
      m.block(glow,0,2.82,.17,2.76,.059,.053);
      m.block(oak,0,2.89,0,2.8,.077,.39); break;
    case 'seat':
      m.shadow(1.21,1.21,.011); m.disc(walnut,0,0,0,.43,.66,.38);
      m.disc(gold,0,.65,0,.46,.054); m.cushion(rug,0,.7,0,1,.3,1,.14); break;
    case 'vanity': return vanity(m);
    case 'wardrobe': return wardrobe(m);
    case 'treadmill': return treadmill(m);
    case 'coffee':
      m.shadow(3.4,4,.067,rug); m.cushion(walnut,0,.07,0,2.12,.64,2.97,.3);
      m.cushion(gold,0,.65,0,2.45,.13,3.2,.06);
      m.cushion(stone,0,.77,0,2.8,.23,3.6,.11);
      m.vase(-.56,1,-.68,.75);
      m.disc(walnut,.57,1,-.62,.49,.056);
      for(const s of sides) {
        m.disc(linen,.57,1.056,-.62+s*.225,.13,.27,.169);
        m.disc(dark,.57,1.327,-.62+s*.225,.14,.007);
      }
      for(let i=0;i<2;i++) m.block(i?clay:pine,.22,1+i*.125,.83,1.12,.125,.76,.22-i*.3); break;
    case 'table':
      m.shadow(3.46,7.5,.016); m.cushion(walnut,0,1.38,0,3,.22,7,.1);
      m.block(rug,0,1.6,0,.85,.012,6.88); m.vase(0,1.62,0);
      for(const s of sides) {
        m.disc(gold,0,0,s*2,.9,.13); m.disc(walnut,0,.13,s*2,.69,1.25,.45);
        for(const z of [-2.4,0,2.4]) {
          m.disc(gold,s*.98,1.6,z,.43,.038); m.disc(linen,s*.98,1.638,z,.375,.04,.41);
          m.block(gold,s*.98,1.61,z+.55,.62,.02,.064);
          m.disc(stone,s*.57,1.6,z-.53,.11,.31,.15);
        }
      } break;
    case 'palm':
      m.shadow(1.67,1.67,.013); m.disc(stone,0,0,0,.47,1.07,.68);
      m.disc(gold,0,1,0,.7,.09); m.disc(dark,0,1.09,0,.64,.02);
      for(let i=0;i<15;i++) {
        const a=i*2.4, b=.3+(i%5)*.14, h=1.46+(i%4)*.37;
        m.block(pine,0,.96,0,.05,h*.7,.05,a,b);
        const r=Math.sin(b)*h*.67;
        m.orb(shade(pine,1+i%3*.43),r*Math.sin(a),1+Math.cos(b)*h*.67,r*Math.cos(a),.24,h*.41,.095,a,b+.2);
      } break;
  }
}
