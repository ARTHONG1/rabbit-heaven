// 한 칸 = 1, 판 윗면 y=0. 글자와 세공까지 같은 삼각형으로 만든다.
import { Mesh, xf, box, cyl, torus } from './mesh.js';

const brass = [.88,.64,.29], ink = [1,.85,.53], walnut = [.40,.207,.119];
const glyphs = {
  a:'024246060444', b:'0006 02424606', c:'42020646', d:'4046 42020646',
  e:'044442020646', f:'262040 0242', g:'424808 42020646', h:'0006 024246',
  1:'012026 0646', 2:'004043030646', 3:'00404606 1343', 4:'000343 4046',
  5:'400003434606', 6:'400006464303', 7:'004026', 8:'0006464000 0343'
};
function glyph(m, letter, x,z) {
  for (const path of glyphs[letter].split(' ')) {
    for (let j=2; j<path.length; j+=2) {
      const [a,b,c,d]=[...path.slice(j-2,j+2)].map(Number);
      m.merge(box(Math.hypot(c-a,d-b)*.028+.018,.007,.023,ink,6),
        xf(x+(a+c-4)*.014,.025,z+(b+d-6)*.014,-Math.atan2(d-b,c-a)));
    }
  }
}

// 사각형을 여러 단계로 돌려 깎은 단면. 모퉁이에 45도 이음선을 둔다.
function mould(m, steps, color, mat) {
  for (let j=1; j<steps.length; j++) {
    const [r,y]=steps[j-1], [s,h]=steps[j];
    for (let i=0; i<4; i++) {
      const t=xf(0,0,0,i*Math.PI/2), n=t.n(0,r-s,h-y);
      const q=[[-r,y,r],[r,y,r],[s,h,s],[-s,h,s]].map(p=>m.vert(t.p(...p),n,color,mat));
      m.tri(q[0],q[1],q[2]); m.tri(q[2],q[3],q[0]);
    }
  }
}
export function chessBoard(flipped) {
  const m=new Mesh();
  m.merge(box(90,.05,90,[.08,.18,.21],5),xf(0,-.45,0));
  mould(m,[[4.39,-.4],[4.47,-.32],[4.47,-.25],[4.41,-.20],[4.41,-.145],[4.46,-.08],[4.46,-.04],[4.395,.024],[4.04,.024],[4,0]],walnut,3);
  mould(m,[[4.475,-.285],[4.475,-.254],[4.46,-.24]],brass,2);
  mould(m,[[4.404,.019],[4.39,.027],[4.365,.027]],brass,2);
  mould(m,[[4.331,.027],[4.32,.027]],brass,2);
  mould(m,[[4.065,.026],[4.037,.026],[4,0]],brass,2);
  for(let j=0;j<8;j++) {
    for(let i=0;i<8;i++) {
      const tile=(i+j)%2 ? [.167,.409,.39] : [.955,.866,.692];
      m.merge(box(1,.18,1,tile,4),xf(i-3.5,-.18,j-3.5));
    }
    const k=flipped?7-j:j;
    for(const side of [-4.19,4.19]) {
      if(side>0) glyph(m,'abcdefgh'[k],j-3.5,side);
      glyph(m,String(8-k),side,j-3.5);
    }
  }
  for(const x of [-4.19,4.19]) for(const z of [-4.19,4.19]) {
    m.merge(box(.18,.015,.18,brass,2),xf(x,.025,z,Math.PI/4));
    m.merge(cyl(.071,.049,.034,16,[.12,.63,.59],1),xf(x,.041,z));
  }
  return m;
}

export function chessMarkers() {
  const m={};
  const ring=(r,w,c)=>torus(r,w,48,8,c,6);
  m.dot=cyl(.118,.118,.018,32,[.04,.25,.27],6);
  m.dot.merge(ring(.118,.022,[.83,1,.76]),xf(0,.014,0));
  m.capture=ring(.435,.042,[1,.35,.18]);
  m.goal=ring(.297,.044,[1,.74,.07]);
  m.shadow=box(1.38,.001,1.38,[0,0,0],7);
  for (const [name,c,w] of [['picked',[1,.76,.21],.058],['last',[.53,.95,.72],.034],['check',[1,.2,.14],.065],['cursor',[1,1,.98],.022]]) {
    const mesh=m[name]=new Mesh(), d=name==='cursor' ? .49 : .45;
    for (let i=0;i<4;i++) {
      const t=xf(0,0,0,i*Math.PI/2);
      const l=name==='last' ? .23 : d;
      for(const sign of [-1,1]) mesh.merge(box(l,.012,w,c,6),xf(...t.p((d-l/2)*sign,0,d),i*Math.PI/2));
    }
  }
  return m;
}
