// 다른 접속자 토끼 동기화: 공개 MQTT(WebSocket) 중계, 가입·서버 불필요
// - 방 나누기: 세계마다 방(채널)이 있고 한 방에 최대 CAP명. 링크는 그대로, 자동 배정
//   새로 들어오면 1번 방을 잠깐 들어보고(인원 세기) 꽉 찼으면 다음 방으로 넘어간다
// - 메시지 32바이트: id u32, x y z ry speed f32, look u32, nick u32(접속 번호)
import { EXPRESS_MS, preferences, playExpression, validExpression } from './signals.js';
import { NICK } from './names.js';
const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
const BASE = 'arthong1/rabbit-heaven/v1';
const RB = 'arthong1/rh2/';            // 방 주제 접두 (짧게 = 트래픽 절약)
export const CAP = Math.min(100, Number(new URLSearchParams(location.search).get('cap')) || 100); // 한 방 최대 인원 (나 포함, ?cap=은 시험용)
const ROOMS = 60, PROBE = 2300;
export const MAXR = 110;         // 동시에 그리는 다른 토끼 수 (동시 입장 여유분)

// 원격 토끼 풀 (사전 할당)
export const REMOTE = [];
for (let i = 0; i < MAXR; i++) REMOTE.push({ ex: 0, exAt: -Infinity, id: 0, x: 0, y: 0, z: 0, ry: 0, speed: 0, tx: 0, ty: 0, tz: 0, try: 0, tspeed: 0, look: 0, nick: 0, hop: 0, seen: 0, alive: false, fresh: true });
export const NET = { state: '연결 중', count: 0, room: 0, id: (Math.random() * 0xffffffff) >>> 0 };

const te = new TextEncoder();
const str = (s) => { const b = te.encode(s); const o = new Uint8Array(2 + b.length); o[0] = b.length >> 8; o[1] = b.length & 255; o.set(b, 2); return o; };
function pkt(t, ...parts) {
  let n = 0; for (const p of parts) n += p.length;
  const L = []; let x = n; do { let d = x % 128; x = Math.floor(x / 128); if (x) d |= 128; L.push(d); } while (x);
  const o = new Uint8Array(1 + L.length + n); o[0] = t; o.set(L, 1);
  let k = 1 + L.length; for (const p of parts) { o.set(p, k); k += p.length; }
  return o;
}

let ws = null, bi = 0, pid = 1, subs = new Set(), rx = new Uint8Array(0), retry = 1000, pingT = 0;
const out = new ArrayBuffer(32), outF = new Float32Array(out), outU = new Uint32Array(out), outB = new Uint8Array(out);
const byeB = new Uint8Array(4); new DataView(byeB.buffer).setUint32(0, NET.id, true);
const byeTopic = str(BASE + '/bye');
// 개인 수신함: 오목 신청·수락·수 등 짧은 JSON (내 id로 된 주제)
const INB = te.encode(BASE + '/u/' + NET.id);
let onMsg = null;
export function onDirect(fn) { onMsg = fn; }
export function sendDirect(id, obj) { obj.from = NET.id; send(pkt(0x30, str(BASE + '/u/' + id), te.encode(JSON.stringify(obj)))); }
export const netOnline = () => !!(ws && ws.readyState === 1 && NET.state === '온라인');

function connect() {
  const url = BROKERS[bi % BROKERS.length];
  NET.state = '연결 중';
  try { ws = new WebSocket(url, 'mqtt'); } catch { return later(); }
  ws.binaryType = 'arraybuffer';
  ws.onopen = () => {
    // CONNECT: clean session + 유언(나가면 bye 주제로 내 id)
    ws.send(pkt(0x10, str('MQTT'), new Uint8Array([4, 0x06, 0, 30]), str('rh' + NET.id.toString(36) + (Math.random() * 1e6 | 0)), byeTopic, new Uint8Array([0, 4]), byeB));
  };
  ws.onmessage = (e) => feed(new Uint8Array(e.data));
  ws.onclose = () => { ws = null; subs.clear(); if (stopped) return; NET.state = '오프라인(재연결 중)'; later(); };
  ws.onerror = () => { try { ws.close(); } catch {} };
}
let stopped = false;
// 게임 아웃: 연결을 끊고 다시 붙지 않는다 (다시 접속 = 새로고침)
export function netStop() { stopped = true; NET.state = '게임 아웃'; for (const r of REMOTE) r.alive = false; try { send(pkt(0x30, byeTopic, byeB)); send(new Uint8Array([0xe0, 0])); ws && ws.close(); } catch {} }
function later() { if (stopped) return; bi++; setTimeout(connect, retry); retry = Math.min(15000, retry * 2); }

