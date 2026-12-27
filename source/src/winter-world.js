// 겨울 천국도 전용. 원래 월드의 위치·회전·배율을 그대로 따라간다.
import { Mesh, xf, lathe, cyl, torus, box, sweep } from './mesh.js';
import { rng, clamp, smooth } from './math.js';
import { tube } from './skeleton.js';
import { GLASS, CLOTH, SNOW, winterSphere as sphere } from './winter-tree.js';

const { sin, cos, PI, hypot } = Math, tau = 2 * PI;
const white = [.90,.95,1], ice = [.55,.81,1], coal = [.012,.009,.016], red = [.76,.018,.039];
const gold = [.98,.55,.08], evergreen = [.024,.18,.084], twig = [.17,.072,.034];
const wool = [red, gold, [.07,.33,.84], [.60,.07,.25], evergreen, [.45,.12,.68], [.94,.21,.05], [.04,.55,.52], red];
export const winterLights = [], winterDoors = [];

// 얼음꽃: 구를 여러 개 겹치는 대신 결정 여섯 개와 눈 속 줄기만 쓴다.
export function iceFlower(ring) {
  const tint = [ice, [.82,.67,1], [.41,.77,.91], white][ring];
  const m = lathe([[.028,-.04],[.018,.53]], 4, [.15,.38,.46]);
  const petal = lathe([[.006,0],[.073,.12],[.001,.235]], 4, tint, GLASS);
  for (let i = 0; i < 6; i++) m.merge(petal, xf(0,.48,0,i*PI/3,1,1,1,.88));
  m.merge(lathe([[.065,.48],[.04,.62],[.001,.74]], 6, white, SNOW), xf(0,0,0));
  return m;
}

function wreath(m, y, z, scale) {
  m.merge(torus(.33,.105,18,5,evergreen), xf(0,y,z,0,scale,scale,scale,PI/2));
  for (let i = 0; i < 9; i++) {
    const a = i*tau/9;
    m.merge(sphere(.052*scale,3,i%3 ? red : gold,GLASS), xf(.33*scale*sin(a),y+.33*scale*cos(a),z+.094*scale));
  }
  for (const s of [-1,1]) m.merge(sphere(1,3,red), xf(.1*s*scale,y-.32*scale,z+.13*scale,0,.12*scale,.08*scale,.055*scale));
}

