// 토끼 플레이어: 입력, 이동, 충돌, 깡충 애니메이션, 3인칭 카메라
import { loadLevel, RUN_SPEED, multiplier, rabbitScale, hopRate } from './growth.js';
import { LAMB_SEASON, WINTER } from './season.js';
import { clamp } from './math.js';
import { snowContact } from './winter-fx.js';
import { lambMeshes, lambEarPose, lambTilt } from './lamb.js';
import { CUR } from './realm.js';
import { rabbitBody, rabbitHead, rabbitEar, rabbitLeg } from './rabbit.js';
import { addDynamic } from './draw.js';
import { EXPRESS_MS } from './signals.js';
import { MAXR } from './net.js';

const keys = new Set();
export const indoors = (x=P.x,z=P.z) => !!CUR.W.INDOORS || !!CUR.W.indoorsAt?.(x,z);
// 변신은 지역을 이동할 때만 유지하고, 새로 접속하면 항상 토끼로 시작한다.
export const P = { lamb: false, level: loadLevel(), ex: 0, exAt: -Infinity, choosing: false, x: 0, y: 0, z: 68, ry: Math.PI, vy: 0, jumpScale: 1, speed: 0, ground: true, hop: 0, vx: 0, vz: 0, fade: 0 };
export const touch = { x:0, z:0, jump:false, tap:false };
const fingers = new Map();
export function clearInput() {
  keys.clear(); fingers.clear();
  touch.x=touch.z=P.speed=0;
  touch.jump=touch.tap=false;
}
export const DEFAULT_DIST = 5.5;
const CLOSE_DIST=2.72;
export const zoom = factor => { CAM.dist=Math.min(22,Math.max(CLOSE_DIST,CAM.dist*factor)); };
const paused = () => P.choosing || P.lock || P.lock2 || P.travel || P.help || P.out;
export const CAM = { yaw: 0, pitch: 0.32, dist: DEFAULT_DIST, x: 0, y: 5, z: 80, tx: 0, ty: 1, tz: 68, fov: 0.95, free: false };
let detailCount, renderer, listening = false;
let revealUntil=0, reveal=0, revealYaw=0;
export function changeCostume() {
  if(!LAMB_SEASON) return;
  P.lamb=!P.lamb;
  // A short portrait without changing the movement heading, zoom setting or input.
  revealYaw=CAM.yaw;
  revealUntil=performance.now()+3200;
}
const DETAIL_LIMIT = 4;
const N = 1 + MAXR; // 나 + 다른 접속자

// 그리는 방식을 바꿀 때도 다시 부른다. 위치는 그대로 두고 토끼 메시와 새 캔버스의 입력만 연결한다.
export function initPlayer(R, canvas) {
  if (!listening) { P.y = CUR.W.groundY(P.x, P.z); CAM.yaw = P.ry + Math.PI; }
  renderer=R; fingers.clear();
  if (R.rabbits) return;
  const makeParts=(detail,n)=>({
    body: addDynamic(R, rabbitBody(detail), n), head: addDynamic(R, rabbitHead(detail), n),
    ear: addDynamic(R, rabbitEar(detail), n*2), front: addDynamic(R, rabbitLeg(false,detail), n*2),
    back: addDynamic(R, rabbitLeg(true,detail), n*2),
  });
  R.rabbits=[makeParts(!R.plain,DETAIL_LIMIT),makeParts(false,N)];
  R.bodies=R.rabbits.map(p=>p.body);
  if (!listening) addEventListener('keydown', (e) => { if (paused() || e.target.matches?.('button,input')) return; keys.add(e.code); if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault(); });
  if (!listening) addEventListener('keyup', (e) => keys.delete(e.code));
  listening = true;
  // 캔버스에서 시작한 손가락만 추적해 조이스틱·점프와 독립적으로 조작한다.
  canvas.addEventListener('pointerdown', e => {
    if (CAM.free || paused() || fingers.size>=2) return;
    canvas.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, {x:e.clientX,y:e.clientY});
  });
  for (const name of ['pointerup','pointercancel','lostpointercapture']) {
    canvas.addEventListener(name, e => fingers.delete(e.pointerId));
  }
  canvas.addEventListener('pointermove', e => {
    const p=fingers.get(e.pointerId);
    if (!p || CAM.free || paused()) return;
    if (fingers.size===2) {
      const [a,b]=fingers.values(), other=p===a?b:a;
      const prev=Math.hypot(p.x-other.x,p.y-other.y), next=Math.hypot(e.clientX-other.x,e.clientY-other.y);
      if (prev>12 && next>12) zoom(prev/next);
    } else {
      const sensitivity=e.pointerType==='touch' ? Math.min(.011,4/innerWidth) : .005;
      CAM.yaw -= (e.clientX-p.x)*sensitivity;
      CAM.pitch = Math.min(1.25,Math.max(-.15,CAM.pitch+(e.clientY-p.y)*sensitivity*.8));
    }
    p.x=e.clientX; p.y=e.clientY;
  });
  canvas.addEventListener('wheel', (e) => { if (!CAM.free) zoom(1 + e.deltaY * 0.001); e.preventDefault(); }, { passive: false });
}