function feed(b) {
  if (rx.length) { const m = new Uint8Array(rx.length + b.length); m.set(rx); m.set(b, rx.length); b = m; }
  let k = 0;
  while (k + 2 <= b.length) {
    let len = 0, mul = 1, h = k + 1, ok = false;
    for (let i = 0; i < 4 && h < b.length; i++) { const d = b[h++]; len += (d & 127) * mul; mul *= 128; if (!(d & 128)) { ok = true; break; } }
    if (!ok || h + len > b.length) break;
    onPacket(b[k], b.subarray(h, h + len));
    k = h + len;
  }
  rx = k < b.length ? b.slice(k) : new Uint8Array(0);
}

function onPacket(t, body) {
  const type = t >> 4;
  if (type === 2) { // CONNACK
    if (body[1] !== 0) { ws.close(); return; }
    NET.state = '온라인'; retry = 1000;
    send(pkt(0x82, u16(pid++), byeTopic, new Uint8Array([0]), str(BASE + '/u/' + NET.id), new Uint8Array([1])));
    roomTopic = null; pubT = 0; // 재연결: 1번 방부터 다시 찾기
  } else if (type === 3) { // PUBLISH (QoS0)
    const tl = (body[0] << 8) | body[1];
    let k = 0; if (tl === INB.length) for (; k < tl && body[2 + k] === INB[k]; k++);
    const hasId = (t & 6) !== 0; // QoS1이면 패킷 id 2바이트
    if (tl && k === tl) {
      const pb = body.subarray(2 + tl + (hasId ? 2 : 0));
      if (hasId) send(pkt(0x40, body.subarray(2 + tl, 4 + tl))); // PUBACK
      try { const m = JSON.parse(new TextDecoder().decode(pb)); if (m && onMsg && m.from !== NET.id) onMsg(m); } catch {}
      return;
    }
    const p = body.subarray(2 + tl);
    const dv = new DataView(p.buffer, p.byteOffset, p.length);
    if (p.length === 4) { const id = dv.getUint32(0, true); for (const r of REMOTE) if (r.alive && r.id === id) r.alive = false; return; }
    if (p.length !== 32 && p.length !== 5) return;
    // 지금 방의 메시지만 (방을 옮기는 중 도착한 이전 방 메시지 무시)
    if (!roomTopic || tl !== roomTopic.length - 2) return;
    for (let j = 0; j < tl; j++) if (body[2 + j] !== roomTopic[2 + j]) return;
    const id = dv.getUint32(0, true); if (id === NET.id) return;
    // 표현은 현재 방에서 최근 위치를 확인한 토끼만. 이전 기록(retain), 자유 입력, 낯선 ID는 표시하지 않는다.
    if (p.length===5) {
      if (t!==0x30 || !joined || stopped || preferences.hidden || !validExpression(p[4])) return;
      const now=performance.now();
      for (const r of REMOTE) if (r.alive && r.id===id && now-r.seen<6000) {
        playExpression(r,p[4],now); break;
      }
      return;
    }
    const x = dv.getFloat32(4, true), y = dv.getFloat32(8, true), z = dv.getFloat32(12, true), ry = dv.getFloat32(16, true), sp = dv.getFloat32(20, true);
    if (!(Math.abs(x) < 400 && Math.abs(y) < 400 && Math.abs(z) < 400 && Math.abs(ry) < 1e4 && sp >= 0 && sp < 20)) return;
    let r = null, free = null, old = null;
    for (const q of REMOTE) { if (q.alive && q.id === id) { r = q; break; } if (!q.alive && !free) free = q; if (!old || q.seen < old.seen) old = q; }
    if (!r) { r = free || old; r.ex = 0; r.exAt = -Infinity; r.id = id; r.alive = true; r.fresh = true; }
    r.tx = x; r.ty = y; r.tz = z; r.try = ry; r.tspeed = sp; r.look = dv.getUint32(24, true) & 1023; r.nick = dv.getUint32(28, true) % 10000000; r.seen = performance.now();
    if (r.fresh) { r.x = x; r.y = y; r.z = z; r.ry = ry; r.speed = sp; r.fresh = false; }
  }
}
const u16 = (n) => new Uint8Array([n >> 8 & 255, n & 255]);
function send(b) { if (ws && ws.readyState === 1) ws.send(b); }
let RT = 'x', room = 1, roomTopic = null, probeT = 0, joined = false;
// 채팅 본문 없이 [접속 ID 4바이트, 표현 번호 1바이트]만 전송. 저장·재전송하지 않는다.
export function sendExpression(id) {
  if (!netOnline() || !joined || !roomTopic || stopped || !validExpression(id)) return;
  const signal = new Uint8Array(5); signal.set(byeB); signal[4]=id;
  send(pkt(0x30,roomTopic,signal));
}
const RK = { heaven: 'h', hell: 'l', exile: 'x' };
const bye = () => send(pkt(0x30, byeTopic, byeB));
// 방 옮기기: 이전 방 구독 해제, 새 방 구독, 잠깐 인원 세기
function joinRoom(n) {
  if (roomTopic) { if (joined) bye(); send(pkt(0xa2, u16(pid++), roomTopic)); subs.clear(); }
  room = n; joined = false; probeT = performance.now(); pubT = 0;
  for (const r of REMOTE) r.alive = false;
  roomTopic = str(RB + RT + room);
  send(pkt(0x82, u16(pid++), roomTopic, new Uint8Array([0])));
  pid &= 0x7fff; if (!pid) pid = 1;
  NET.room = 0;
}
// 세계를 건너면 그 세계의 1번 방부터 다시 찾는다 (빈 방이 생기면 자연히 모인다)
export function netRealm(name) {
  RT = RK[name] || 'x';
  if (ws && ws.readyState === 1 && NET.state === '온라인') joinRoom(1); else roomTopic = null;
}