// 지붕과 고드름은 기존 건물 메시 안에 합쳐 별도 그리기 명령이 없다.
export function dressVillage(W, groups, lite) {
  const lights = W.winterLights ?? winterLights, doors = W.winterDoors ?? winterDoors;
  lights.length = doors.length = 0;
  const random = rng(122612), drip = lathe([[.002,-1],[.047,-.23],[.07,0]], 5, ice, GLASS);
  const hang = (m,x,y,z) => m.merge(drip, xf(x,y,z,0,1,.15+.57*random()**2,1));
  const bulb = (p, size = .064) => lights.push([...p,size,random() < .09 ? 2 : random() < .36 ? 1 : 0,random()*tau,0]);
  const each = (name, fn) => {
    const g = groups.get(name);
    if (!g) return;
    for (let i = 0; i < g.list.length; i += 8) {
      const [x,y,z,a,s,h,d] = g.list.slice(i,i+7);
      fn(xf(x,y,z,a,s,h,d).p,x,z);
    }
  };
  function roundRoof(name, radius, y, n, doorZ) {
    const m = groups.get(name).mesh;
    for (let i = 0; i < n; i++) {
      const a = (i+.4)*tau/n;
      if (!lite || i%2) hang(m,radius*sin(a),y,radius*cos(a));
    }
    each(name, p => {
      const [x,,z] = p(0,0,doorZ); doors.push([x,z]);
      for (let i = 0; i < n; i++) {
        const a = i*tau/n;
        bulb(p(radius*sin(a),y-.09-.13*sin(a*3)**2,radius*cos(a)));
      }
    });
  }
  // models.house(7)와 같은 처마·굴뚝 치수. 눈은 지붕 곡선을 따라 윗면에만 얹는다.
  const r = rng(7), wall = 2.6+.6*r(), h = 2.6+.5*r(), peak = 2.4+.8*r(), e = wall+.9;
  const house = groups.get('house').mesh, cap = [[e+.04,h-.09],[e+.09,h+.04]];
  for (let i = 1; i <= 8; i++) {
    const t = i/8; cap.push([(e+.08)*(1-t),h+.42+peak*t**1.35-.35*(1-t)**2]);
  }
  house.merge(lathe(cap,24,white,SNOW), xf(0,0,0));
  wreath(house,1.38,wall+.15,1); roundRoof('house',e+.04,h-.055,30,wall+.08);
  const dome = groups.get('observatory').mesh;
  dome.merge(lathe([[5.82,6.34],[5.87,6.48],[5.68,6.61],[5.32,6.55]],32,white,SNOW),xf(0,0,0));
  wreath(dome,3.2,5.54,1.65); roundRoof('observatory',5.81,6.37,56,5.42);
  const lodge = groups.get('lodge').mesh;
  wreath(lodge,4.58,.38,1.6);
  each('lodge', p => {
    const [x,,z] = p(0,0,0); doors.push([x,z]);
    for (const side of [-1,1]) for (const [x0,y0,x1,y1,front] of [[0,9.05,4.2,4.85,1.22],[3.25,5.75,8.37,4.1,0]]) {
      const roof = t => [side*(x0+(x1-x0)*t),y0+(y1-y0)*t+.18,front+.08];
      // 경사에 맞춘 눈 지붕: 앞처마에서 뒤까지 한 장으로 잇는다.
      const angle = Math.atan2(y0-y1,x1-x0), len = hypot(x1-x0,y1-y0);
      lodge.merge(box(front+9.9,.18,len+.26,white,SNOW),xf(side*(x0+x1)/2,(y0+y1)/2+.16,(front-9.7)/2,side*PI/2,1,1,1,angle));
      for (let i = 1; i <= 12; i++) {
        const [u,v,w] = roof(i/12);
        if (!lite || i%2) hang(lodge,u,v,w);
        bulb(p(u,v-.26,w),.083);
      }
    }
  });
  const B = W.BRIDGE, span = B.z0-B.z1, bridge = groups.get('bridge').mesh;
  for (const x of [-B.w/2,B.w/2]) {
    const rail = t => [x,W.bridgeY(t)+1,span*t];
    bridge.merge(sweep(rail,48,.18,.08,white,SNOW),xf(0,0,0));
    for (let i = 0; i <= 65; i++) {
      const [u,v,w] = rail(i/65);
      if (i%2 && !lite) hang(bridge,u*1.05,v,w);
      bulb([B.x-u,v+.1,B.z0-w],.067);
    }
  }
  each('lantern', p => bulb(p(.42,2.05,0),.15));
  const fence = groups.get('fence');
  if (fence) fence.mesh.merge(box(2.08,.07,.105,white,SNOW),xf(0,.83,0));
  each('fence', p => { for (let i = -2; i <= 2; i++) bulb(p(i*.43,.75+.04*i*i,.06),.055); });

  // tree/pine/bush의 이름과 배율을 보존해 두 렌더러의 flora가 눈나무·솔잎·열매 카드를 공유한다.
  for (let id = 0; id < 2; id++) each('pine'+id, (p,x,z) => {
    if (hypot(x,z)>44 && hypot(x-W.LODGE_GATE.x,z-W.LODGE_GATE.z)>17 && W.pathDist(x,z)>8) return;
    const top = (6+3*rng(31+id*17)())*1.1+1.3;
    for (let i = 0; i < (lite ? 18 : 32); i++) {
      const t = i/(lite ? 18 : 32), a = 7*PI*t, radius = 2.26*(1-t)**.82+.29;
      bulb(p(sin(a)*radius,top*(.14+.79*t),cos(a)*radius),.061);
    }
  });
}

