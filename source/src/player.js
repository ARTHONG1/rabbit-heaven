// 토끼 플레이어: 입력, 이동, 충돌, 깡충 애니메이션, 3인칭 카메라
import * as W from './world.js';
import { rabbitBody, rabbitHead, rabbitEar, rabbitLeg } from './rabbit.js';
import { addDynamic } from './draw.js';

const keys = new Set();
export const P = { x: 0, y: 0, z: 68, ry: Math.PI, vy: 0, speed: 0, ground: true, hop: 0, vx: 0, vz: 0, fade: 0 };
export const CAM = { yaw: 0, pitch: 0.32, dist: 7.5, x: 0, y: 5, z: 80, tx: 0, ty: 1, tz: 68, fov: 0.95, free: false };
let parts;

export function initPlayer(R, canvas) {
  P.y = W.groundY(P.x, P.z);
  CAM.yaw = P.ry + Math.PI;
  parts = {
    body: addDynamic(R, rabbitBody(), 1), head: addDynamic(R, rabbitHead(), 1),
    ear: addDynamic(R, rabbitEar(), 2), front: addDynamic(R, rabbitLeg(false), 2), back: addDynamic(R, rabbitLeg(true), 2),
  };
  addEventListener('keydown', (e) => { keys.add(e.code); if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault(); });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  let drag = false, lx = 0, ly = 0;
  canvas.addEventListener('pointerdown', (e) => { drag = true; lx = e.clientX; ly = e.clientY; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointerup', () => { drag = false; });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    CAM.yaw -= (e.clientX - lx) * 0.005; CAM.pitch = Math.min(1.25, Math.max(-0.15, CAM.pitch + (e.clientY - ly) * 0.004));
    lx = e.clientX; ly = e.clientY;
  });
  canvas.addEventListener('wheel', (e) => { CAM.dist = Math.min(22, Math.max(3, CAM.dist * (1 + e.deltaY * 0.001))); e.preventDefault(); }, { passive: false });
}

export const isDown = (c) => keys.has(c);

function blocked(x, z) {
  if (Math.abs(x) > 168 || Math.abs(z) > 168) return true;
  if (W.onBridge(x, z) >= 0) return false;
  // 연못 깊은 곳 진입 금지 (섬 끝 절벽은 떨어질 수 있음)
  if (Math.hypot((x - W.POND.x) / W.POND.rx, (z - W.POND.z) / W.POND.rz) < 1.1 && W.height(x, z) < W.WATER_Y - 0.35) return true;
  return false;
}

let g0 = 0;
function ok(x, z) { if (blocked(x, z)) return false; const g = W.groundY(x, z); return g < g0 - 2 || (g - g0) / Math.max(1e-3, Math.hypot(x - P.x, z - P.z)) < 1.1; }
export function updatePlayer(dt) {
  if (CAM.free) return;
  let ix = 0, iz = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) iz += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) iz -= 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;
  const run = keys.has('ShiftLeft') || keys.has('ShiftRight');
  const fx = -Math.sin(CAM.yaw), fz = -Math.cos(CAM.yaw); // 카메라 정면 (수평)
  let mx = fx * iz - fz * ix, mz = fz * iz + fx * ix;
  const ml = Math.hypot(mx, mz);
  const target = ml > 0 ? (run ? 7.5 : 3.6) : 0;
  if (ml > 0) {
    mx /= ml; mz /= ml;
    const want = Math.atan2(mx, mz);
    let d = want - P.ry; d = Math.atan2(Math.sin(d), Math.cos(d));
    P.ry += d * Math.min(1, dt * 10);
  }
  P.speed += (target - P.speed) * Math.min(1, dt * 8);
  const vx = Math.sin(P.ry) * P.speed, vz = Math.cos(P.ry) * P.speed;
  let nx = P.x + vx * dt, nz = P.z + vz * dt;
  // 경사 제한 + 막힌 곳: 축별 미끄러짐
  g0 = W.groundY(P.x, P.z);
  if (!ok(nx, nz)) { if (ok(nx, P.z)) nz = P.z; else if (ok(P.x, nz)) nx = P.x; else { nx = P.x; nz = P.z; } }
  // 원기둥 장애물 밀어내기
  const pr = 0.45;
  for (let oi = 0; oi < W.OBSTACLES.length; oi++) { const o = W.OBSTACLES[oi];
    const dx = nx - o[0], dz = nz - o[1], rr = o[2] + pr;
    if (Math.abs(dx) > rr || Math.abs(dz) > rr) continue;
    const d = Math.hypot(dx, dz);
    if (d < rr && d > 1e-4) { nx = o[0] + (dx / d) * rr; nz = o[1] + (dz / d) * rr; }
  }
  P.x = nx; P.z = nz;
  // 점프/중력
  const gy = W.groundY(P.x, P.z);
  if (P.ground && keys.has('Space')) { P.vy = 6.2; P.ground = false; }
  P.vy -= 19 * dt; P.y += P.vy * dt;
  if (P.y <= gy) { P.y = gy; P.vy = 0; P.ground = true; }
  else if (P.ground && P.y - gy < 0.35) { P.y = gy; P.vy = 0; } // 내리막 붙기
  else P.ground = false;
  // 구름바다로 떨어지면 출발 섬으로 부드럽게 복귀
  if (P.y < W.CLOUD_Y - 4) {
    P.fade = 1; P.x = 0; P.z = 60; P.vy = 0; P.speed = 0; P.ry = Math.PI;
    P.y = W.groundY(P.x, P.z) + 3; P.ground = false;
  }
  if (P.fade > 0) P.fade = Math.max(0, P.fade - dt * 1.2);
  // 걷는 동안 깡충 위상
  P.hop += dt * (P.speed > 0.2 ? 2.2 + P.speed * 0.55 : 0);
}