export const isDown = (c) => keys.has(c);

function blocked(x, z) {
  if (Math.abs(x) > 168 || Math.abs(z) > 168) return true;
  if (CUR.W.onBridge(x, z) >= 0) return false;
  return CUR.W.blocked(x, z, P.y); // 세계별 금지 구역 (천국: 연못 깊은 곳)
}

let g0 = 0;
// 발밑 높이: 층이 있는 세계(유배지 복도·계단)는 현재 높이 기준으로 고름
const GY = (x, z) => (CUR.W.floorAt ? CUR.W.floorAt(x, z, P.y) : CUR.W.groundY(x, z));
// 이동 가능: 낭떠러지로는 내려가고, 0.45m 이하 턱은 넘고, 공중에선 토끼 높이 기준(점프로 넘기)
function ok(x, z) { if (blocked(x, z) || (CUR.W.rail && CUR.W.rail(x, z, P.y, P.x, P.z))) return false; const g = GY(x, z), b = Math.max(g0, P.y); return g < g0 - 2 || g - b < 0.45 || (g - g0) / Math.max(1e-3, Math.hypot(x - P.x, z - P.z)) < 1.1; }
function moveHorizontal(vx, vz, dt) {
  let nx = P.x + vx * dt, nz = P.z + vz * dt;
  // 경사 제한 + 막힌 곳: 축별 미끄러짐
  g0 = GY(P.x, P.z);
  if (!ok(nx, nz)) {
    // 점프 정점 부근에서 가구 턱에 앞발이 닿으면 한 번만 몸을 끌어올린다.
    // 바닥에서 걷거나 단순히 떨어질 때는 발동하지 않는다.
    if (indoors() && P.canClimb && Math.abs(P.vy)<=2.5) {
      const gap=GY(nx,nz)-P.y;
      if (gap>0 && gap<=.6) {
        const gravity=19*P.jumpScale;
        P.vy=Math.max(P.vy, Math.sqrt(2*gravity*gap)+gravity*.03);
        P.canClimb=false;
      }
    }
    if (ok(nx, P.z)) nz = P.z; else if (ok(P.x, nz)) nx = P.x; else { nx = P.x; nz = P.z; }
  }
  // 원기둥 장애물 밀어내기
  const pr = 0.45;
  for (let oi = 0; oi < CUR.W.OBSTACLES.length; oi++) { const o = CUR.W.OBSTACLES[oi];
    const dx = nx - o[0], dz = nz - o[1], rr = o[2] + pr;
    if (Math.abs(dx) > rr || Math.abs(dz) > rr) continue;
    const d = Math.hypot(dx, dz);
    if (d < rr && d > 1e-4) { nx = o[0] + (dx / d) * rr; nz = o[1] + (dz / d) * rr; }
  }
  P.x = nx; P.z = nz;
}
let gaitSpeed=0;
export function updatePlayer(dt) {
  if (CAM.free) { gaitSpeed=0; return; }
  const oldX=P.x, oldZ=P.z, supported=P.ground;
  const stick=Math.hypot(touch.x,touch.z);
  let ix=stick>.16?touch.x:0, iz=stick>.16?touch.z:0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) iz += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) iz -= 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;
  const run = stick>.83 || keys.has('ShiftLeft') || keys.has('ShiftRight');
  if (paused()) { ix = 0; iz = 0; } // 게임 창이 열려 있으면 멈춤
  const fx = -Math.sin(CAM.yaw), fz = -Math.cos(CAM.yaw); // 카메라 정면 (수평)
  let mx = fx * iz - fz * ix, mz = fz * iz + fx * ix;
  const ml = Math.hypot(mx, mz);
  const target = ml > 0 ? (run ? RUN_SPEED : 3.6) * multiplier(P.level, indoors()) : 0;
  if (ml > 0) {
    mx /= ml; mz /= ml;
    const want = Math.atan2(mx, mz);
    let d = want - P.ry; d = Math.atan2(Math.sin(d), Math.cos(d));
    P.ry += d * Math.min(1, dt * 10);
  }
  // 입력을 놓았을 때 고단계 토끼가 여러 미터 밀려나지 않게 한다.
  const response = target ? 8 : 8 * Math.sqrt(multiplier(P.level, indoors()));
  P.speed += (target - P.speed) * Math.min(1, dt * response);
  const vx = Math.sin(P.ry) * P.speed, vz = Math.cos(P.ry) * P.speed;
  // 한 번의 이동 판정을 기본 달리기 0.05초 거리 이내로 제한한다.
  const steps = Math.max(1, Math.ceil(P.speed * dt / (RUN_SPEED * .05)));
  for (let i = 0; i < steps; i++) moveHorizontal(vx, vz, dt / steps);
  // 점프/중력
  const gy = GY(P.x, P.z);
  // 아주 짧은 탭도 다음 프레임에 한 번은 받는다.
  const jump = touch.tap || touch.jump || keys.has('Space'); touch.tap=false;
  // 이륙할 때의 성장 배율로 초속과 중력을 함께 키워 체공 시간은 유지한다.
  if (P.ground) {
    P.canClimb = false;
    P.jumpScale = 1; // 점프 없이 턱에서 내려갈 때는 기본 중력
    if (jump && !paused()) {
      P.canClimb = indoors();
      P.jumpScale = multiplier(P.level, indoors());
      P.vy = 6.2 * P.jumpScale;
      P.ground = false;
    }
  }
  P.vy -= 19 * P.jumpScale * dt; P.y += P.vy * dt;
  if (P.y <= gy) { P.y = gy; P.vy = 0; P.ground = true; P.canClimb = false; }
  else if (P.ground && P.y - gy < 0.35) { P.y = gy; P.vy = 0; } // 내리막 붙기
  else P.ground = false;
  // 구름바다(천국)·용암(지옥)으로 떨어지면 세계의 복귀 지점으로
  if (!P.travel && P.y < (CUR.W.FALL_Y ?? CUR.W.FLOOR_Y - 4)) {
    // 천국도에서 떨어지면 지옥도로, 지옥도에서 떨어지면 유배지로 (유배지는 쇠창살 안이라 떨어질 곳이 없다)
    const DOWN = { heaven: 'hell', hell: 'exile' }[CUR.W.NAME];
    if (DOWN && window.__warp && !P.out) {
      P.vy = 0; P.y = CUR.W.FLOOR_Y; P.falls = (P.falls || 0) + 1;
      const t = document.getElementById('toast'); if (t) { t.textContent = DOWN === 'hell' ? '🔥 천국도에서 떨어졌어요! 지옥도로 추락…' : '⛓️ 지옥도에서 떨어졌어요! 유배지로 끌려가요…'; t.style.opacity = 1; clearTimeout(t._h); t._h = setTimeout(() => { t.style.opacity = 0; }, 2600); }
      window.__warp(DOWN); return;
    }
    const S = CUR.W.SPAWN;
    P.fade = 1; P.x = S.x; P.z = S.z; P.vy = 0; P.speed = 0; P.ry = S.ry;
    P.y = CUR.W.groundY(P.x, P.z) + 3; P.ground = false;
    CAM.yaw = S.ry + Math.PI; P.falls = (P.falls || 0) + 1; // 떨어진 횟수(알림·테스트용)
    const t = document.getElementById('toast'); if (t) { t.textContent = CUR.W.NAME === 'exile' ? '⛓️ 탈출은 불가능해요! 유배동으로 돌아와요' : CUR.W.NAME === 'hell' ? '🔥 용암에 빠졌어요! 지옥도 시작 자리로 돌아와요' : '☁️ 구름 아래로 떨어졌어요! 시작 자리로 돌아와요'; t.style.opacity = 1; clearTimeout(t._h); t._h = setTimeout(() => { t.style.opacity = 0; }, 2200); }
  }
  if (P.fade > 0) P.fade = Math.max(0, P.fade - dt * 1.2);
  // 벽·장애물이 막은 거리는 걸음에 넣지 않는다. 이동·통신 속도는 그대로 둔다.
  gaitSpeed=dt>0 ? Math.min(P.speed,Math.hypot(P.x-oldX,P.z-oldZ)/dt) : 0;
  if (P.ground) {
    // 깡충 위상 .5는 앞발 착지(눈 밟는 소리와 공유). 공중에서는 걸음 정지.
    if (!supported) P.hop=Math.floor(P.hop+.5)+.5;
    else P.hop+=dt*hopRate(gaitSpeed,P.level,indoors());
  }
}

