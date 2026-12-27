// 지옥도·포털 모델 (단위 크기, 원점 = 바닥 중심). 재질 5 발광, 11 흑요석, 12 포털 소용돌이
import { Mesh, xf, box, cyl, sphere, torus, lathe } from './mesh.js';

const BASALT = [0.30, 0.27, 0.27], IRON = [0.32, 0.30, 0.30], OBSID = [0.10, 0.09, 0.12];
const BRONZE = [.57,.273,.108], EMBER = [1.0, 0.45, 0.12];
const CINDER = [.59,.066,.012];

// 쇠갓과 매듭 사이, 등지의 배가 가장 밝고 골을 따라 진해진다.
function silkLamp() {
  const m = lathe([[.134,-.28],[.222,-.17],[.247,0],[.222,.17],[.134,.28]],12,CINDER,5);
  for (let i=0;i<m.v.length;i+=10) {
    const t = 1-Math.abs(m.v[i+1])/.28;
    const rib = Math.round(6*Math.atan2(m.v[i+2],m.v[i])/Math.PI)%2===0;
    m.v[i+6] = (.33+.62*t)*(rib?.68:1);
    m.v[i+7] = (.018+.22*t*t)*(rib?.56:1);
  }
  m.merge(lathe([[.165,.272],[.186,.31],[.001,.377]],8,IRON,7),xf(0,0,0));
  m.merge(lathe([[.025,-.39],[.145,-.314],[.16,-.266]],8,BRONZE,7),xf(0,0,0));
  m.merge(lathe([[.001,-.562],[.061,-.562],[.026,-.38]],6,[.58,.066,.034]),xf(0,0,0));
  return m;
}

// 육각기둥 (주상절리): 반지름 1, 높이 1 — 인스턴스 스케일로 높이를 바꿈
export function hexColumn() {
  const m = new Mesh();
  // 지면 아래 밑면 대신 윗면의 닳은 모따기. 육각면은 서로 다른 법선을 쓴다.
  const center = m.vert([0,1,0],[0,1,0],BASALT,2);
  for (let k=0;k<6;k++) {
    const a=k*Math.PI/3, x=Math.cos(a), z=Math.sin(a);
    const side=[x,0,z], rim=[.6*x,.8,.6*z], start=m.count;
    for (const angle of [a-Math.PI/6,a+Math.PI/6]) {
      const u=Math.cos(angle), v=Math.sin(angle);
      m.vert([u,0,v],side,[.095,.069,.081],2);
      m.vert([u,.974,v],side,k%2?BASALT:[.254,.226,.244],2);
      m.vert([u,.974,v],rim,BASALT,2);
      m.vert([u*.944,1,v*.944],rim,[.454,.381,.362],2);
      m.vert([u*.944,1,v*.944],[0,1,0],BASALT,2);
    }
    for (const i of [start,start+2]) { m.tri(i,i+1,i+6); m.tri(i,i+6,i+5); }
    m.tri(center,start+9,start+4);
  }
  return m;
}
// 정십이면체 (정이십면체의 쌍대): 꼭짓점 20개, 오각형 면 12개
export function dodecahedron(r, col, mat) {
  const p = (1 + Math.sqrt(5)) / 2, q = 1 / p, V = [];
  for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) V.push([a, b, c]);
  for (const a of [-q, q]) for (const b of [-p, p]) V.push([0, a, b], [a, b, 0], [b, 0, a]);
  const L = Math.sqrt(3), P = V.map((v) => v.map((x) => (x / L) * r));
  // 정이십면체 꼭짓점 방향 = 십이면체 면 법선
  const N = [];
  for (const a of [-1, 1]) for (const b of [-p, p]) N.push([0, a, b], [a, b, 0], [b, 0, a]);
  const m = new Mesh();
  for (const n0 of N) {
    const l = Math.hypot(...n0), n = n0.map((x) => x / l);
    // 법선 방향으로 가장 먼 꼭짓점 5개 = 그 면
    const f = P.map((v, i) => [v[0] * n[0] + v[1] * n[1] + v[2] * n[2], i]).sort((a, b) => b[0] - a[0]).slice(0, 5).map((e) => P[e[1]]);
    const c = [0, 1, 2].map((k) => f.reduce((s, v) => s + v[k], 0) / 5);
    const u = [f[0][0] - c[0], f[0][1] - c[1], f[0][2] - c[2]], w = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
    f.sort((A, B) => Math.atan2(dot(A, c, w), dot(A, c, u)) - Math.atan2(dot(B, c, w), dot(B, c, u)));
    const ic = m.vert(c, n, col, mat), iv = f.map((v) => m.vert(v, n, col, mat));
    for (let k = 0; k < 5; k++) m.tri(ic, iv[(k + 1) % 5], iv[k]);
  }
  return m;
}
const dot = (v, c, a) => (v[0] - c[0]) * a[0] + (v[1] - c[1]) * a[1] + (v[2] - c[2]) * a[2];