// 부위 인스턴스 기록 (사전 할당 배열에 직접)
function put(arr, i, x, y, z, ry, sx, sy, sz, seed) {
  const k = i * 8; arr[k] = x; arr[k + 1] = y; arr[k + 2] = z; arr[k + 3] = ry; arr[k + 4] = sx; arr[k + 5] = sy; arr[k + 6] = sz; arr[k + 7] = seed;
}
const AT = new Float64Array(3);
let sR = 0, cR = 1, byR = 0;
function at(lx, ly, lz) { AT[0] = P.x + lx * cR + lz * sR; AT[1] = byR + ly; AT[2] = P.z - lx * sR + lz * cR; return AT; }
export function poseRabbit(time) {
  const s = Math.sin(P.ry), c = Math.cos(P.ry);
  sR = s; cR = c;
  const moving = Math.min(1, P.speed / 3);
  const ph = P.hop * Math.PI * 2;
  const lift = P.ground ? Math.max(0, Math.sin(ph)) * 0.32 * moving : 0;
  const sq = 1 + (P.ground ? Math.cos(ph) * 0.07 * moving : 0.05);
  const by = P.y + lift; byR = by;
  const S = 1.0;
  put(parts.body.arr, 0, P.x, by, P.z, P.ry, S / Math.sqrt(sq), S * sq, S, 0.5); parts.body.count = 1;
  const breathe = Math.sin(time * 2.1) * 0.01;
  let h = at(0, 1.08 * sq + breathe, 0.26);
  put(parts.head.arr, 0, h[0], h[1], h[2], P.ry + Math.sin(time * 0.7) * 0.15 * (1 - moving), S, S, S, 0.5); parts.head.count = 1;
  const earSq = 1 + Math.sin(ph + 1.2) * 0.12 * moving + Math.sin(time * 3.1) * 0.02;
  for (let e = 0; e < 2; e++) {
    const side = e ? 1 : -1;
    h = at(0.09 * side, 1.25 * sq + breathe, 0.2 - 0.05 * moving);
    put(parts.ear.arr, e, h[0], h[1], h[2], P.ry + side * 0.12, S, S * earSq, S, e);
  }
  parts.ear.count = 2;
  const stride = Math.sin(ph) * 0.14 * moving;
  for (let e = 0; e < 2; e++) {
    const side = e ? 1 : -1;
    h = at(0.12 * side, 0.4, 0.2 + stride);
    put(parts.front.arr, e, h[0], h[1], h[2], P.ry, S, S, S, e);
    h = at(0.2 * side, 0.36, -0.12 - stride);
    put(parts.back.arr, e, h[0], h[1], h[2], P.ry, S, S, S, e);
  }
  parts.front.count = 2; parts.back.count = 2;
}

export function updateCamera(dt) {
  if (CAM.free) return;
  const tx = P.x, ty = P.y + 1.3, tz = P.z;
  const cp = Math.cos(CAM.pitch);
  let x = tx + Math.sin(CAM.yaw) * cp * CAM.dist, z = tz + Math.cos(CAM.yaw) * cp * CAM.dist;
  let y = ty + Math.sin(CAM.pitch) * CAM.dist;
  y = Math.max(y, W.groundY(x, z) + 0.6, W.CLOUD_Y + 1);
  const k = Math.min(1, dt * 12);
  CAM.x += (x - CAM.x) * k; CAM.y += (y - CAM.y) * k; CAM.z += (z - CAM.z) * k;
  CAM.tx = tx; CAM.ty = ty; CAM.tz = tz;
}