// 부위 인스턴스 기록 (사전 할당 배열에 직접). seed = 외형 번호(털·목도리·크기)
function put(arr, i, x, y, z, ry, sx, sy, sz, seed) {
  const k = i * 8; arr[k] = x; arr[k + 1] = y; arr[k + 2] = z; arr[k + 3] = ry; arr[k + 4] = sx; arr[k + 5] = sy; arr[k + 6] = sz; arr[k + 7] = seed;
}
const AT = new Float64Array(3);
let sR = 0, cR = 1, byR = 0, xR = 0, zR = 0;
function at(lx, ly, lz) { AT[0] = xR + lx * cR + lz * sR; AT[1] = byR + ly; AT[2] = zR - lx * sR + lz * cR; return AT; }
// 접속자마다 다른 외형: 0–7 털색, 8단계 목도리 색, 3단계 크기 (localStorage에 저장)
export const LOOK = (() => {
  let sv=null; try { sv=localStorage.getItem('rabbit-heaven-look'); } catch {}
  let v = sv === null ? -1 : Number(sv);
  if (!(v >= 0 && v < 192)) { v = (Math.random() * 192) | 0; try { localStorage.setItem('rabbit-heaven-look', v); } catch {} }
  return v;
})();
// 32바이트 인스턴스 유지. 음수 구간의 유효 23비트에 외형 6, 좌우 9, 앞뒤 8비트를 저장한다.
function tilt(look, roll, pitch) {
  const z = Math.max(0,Math.min(511,Math.round(roll*80)+256));
  const x = Math.max(0,Math.min(255,Math.round(pitch*100)+128));
  return -(1024 + ((look&63)*131072 + z*256 + x)/8192);
}
// Only allocate on the first visible sheep. Both species share the near-detail budget.
function lambParts(R,detail,n) {
  const parts={used:0};
  for(const [part,mesh] of Object.entries(lambMeshes(detail))) {
    parts[part]=addDynamic(R,mesh,part==='head'||part==='body'?n:n*2);
  }
  R.bodies.push(parts.body);
  return parts;
}
// 렌더링 전용. 착지한 발의 월드 좌표는 다음 발구름까지 유지한다.
const poses=new WeakMap();
function motion(actor,x,y,z,S,time,ground,photo) {
  let p=poses.get(actor);
  if(!p) {
    p={feet:Array.from({length:4},()=>({}))};
    poses.set(actor,p);
  }
  const reset=p.world!==CUR.W || p.id!==actor.id || p.lamb!==actor.lamb || p.scale!==S ||
    p.photo!==photo || time<p.time || time-p.time>.25 || (x-p.x)**2+(z-p.z)**2>1.6*S*S;
  p.landed=!reset && !p.ground && ground;
  if(reset || !ground) p.impact=-Infinity;
  if(p.landed) p.impact=time;
  p.x=x; p.y=y; p.z=z; p.time=time; p.world=CUR.W; p.id=actor.id;
  p.ground=ground; p.photo=photo; p.scale=S; p.lamb=actor.lamb; p.reset=reset;
  return p;
}