// 공유 정점에 한 번씩만 손자국을 새긴다.
function ball(radius, n) {
  const m = sphere(radius,n,white,SNOW);
  for (let k = 0; k < m.v.length; k += 10) {
    const x = m.v[k+3], y = m.v[k+4], z = m.v[k+5];
    const f = 1+.027*sin(5*x+3*z)*cos(8*y-2*x)+.013*sin(13*z+8*x+7*y);
    // 손으로 누른 굴곡을 따라 법선도 기울이고 덩이가 맞닿는 아래쪽은 푸르게 물들인다.
    const dx = .135*cos(5*x+3*z)*cos(8*y-2*x)+.054*sin(5*x+3*z)*sin(8*y-2*x)+.104*cos(13*z+8*x+7*y);
    const dy = -.216*sin(5*x+3*z)*sin(8*y-2*x)+.091*cos(13*z+8*x+7*y);
    const dz = .081*cos(5*x+3*z)*cos(8*y-2*x)+.169*cos(13*z+8*x+7*y);
    const fade = .54*smooth(.20,.65,radius), contact = smooth(.22,.87,-y);
    const nx=x-dx*fade, ny=y-dy*fade, nz=z-dz*fade, len=hypot(nx,ny,nz);
    m.v[k+3]=nx/len; m.v[k+4]=ny/len; m.v[k+5]=nz/len;
    for (let j = 0; j < 3; j++) {
      m.v[k+j] *= f;
      m.v[k+6+j] *= 1-(.35-.10*j)*contact;
    }
  }
  return m;
}
function body(lite) {
  const m = new Mesh(), n = lite ? 7 : 12;
  m.merge(ball(.82,n),xf(0,.69,0)); m.merge(ball(.63,n),xf(0,1.49,0));
  m.merge(ball(1,5),xf(0,.055,0,0,.87,.17,.82));
  for (const s of [-1,1]) {
    const branch = { colour: twig };
    tube(m,[[s*.46,1.39,0],[s*.88,1.64,.09],[s*1.29,1.99,.04]],[.07,.041,.019],6,0,branch);
    tube(m,[[s*.88,1.64,.09],[s*1.22,1.69,.17]],[.037,.015],5,0,branch);
    tube(m,[[s*1.07,1.8,.066],[s*1.08,2.07,.09]],[.031,.01],5,0,branch);
  }
  for (const y of [1.32,1.59]) m.merge(sphere(.069,4,coal,GLASS),xf(0,y,.62,0,1,.93,.76));
  return m;
}
function scarf(color) {
  const m = lathe([[.39,1.68],[.585,1.72],[.59,1.83],[.52,1.98],[.31,1.93]],18,color,CLOTH);
  m.merge(torus(.555,.024,18,4,white,CLOTH),xf(0,1.91,0));
  const tail = t => [.26+.11*t,1.87-.99*t,.46+.31*t+.04*sin(7*t)];
  tube(m,[0,.24,.47,.74,1].map(tail),[.12,.115,.112,.11,.12],8,CLOTH,{colour:color});
  for (const t of [.73,.84]) tube(m,[t,t+.043].map(tail),[.118,.12],8,CLOTH,{colour:white});
  for (let i = -2; i <= 2; i++) m.merge(cyl(.016,.02,.17,4,i%2 ? color : white,CLOTH),xf(.37+.04*i,.74,.79));
  return m;
}
function face(id, lite) {
  const m = ball(.5,lite ? 7 : 11), color = wool[id];
  // 눈·코도 머리와 한 덩이로 회전한다. 토끼 전용 얼굴 애니메이션 재질을 쓰지 않는다.
  for (const s of [-1,1]) {
    const x = s*(.169+.009*(id%3)), wink = id===3 && s===1;
    m.merge(sphere(.066,4,coal,SNOW),xf(x,.065,.461,s*.28,1,wink ? .34 : 1.18,.85));
    if (!wink) m.merge(sphere(.018,3,white,SNOW),xf(x-.014,.091,.512-s*.005));
    m.merge(sphere(.081,3,[1,.28,.32],SNOW),xf(s*.276,-.043,.415,s*.57,1,.61,.33));
    if (id===8) {
      m.merge(ball(1,6),xf(s*.2,.68,0,s*PI/2,.126,.49,.12,.19));
      m.merge(sphere(1,4,[.98,.35,.41],SNOW),xf(s*.21,.737,.09,s*PI/2,.036,.321,.065,.19));
    }
  }
  // 코는 눈 속에서 시작하고 끝으로 갈수록 휜다. 단면의 얕은 홈은 멀리서 생략한다.
  const root = lite ? [[.092,0],[.085,.12],[.016,.34],[0,.36]] :
    [[.09,0],[.096,.067],[.079,.083],[.086,.094],[.058,.19],[.046,.20],[.05,.21],[.019,.34],[0,.36]];
  const carrot = lathe(root,8,[.99,.18,.012],SNOW);
  for (let k=0; k<carrot.v.length; k+=10) {
    const t = carrot.v[k+1]/.36;
    carrot.v[k] += .038*t*t*(id%2 ? -1 : 1);
    carrot.v[k+2] += .053*t*t;
    carrot.v[k+7] += .075*t;
  }
  m.merge(carrot,xf(0,-.012,.459,0,1,1,1,1.42));
  for (let i = -2; i <= 2; i++) {
    const x = i*.087, y = -.19+.022*i*i*(1-id%3*.38)+.009*i*(id%2);
    m.merge(sphere(.029,3,coal,SNOW),xf(x,y,Math.sqrt(.25-x*x-y*y)));
  }
  if (id === 8) return m;
  if (id%3 === 0) {
    const height = .83-id*.026;
    m.merge(lathe([[.28,.33],[.56,.35],[.56,.405],[.34,.42],[.37,height],[0,height]],18,coal),xf(0,0,0));
    m.merge(lathe([[.35,.424],[.358,.53]],18,color),xf(0,0,0));
    m.merge(ball(1,4),xf(-.03,height,.008,0,.394,.059,.38));
    if (!lite) for (const s of [-1,1]) {
      m.merge(sphere(1,3,evergreen,SNOW),xf(.172+s*.082,.52,.32,s*PI/2,.036,.126,.05,.86));
      m.merge(sphere(.044,3,red,GLASS),xf(.17+.03*s,.48+.024*s,.35));
    }
  } else {
    const peak = .65+id*.025, lean = id%3===1 ? .18 : -.09;
    m.merge(lathe([[.44,.19],[.49,.32],[.34,.51],[.05,peak]],16,color,SNOW),xf(0,0,0,PI/2,1,1,1,lean));
    m.merge(torus(.437,.066,16,5,white),xf(0,.257,0,PI/2,1,1,1,lean));
    m.merge(ball(.113,4),xf(peak*sin(lean),peak*cos(lean),0));
  }
  return m;
}