let pubT = 0, lx = 1e9, lz = 1e9, lry = 0;
// 매 프레임 호출: 방 찾기, 내 상태 전송(움직이면 초당 4번, 멈추면 2초마다), 원격 토끼 보간
export function netUpdate(dt, now, P, look) {
  if (!stopped && ws && ws.readyState === 1 && NET.state === '온라인') {
    if (!roomTopic) joinRoom(1);
    if (!joined && now - probeT > PROBE) {
      // 들어본 인원 + 나 > CAP 이면 다음 방
      if (NET.count + 1 > CAP && room < ROOMS) joinRoom(room + 1);
      else { joined = true; NET.room = room; }
    }
    const moved = Math.abs(P.x - lx) + Math.abs(P.z - lz) + Math.abs(P.ry - lry) > 0.05 || P.speed > 0.1 || !P.ground;
    if (joined && now - pubT > (moved ? 250 : 2000)) {
      pubT = now; lx = P.x; lz = P.z; lry = P.ry;
      outU[0] = NET.id; outF[1] = P.x; outF[2] = P.y; outF[3] = P.z; outF[4] = P.ry; outF[5] = P.speed; outU[6] = look; outU[7] = NICK.code;
      send(pkt(0x30, roomTopic, outB));
    }
    if (now - pingT > 20000) { pingT = now; send(new Uint8Array([0xc0, 0])); }
  }
  // 보간 + 시간 초과 제거
  const k = Math.min(1, dt * 7); // 초당 4번 수신 사이를 부드럽게 잇기
  let n = 0;
  for (let i = 0; i < MAXR; i++) {
    const r = REMOTE[i]; if (!r.alive) continue;
    if (r.ex && (preferences.hidden || now-r.exAt >= EXPRESS_MS)) r.ex=0;
    if (now - r.seen > 6000) { r.alive = false; continue; }
    r.x += (r.tx - r.x) * k; r.y += (r.ty - r.y) * k; r.z += (r.tz - r.z) * k;
    let d = r.try - r.ry; d = Math.atan2(Math.sin(d), Math.cos(d)); r.ry += d * k;
    r.speed += (r.tspeed - r.speed) * k;
    r.hop += dt * (r.speed > 0.2 ? 1.48 + r.speed * 0.23 : 0);
    n++;
  }
  NET.count = n;
}

export function startNet() {
  if (new URLSearchParams(location.search).has('solo')) { NET.state = '혼자 모드'; return; }
  connect();
  addEventListener('pagehide', () => { send(pkt(0x30, byeTopic, byeB)); send(new Uint8Array([0xe0, 0])); });
}