// 한 주기 중 지지 구간은 지면에 고정, 나머지 구간은 다리를 접어 앞으로 회수한다.
// 양은 대각선 두 발씩, 토끼는 앞발 한 쌍을 먼저 딛고 뒷발로 밀어낸다.
function leg(batch,idx,p,n,angle) {
  const {ry,hop,stride,moving,look,glow,bob,flight,compression,near}=p;
  const back=n>=2, side=(n&1)?1:-1, lamb=p.lamb, foot=p.feet[n], S=p.scale;
  const pair=lamb ? (n===0 || n===3 ? 0 : 1) : +back;
  const start=lamb ? pair*.5 : .5+pair*.20;
  const u=hop-start-Math.floor(hop-start);
  const stance=lamb ? clamp(.74/Math.max(.1,stride),.28,.5) : back?.30:.24;
  const swing=Math.max(0,(u-stance)/(1-stance));
  const lift=Math.sin(Math.PI*swing)**2;
  const reach=stride*stance*.5*(swing ? -Math.cos(Math.PI*swing) : 1-2*u/stance);
  const length=lamb?.526:back?.38:.45, toe=lamb?.025:back?.082:.048;
  const wide=lamb ? (back?.184:.162) : (back?.242:.123);
  const base=lamb ? (back?-.359:.321) : (back?-.201:.318);
  const raise=Math.min(1,angle), spread=side*(wide+.12*raise)*S;
  const yaw=ry+side*(lamb?.04:.065);
  const ahead=(base+reach+.065*raise)*S;
  const x=xR+cR*spread+sR*ahead+Math.sin(yaw)*toe*S;
  const z=zR-sR*spread+cR*ahead+Math.cos(yaw)*toe*S;
  const planted=p.ground && !angle && bob<=.001 && (u<=stance || !moving);
  // 한 번에 멀리 이동하거나 방향이 급변한 경우 관절이 몸에서 떨어지지 않게 한다.
  const locked=planted && foot.planted && !p.reset && moving && !p.landed &&
    (x-foot.x)**2+(z-foot.z)**2<.18*.18*S*S;
  foot.strike=planted && !p.reset && (p.landed || (moving && !foot.planted && u<=stance));
  foot.planted=planted;
  if(!locked) { foot.x=x; foot.z=z; foot.ry=yaw; }
  const W=p.world;
  const height=near && !p.photo && p.ground ? (W.floorAt ? W.floorAt(foot.x,foot.z,p.y) : W.groundY(foot.x,foot.z)) : p.y;
  const slope=clamp((height-p.y)/S,-.18,.18);
  const sy=1-.09*compression-.45*slope;
  const pitch=Math.round(100*(p.ground ? -reach*(lamb?1.65:back?1.18:1.56)+lift*moving*(back?.23:-.15) :
    (lamb ? (back?.66:-.76) : (back?.49:-.53))*flight))*.01;
  // 셰이더와 같은 0.01라디안 단위로 돌린 발바닥 윤곽 중 가장 낮은 점을 맞춘다.
  const c=Math.cos(pitch)*sy, s=Math.sin(pitch);
  const sole=lamb ? Math.max(.526*c+Math.max(.093*s,-.046*s),.522*c+Math.max(.108*s,-.052*s)) :
    back ? Math.max(.38*c+.082*s,.371*c+Math.max(.304*s,-.081*s),.333*c+Math.max(.367*s,-.158*s)) :
      Math.max(.45*c+.048*s,.441*c+Math.max(.14*s,-.051*s),.41*c+Math.max(.178*s,-.075*s));
  const dz=S*(toe*c/sy-length*sy*s);
  const up=p.ground ? moving*lift*(lamb?.123:.11)+flight : .105*flight;
  foot.y=height; foot.lift=up+raise*.2+Math.max(0,bob);
  put(batch.arr,idx,foot.x-dz*Math.sin(foot.ry),p.y+S*(slope+sole+up+raise*.2+bob),
    foot.z-dz*Math.cos(foot.ry),foot.ry,S,S*sy,S,tilt(look,side*angle,pitch)*glow);
}