export function snowmen(W, houses, add, obstacle, lite) {
  function place(id,x,z,yaw,s) {
    const y = W.height(x,z);
    add('snowman', () => body(lite),x,y,z,yaw,s,s,id/10);
    add('scarf'+id, () => scarf(wool[id]),x,y,z,yaw,s,s,id/10,false);
    // 머리의 seed는 정면 각도. 원본 인스턴스 외에 매 프레임 갱신할 상태가 없다.
    add('snowHead'+id, () => face(id,lite),x,y+2.24*s,z,yaw,s,s,yaw);
    obstacle(x,z,.82*s);
  }
  place(0,-5,20,.27,1);
  for (let i = 0; i < houses.length; i += 8) {
    const [x,,z,a] = houses.slice(i,i+4), index = i/8;
    const u = index===2 ? 3.2 : -3.6, v = index===2 ? 4.2 : 3.4;
    place(index+1,x+u*cos(a)+v*sin(a),z-u*sin(a)+v*cos(a),a-u*.095,[.69,.83,.77,.65,.86,.72,.8][index]);
  }
  const B = W.BRIDGE;
  place(8,B.x-3.3,B.z0+1,1.08,.73); place(8,B.x+3.35,B.z1-1,-1.17,.74);
}

export function turnHeads(protos, player, dt) {
  const ease = 1-Math.exp(-3.6*dt);
  for (const p of protos) {
    if (!p.name.startsWith('snowHead')) continue;
    const a = p.src;
    for (let k = 0; k < a.length; k += 8) {
      const dx = player.x-a[k], dz = player.z-a[k+2], d2 = dx*dx+dz*dz, home = a[k+7];
      let angle = 0;
      if (d2 < 81) {
        const rel = Math.atan2(dx,dz)-home;
        const yaw = Math.atan2(sin(rel),cos(rel));
        // 등 뒤를 지나갈 때 좌우로 갑자기 뒤집히지 않게 시선을 잠시 거둔다.
        angle = clamp(yaw,-1.38,1.38)*smooth(81,25,d2)*smooth(PI,2.45,Math.abs(yaw));
      }
      a[k+3] += (home+angle-a[k+3])*ease;
    }
  }
}