// 불의 탑: 현무암 단 3층 + 기둥 + 꼭대기 정십이면체 받침
export function fireTower() {
  const m = new Mesh();
  m.merge(cyl(6, 5.4, 2, 6, BASALT, 2), xf(0, 0, 0, Math.PI / 6));
  m.merge(cyl(4.4, 4, 2, 6, BASALT, 2), xf(0, 2, 0, Math.PI / 6));
  m.merge(cyl(1.6, 1.2, 14, 6, OBSID, 11), xf(0, 4, 0, Math.PI / 6));
  m.merge(cyl(2.4, 1.2, 1.2, 6, IRON, 7), xf(0, 17.6, 0, Math.PI / 6));
  for (const y of [4,8.4,12.8,17.2]) {
    const r=1.6-(y-4)/35;
    m.merge(lathe([[r,y],[r+.19,y+.1],[r+.19,y+.33],[r,y+.46]],6,BRONZE,7),xf(0,0,0,Math.PI/6));
    m.merge(lathe([[r+.2,y+.167],[r+.2,y+.235]],6,CINDER,5),xf(0,0,0,Math.PI/6));
  }
  for (let i = 0; i < 6; i++) {
    const a = i*Math.PI/3, x = Math.cos(a), z = Math.sin(a);
    m.merge(cyl(.32,.24,.26,6,IRON,7),xf(x*4.52,2,z*4.52));
    m.merge(cyl(.18,.08,.56,6,EMBER,5),xf(x*4.52,2.26,z*4.52));
    m.merge(box(.22,13.61,.24,IRON,7),xf(x*1.38,4,z*1.38,Math.PI/2-a,1,1,1,-.025));
  }
  return m;
}
// 시왕의 문: 흑요석 두 기둥 + 두 겹 가로보(일주문 꼴) + 붉은 등 둘
export function kingsGate() {
  const m = new Mesh();
  for (const s of [-1, 1]) {
    m.merge(box(1.1, 9, 1.1, OBSID, 11), xf(s * 4.2, 0, 0));
    m.merge(box(1.8, 0.8, 1.8, BASALT, 2), xf(s * 4.2, 0, 0));
    m.merge(silkLamp(),xf(s*2.6,6.4,.9,0,1.86,1.86,1.86));
    m.merge(box(.066,.83,.066,IRON,7),xf(s*2.6,7.06,.9));
    m.merge(box(.29,.2,1.2,BRONZE,7),xf(s*2.6,7.61,.45));
    for (const y of [.8,1.31,6.96,8.28]) {
      m.merge(box(1.31,.21,1.31,IRON,7),xf(s*4.2,y,0));
      m.merge(box(1.34,.061,1.34,BRONZE,7),xf(s*4.2,y+.09,0));
    }
    for (const t of [-1,1]) {
      m.merge(box(.091,5.45,.073,BRONZE,7),xf(s*4.2,1.52,t*.55));
      m.merge(box(11.96,.07,.071,BRONZE,7),xf(0,s<0?9.09:9.73,t*.8));
      for (let j=1;j<=5;j++) m.merge(box(.18,.45,.21,IRON,7),xf(s*j,9.22,t*.78));
    }
    for (let j=0;j<3;j++) m.merge(box(1.65-.31*j,.24,1.98-.24*j,BASALT,2),xf(s*(5.79+j*.25),10.25+j*.24,0));
  }
  m.merge(box(12, 0.9, 1.6, OBSID, 11), xf(0, 9, 0));
  m.merge(box(10, 0.6, 1.2, [0.55, 0.08, 0.06], 0), xf(0, 7.6, 0));
  m.merge(box(13.4, 0.35, 2.2, BASALT, 2), xf(0, 9.9, 0));
  // 앞뒤의 작은 토끼 문장. 황동 테두리에 두 귀가 겹치게 올린다.
  const crest = new Mesh();
  crest.merge(lathe([[.83,0],[.79,.16],[.68,.16]],16,BRONZE,7),xf(0,0,0,0,1,1,1,Math.PI/2));
  crest.merge(lathe([[.694,0],[.69,.04],[.001,.04]],16,OBSID,11),xf(0,0,.154,0,1,1,1,Math.PI/2));
  crest.merge(sphere(1,5,BRONZE,7),xf(0,-.18,.195,0,.418,.307,.114));
  for (const s of [-1,1]) {
    crest.merge(sphere(1,4,BRONZE,7),xf(s*.164,.254,.197,0,.111,.346,.076));
    crest.merge(sphere(.046,3,OBSID,11),xf(s*.158,-.155,.299));
  }
  for (const s of [-1,1]) m.merge(crest,xf(0,9.18,s*.758,s<0?Math.PI:0));
  return m;
}
// 흑요석 벽 조각 (길가 울타리 대신)
export function obsidianWall() {
  const m = new Mesh();
  m.merge(box(3.2, 1.6, 0.6, OBSID, 11), xf(0, 0, 0));
  m.merge(box(3.4, 0.25, 0.8, BASALT, 2), xf(0, 1.6, 0));
  m.merge(box(3.25,.061,.71,BRONZE,7),xf(0,1.539,0));
  for (const s of [-1,1]) m.merge(box(.17,1.56,.68,IRON,7),xf(s*1.42,0,0));
  return m;
}
// 붉은 등: 쇠기둥 + 붉은 갓
export function redLantern() {
  const m = new Mesh();
  m.merge(lathe([[.19,0],[.155,.21],[.098,.28],[.074,2.61],[.001,2.67]],6,IRON,7),xf(0,0,0));
  m.merge(box(0.6, 0.06, 0.1, IRON, 7), xf(0.2, 2.55, 0));
  m.merge(silkLamp(),xf(.42,2.2,0));
  return m;
}
// 사슬 고리 하나 (원환면을 납작하게)
export function chainLink() {
  const m = new Mesh();
  // 긴 축을 발판이 이어지는 z 방향으로 돌리고 오르막에서도 고리가 포개지게 한다.
  m.merge(torus(.22,.047,12,4,IRON,7),xf(0,0,0,Math.PI/2,1.87,1,1.21,Math.PI/2));
  return m;
}
// 업경대: 흑요석 원판 거울 + 쇠 테 + 받침
export function mirror() {
  const m = new Mesh();
  m.merge(cyl(4.6, 4.6, 0.3, 40, OBSID, 11), xf(0, 0, 0, 0, 1, 1, 1, Math.PI / 2));
  m.merge(torus(4.7, 0.22, 40, 6, IRON, 7), xf(0, 0, 0.15, 0, 1, 1, 1, Math.PI / 2));
  for (let i=0;i<16;i++) {
    const a=i*Math.PI/8, x=4.72*Math.cos(a), y=4.72*Math.sin(a);
    m.merge(cyl(.205,.17,.205,6,BRONZE,7),xf(x,y,.29,0,1,1,1,Math.PI/2));
    if (i%4===0) m.merge(cyl(.086,.061,.04,6,CINDER,5),xf(x,y,.49,0,1,1,1,Math.PI/2));
  }
  return m;
}
// 포털: 받침 + 세운 원환면(반지름 3) + 안쪽 원판(재질 12, 다른 세계 하늘이 소용돌이)
export function portal(ringCol, stone) {
  const m = new Mesh();
  // 3단 원형 계단 받침
  m.merge(cyl(5.4, 5.6, 0.16, 32, stone, 2), xf(0, -0.08, 0));
  m.merge(cyl(4.5, 4.7, 0.16, 32, stone, 2), xf(0, 0.08, 0));
  m.merge(cyl(3.6, 3.8, 0.12, 32, stone, 2), xf(0, 0.22, 0));
  // 이중 고리 + 빛나는 안쪽 띠, 바깥 12개 룬 돌기(시계 눈금)
  m.merge(torus(3, 0.32, 48, 10, ringCol, 7), xf(0, 3.2, 0, 0, 1, 1, 1, Math.PI / 2));
  m.merge(torus(2.82, 0.07, 48, 6, ringCol, 5), xf(0, 3.2, 0, 0, 1, 1, 1, Math.PI / 2));
  m.merge(torus(3.55, 0.1, 48, 6, ringCol, 7), xf(0, 3.2, 0, 0, 1, 1, 1, Math.PI / 2));
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2, r = 3.42;
    m.merge(box(0.22, 0.5, 0.22, ringCol, k % 3 ? 7 : 5), xf(Math.cos(a) * r, 3.2 + Math.sin(a) * r, 0, 0, 1, 1, 1, 0));
  }
  // 소용돌이 면 (앞뒤로 두 장, 셰이더가 깊이감을 그림)
  m.merge(cyl(2.75, 2.75, 0.04, 48, [1, 1, 1], 12), xf(0, 3.2, -0.02, 0, 1, 1, 1, Math.PI / 2));
  // 양옆 오벨리스크 + 떠 있는 불빛 수정
  for (const s of [-1, 1]) {
    m.merge(cyl(0.5, 0.36, 2.6, 4, stone, 2), xf(s * 4.1, 0.2, 0, Math.PI / 4));
    m.merge(cyl(0.36, 0.02, 0.7, 4, stone, 2), xf(s * 4.1, 2.8, 0, Math.PI / 4));
    m.merge(sphere(0.3, 10, ringCol, 5), xf(s * 4.1, 4.0, 0));
  }
  return m;
}