// 몸짓은 렌더링 좌표만 바꾼다. 충돌, 이동, 대결 거리는 바뀌지 않는다.
export function poseOne(slot, x, y, z, ry, speed, hop, ground, look, time, actor, photo=false) {
  let pawL=0, pawR=0, bow=0, squash=0, bob=0, sway=0, ears=0;
  if (actor.ex>6) {
    const u=Math.min(1,Math.max(0,(time*1000-actor.exAt)/EXPRESS_MS));
    const t=2*Math.PI*u, fade=Math.min(1,u*8,(1-u)*8), beat=Math.sin(3*t)*fade;
    switch (actor.ex) {
      case 7: pawR=2.5*fade+.56*Math.sin(5*t)*fade; ears=.27*beat; ry+=.38*fade; break;
      case 8: bow=Math.sin(t/2)**2; ears=.55*bow; squash=-.24*bow; break;
      case 9: pawL=pawR=2.45*fade+.2*beat; squash=.12*fade; bob=.09*beat; ears=.35*fade; break;
      case 10: ry+=t-Math.sin(t); pawL=pawR=1.5*fade; ears=.43*fade; break;
      case 11: bob=.56*Math.abs(beat); squash=.12*fade-.23*Math.cos(6*t)*fade; pawL=pawR=1.8*fade; break;
      case 12: sway=.15*beat; ry+=.58*beat; ears=.45*beat; pawL=1.6*fade+beat; pawR=1.6*fade-beat; squash=.09*Math.sin(6*t)*fade; break;
    }
  }
  // 내 토끼와 근거리 친구만 잔털을 쓴다. 여럿이 겹쳐도 상세 메시 수는 제한한다.
  const inside=indoors(x,z), S=rabbitScale(look,actor.level,inside);
  const d2=(CAM.x-x)**2+(CAM.z-z)**2+(CAM.y-y-S)**2;
  const budget=renderer.quality<.6 ? 1 : renderer.quality<.95 ? 2 : DETAIL_LIMIT;
  const near=slot===0 || (d2<42*S*S && detailCount<budget);
  if(actor.lamb && !renderer.lambs) {
    renderer.lambs=[lambParts(renderer,!renderer.plain,DETAIL_LIMIT),lambParts(renderer,false,N)];
  }
  const parts=(actor.lamb?renderer.lambs:renderer.rabbits)[near?0:1];
  const tp=time+((actor.id ?? 0)%101)*.37;
  if(near) detailCount++;
  slot=parts.used++;
  sR=Math.sin(ry); cR=Math.cos(ry);
  const floor=near && !photo && (actor!==P || !ground) ? (CUR.W.floorAt ? CUR.W.floorAt(x,z,y) : CUR.W.groundY(x,z)) : y;
  if(actor!==P && y-floor>.055*S) ground=false;
  const p=motion(actor,x,y,z,S,time,ground,photo);
  const rate=hopRate(speed,actor.level,inside), stride=rate && ground ? speed/(rate*S) : 0;
  speed /= multiplier(actor.level,inside);
  const moving=rate ? Math.min(1,speed/3) : 0, idle=1-moving;
  const ph=hop*2*Math.PI;
  const air=ground ? moving*Math.max(0,Math.sin(ph)) : near ? clamp((y-floor)/(.38*S),0,1) : 1;
  const push=ground ? moving*Math.cos(ph) : 0;
  const elapsed=time-p.impact;
  const impact=elapsed<.25 ? (1-elapsed*4)**2*Math.cos(elapsed*19) : 0;
  const compression=impact+moving*(ground ? Math.max(0,-Math.sin(ph*(actor.lamb?2:1)))**2*.42 : 0);
  const breath=tp*3.25+.32*Math.sin(tp*1.42);
  const breathe=ground ? .016*idle*(Math.sin(breath)+.18*Math.sin(2*breath)) : 0;
  const sq=1+squash+breathe-.106*compression+(actor.lamb ? -.018*moving+.01*air : -.043*moving+.055*air);
  // 부호와 가수(외형·관절)는 그대로 두고 지수에 성장 단계를 담는다.
  const glow=2 ** actor.level;
  xR=x+cR*sway*S; zR=z-sR*sway*S;
  const bounce=ground ? (actor.lamb?.033*moving*Math.sin(ph)**2:air*(.124+.01*speed)) : 0;
  byR=y+S*(bob+bounce);
  put(parts.body.arr,slot,xR,byR,zR,ry,S/Math.sqrt(sq),S*sq,S*(1+(actor.lamb?.018:.092)*air),tilt(look,0,0)*glow);

  // 무언가를 듣고 고개를 돌릴 때 양쪽 귀의 뿌리도 함께 회전한다.
  const listen=idle*Math.max(0,Math.sin(tp*1.13))**4;
  const turn=idle*.083*Math.sin(tp*.88)+.29*listen*Math.sin(tp*.61);
  const nod=.037*Math.sin(tp*2.1)*idle+.15*listen+.28*bow-.095*push+.115*impact-.52*breathe;
  const hy=(actor.lamb?1.097:1.026)*sq-.048*bow-.033*listen, hz=(actor.lamb?.431:.354)+.097*moving+.103*bow;
  let h=at(0,hy*S,hz*S);
  put(parts.head.arr,slot,h[0],h[1],h[2],ry+turn,S,S,S,tilt(look,actor.lamb?lambTilt(tp,listen):0,nod)*glow);
  const rootZ=-.087*Math.cos(nod)+.155*Math.sin(nod);
  const rootY=hy+.155*Math.cos(nod)+.087*Math.sin(nod);
  p.flight=ground ? (actor.lamb?0:bounce) : air;
  p.ry=ry; p.hop=hop; p.stride=stride; p.moving=moving; p.look=look;
  p.glow=glow; p.bob=bob; p.compression=compression; p.near=near;
  for(let e=0;e<2;e++) {
    const side=e?1:-1, idx=slot*2+e;
    const flick=Math.max(0,Math.cos(tp*1.68+side*1.93))**32;
    if(actor.lamb) {
      const ear=lambEarPose(side,tp,turn,nod,flick,listen,push,air,ears);
      h=at(S*ear.x,S*(hy+ear.y),S*(hz+ear.z));
      put(parts.ear.arr,idx,h[0],h[1],h[2],ry+turn,S,S,S,tilt(look,ear.roll,ear.pitch)*glow);
    } else {
      const spread=.176+.048*side+.044*Math.sin(tp*1.46+side)+.26*flick+ears;
      const fold=-.22+.084*side-.53*moving-.17*air+.105*push+.23*flick+nod;
      h=at(S*(side*.088*Math.cos(turn)+rootZ*Math.sin(turn)),rootY*S,
        S*(hz+rootZ*Math.cos(turn)-side*.088*Math.sin(turn)));
      put(parts.ear.arr,idx,h[0],h[1],h[2],ry+turn+side*(.24+.27*flick+.25*listen),S,S,S,
        tilt(look,-side*spread,fold)*glow);
    }

    leg(parts.front,idx,p,e,e?pawR:pawL);
    leg(parts.back,idx,p,e+2,0);
  }
  if(WINTER && near && !photo && !renderer.plain && renderer.realm?.W===CUR.W && CUR.W.NAME==='heaven') {
    if(actor===P) renderer.pawPose=p;
    snowContact(renderer,p,floor,addDynamic,tilt);
  }
}
function countParts(parts,n) {
  parts.body.count=parts.head.count=n;
  parts.ear.count=parts.front.count=parts.back.count=n*2;
}
export function setRabbitCount(n) {
  if(!n && renderer.snowMarks) renderer.snowMarks.count=0;
  for(const parts of renderer.rabbits) countParts(parts,n?parts.used:0);
  if(renderer.lambs) for(const parts of renderer.lambs) countParts(parts,n?parts.used:0);
}
export function poseRabbit(time, photo=false) {
  detailCount=0;
  renderer.pawPose=null;
  if(renderer.snowMarks) renderer.snowMarks.count=0;
  for(const parts of renderer.rabbits) parts.used=0;
  if(renderer.lambs) for(const parts of renderer.lambs) parts.used=0;
  if(photo) return poseOne(0,0,1.6,10,0,0,0,true,LOOK,time,P,true);
  const d=revealYaw-P.ry;
  const yaw=reveal ? P.ry+reveal*Math.atan2(Math.sin(d),Math.cos(d)) : P.ry;
  poseOne(0,P.x,P.y,P.z,yaw,Math.min(P.speed,gaitSpeed),P.hop,P.ground,LOOK,time,P);
}

export function updateCamera(dt) {
  if (CAM.free || P.speed>.1 || !P.ground || paused() || Math.abs(CAM.yaw-revealYaw)>.05) {
    revealUntil=reveal=0;
  }
  if (CAM.free) return;
  if(revealUntil) {
    const left=(revealUntil-performance.now())/1000;
    const u=Math.max(0,Math.min(1,left*2,(3.2-left)*2.6));
    reveal=u*u*(3-2*u);
    if(left<=0) revealUntil=0;
  }
  const distanceSetting=CAM.dist+(CLOSE_DIST-CAM.dist)*reveal;
  // 가까이 볼 때 얼굴에 시선을 맞추고, 기본 탐험 시야는 유지한다.
  const close=Math.max(0,(DEFAULT_DIST-distanceSetting)/(DEFAULT_DIST-CLOSE_DIST));
  // 기본 구도에 성장분만 더해 커진 모습이 보이면서 확대 방향도 유지한다.
  const base = rabbitScale(LOOK, 0), extra = rabbitScale(LOOK, P.level, indoors()) - base;
  const dist = (indoors() ? Math.min(distanceSetting, 10) : distanceSetting) + extra * (2.3 + .35 * close);
  const height = 1.3 + close * (.895 * base - 1.3) + extra * (1 - .105 * close);
  const tx = P.x, ty = P.y + height, tz = P.z;
  const pitch=CAM.pitch+(.105-CAM.pitch)*reveal;
  const cp = Math.cos(pitch);
  let x = tx + Math.sin(CAM.yaw) * cp * dist, z = tz + Math.cos(CAM.yaw) * cp * dist;
  let y = ty + Math.sin(pitch) * dist;
  y = Math.max(y, CUR.W.groundY(x, z) + 0.6, CUR.W.FLOOR_Y + 1);
  const k = Math.min(1, dt * 12);
  CAM.x += (x - CAM.x) * k; CAM.y += (y - CAM.y) * k; CAM.z += (z - CAM.z) * k;
  CAM.tx = tx; CAM.ty = ty; CAM.tz = tz;
  // 시작 언덕이 카메라를 밀어 올려도 별이 상단 버튼 아래로 보이도록 한다.
  // 걸어 내려가거나 시점을 돌리면 토끼의 원래 시선으로 부드럽게 복귀한다.
  if (CAM.winterIntro) {
    const distance = Math.hypot(tx - CUR.W.SPAWN.x, tz - CUR.W.SPAWN.z);
    const fade = Math.max(0, 1 - distance / 13);
    const facing = Math.max(0, Math.cos(CAM.yaw) * 3 - 2);
    const tilt = Math.max(0, 1 - Math.abs(CAM.pitch - .06) / .24);
    CAM.ty += Math.min(1.55, Math.max(0, CAM.y - ty - .27)) * fade * facing * tilt * (1 - close);
    if (!fade || !facing || !tilt || CAM.dist <= CLOSE_DIST) CAM.winterIntro = false;
  }
  // 이동 중 보간한 시선도 벽과 가구를 통과하지 않게 한다. 등 뒤가 좁으면 위에서 본다.
  const hit = CUR.W.cameraBlocked;
  if (hit) {
    const dx=CAM.x-tx, dy=CAM.y-ty, dz=CAM.z-tz;
    const n=Math.ceil(Math.hypot(dx,dy,dz)/.18);
    for (let i=1;i<=n;i++) {
      if (!hit(tx+dx*i/n,ty+dy*i/n,tz+dz*i/n)) continue;
      const a=(i-1)/n;
      CAM.x=tx+dx*a; CAM.y=ty+dy*a; CAM.z=tz+dz*a;
      if (Math.hypot(dx*a,dz*a)<2.4) {
        const lift=ty+Math.min(4.5, dist*.8);
        while (CAM.y<lift && !hit(CAM.x,CAM.y+.15,CAM.z)) CAM.y+=.15;
        // 바로 위를 볼 때도 카메라의 수평 방향을 잃지 않는다.
        if (!a) { CAM.x+=Math.sin(CAM.yaw)*.01; CAM.z+=Math.cos(CAM.yaw)*.01; }
      }
      break;
    }
  }
}
