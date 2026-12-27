import { validLevel, hopRate, MAX_SPEED } from './growth.js';
import { byId } from './schools.js';
import { school } from './ranking.js';
// 다른 접속자 토끼 동기화: 공개 MQTT(WebSocket) 중계, 가입·서버 불필요
// - 방마다 기존 인원을 우선하고 동시 입장자는 임시 접속 ID 순서로 분산한다. 전용 서버 없는 목표 정원이다.
// - 메시지 32바이트: id u32, x y z ry speed f32, look 10bit + 공개 학교 22bit, nick u32(대기 게임·접속 번호)
import { EXPRESS_MS, preferences, playExpression, validExpression } from './signals.js';
import { packNick, waitKind } from './match.js';
import { NICK } from './names.js';
const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
const testing = ['localhost','127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).has('schoolTest');
const BASE = testing ? 'arthong1/ace-check/v1' : 'arthong1/rabbit-heaven/v1';
const RB = testing ? 'arthong1/testSchools/' : 'arthong1/rh2/';            // 방 주제 접두 (짧게 = 트래픽 절약)
const ROOM_CAP = 100; // 본인 포함, 세계별 각 방의 목표 인원
const testCap = testing && Math.floor(Number(new URLSearchParams(location.search).get('cap')));
export const CAP = testCap > 0 ? Math.min(ROOM_CAP, testCap) : ROOM_CAP;
const ROOMS = 60, PROBE = 2300;
export const MAXR = 110;         // 동시에 그리는 다른 토끼 수 (동시 입장 여유분)

// 원격 토끼 풀 (사전 할당)
export const REMOTE = [];
for (let i = 0; i < MAXR; i++) REMOTE.push({ lamb: false, lambAt: 0, level: 0, ex: 0, exAt: -Infinity, id: 0, x: 0, y: 0, z: 0, ry: 0, speed: 0, tx: 0, ty: 0, tz: 0, try: 0, tspeed: 0, look: 0, nick: 0, hop: 0, seen: 0, alive: false, fresh: true });
export const NET = { state: '연결 중', wait: '', ticket: null, channel: '', count: 0, room: 0, id: (Math.random() * 0xffffffff) >>> 0 };

const te = new TextEncoder();
const str = (s) => { const b = te.encode(s); const o = new Uint8Array(2 + b.length); o[0] = b.length >> 8; o[1] = b.length & 255; o.set(b, 2); return o; };
function pkt(t, ...parts) {
  let n = 0; for (const p of parts) n += p.length;
  const L = []; let x = n; do { let d = x % 128; x = Math.floor(x / 128); if (x) d |= 128; L.push(d); } while (x);
  const o = new Uint8Array(1 + L.length + n); o[0] = t; o.set(L, 1);
  let k = 1 + L.length; for (const p of parts) { o.set(p, k); k += p.length; }
  return o;
}

let ws = null, bi = 0, pid = 1, rx = new Uint8Array(0), retry = 1000, pingT = 0;
const out = new ArrayBuffer(32), outF = new Float32Array(out), outU = new Uint32Array(out), outB = new Uint8Array(out);
const byeB = new Uint8Array(4); new DataView(byeB.buffer).setUint32(0, NET.id, true);
const byeTopic = str(BASE + '/bye');
// 개인 수신함: 자동 매칭·대결 등 짧은 JSON (내 id로 된 주제)
const INB = te.encode(BASE + '/u/' + NET.id);
let onMsg = null, onDeparture = null;
export function onPeerDeparture(fn) { onDeparture=fn; }
export function onDirect(fn) { onMsg = fn; }
export function sendDirect(id, obj) { obj.from = NET.id; send(pkt(0x30, str(BASE + '/u/' + id), te.encode(JSON.stringify(obj)))); }
export const netOnline = () => joined && !!(ws && ws.readyState === 1 && NET.state === '온라인');

let retryTimer, connectTimer;
function connect() {
  if (stopped) return;
  const url = BROKERS[bi % BROKERS.length];
  if (!bi) NET.state = '연결 중';
  try { ws = new WebSocket(url, 'mqtt'); } catch { return later(); }
  connectTimer = setTimeout(() => ws?.close(), 10000);
  ws.binaryType = 'arraybuffer';
  ws.onopen = () => {
    // CONNECT: clean session + 유언(나가면 bye 주제로 내 id)
    ws.send(pkt(0x10, str('MQTT'), new Uint8Array([4, 0x06, 0, 30]), str('rh' + NET.id.toString(36) + (Math.random() * 1e6 | 0)), byeTopic, new Uint8Array([0, 4]), byeB));
  };
  ws.onmessage = (e) => feed(new Uint8Array(e.data));
  ws.onclose = () => {
    clearTimeout(connectTimer);
    // A live opponent stays on this broker. Retry it once before rotating.
    const resume = joined;
    ws = null; rx = new Uint8Array(0); roomTopic = null; resetRoom();
    later(resume);
  };
  ws.onerror = () => { try { ws.close(); } catch {} };
}
let stopped = false;
// 게임 아웃: 연결을 끊고 다시 붙지 않는다 (다시 접속 = 새로고침)
export function netStop() { stopped = true; clearTimeout(retryTimer); clearTimeout(connectTimer); NET.state = '게임 아웃'; for (const r of REMOTE) r.alive = false; try { send(pkt(0x30, byeTopic, byeB)); send(new Uint8Array([0xe0, 0])); ws && ws.close(); } catch {} }
function later(resume = false) {
  if (stopped) return;
  NET.state = '재연결 중 · 혼자 가능';
  if (!resume) bi++;
  retryTimer = setTimeout(connect, retry * (0.75 + Math.random() * 0.5));
  retry = Math.min(15000, retry * 2);
}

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
    clearTimeout(connectTimer);
    if (stopped) return;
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
      try {
        const m = JSON.parse(new TextDecoder().decode(pb));
        // 판정 담당 토끼도 다른 참가자와 동일한 수신 순서로 종을 친다.
        if (m && (m.from !== NET.id || (m.t==='bell' && m.data?.kind==='ring'))) onMsg?.(m);
      } catch {}
      return;
    }
    const p = body.subarray(2 + tl);
    const dv = new DataView(p.buffer, p.byteOffset, p.length);
    if (p.length === 4) {
      if (t!==0x30 || tl!==byeTopic.length-2 || !byeTopic.every((v,i)=>body[i]===v)) return;
      const id=dv.getUint32(0,true);
      if (id!==NET.id) onDeparture?.(id);
      for (const r of REMOTE) if (r.alive && r.id===id) r.alive=false;
      return;
    }
    if (p.length !== 16 && p.length !== 32 && p.length !== 5 && p.length !== 6) return;
    // 지금 방의 메시지만 (방을 옮기는 중 도착한 이전 방 메시지 무시)
    if (!roomTopic || tl !== roomTopic.length - 2) return;
    for (let j = 0; j < tl; j++) if (body[2 + j] !== roomTopic[2 + j]) return;
    const id = dv.getUint32(0, true); if (id === NET.id) return;
    // 대기표: 세션 ID, 대기 종류, 논리 순번, 신청 번호. 위치를 확인한 같은 방만.
    if (p.length === 16) {
      const kind = waitKind(dv.getUint32(4,true)), order = dv.getUint32(8,true), nonce = dv.getUint32(12,true);
      if (t !== 0x30 || !kind || !order || order > 0x7fffffff || !nonce) return;
      const r = REMOTE.find(q => q.alive && q.id === id && q.wait === kind);
      if (r) r.ticket = {order,nonce,seen:performance.now()};
      return;
    }
    // 6바이트: 4바이트 임시 ID + 구분자. 학교·위치·닉네임을 보내지 않는다.
    if (p.length === 6) {
      // 구버전의 크기와 학교 번호가 달라지지 않도록 모습은 별도로 알린다.
      if (t === 0x30 && p[4] === LAMB && p[5] <= 1) {
        for (const r of REMOTE) if (r.alive && r.id === id) {
          r.lamb = p[5] === 1; r.lambAt = performance.now(); break;
        }
        return;
      }
      // 성장 신호는 이미 같은 방에서 확인한 토끼에만 적용한다.
      if (t === 0x30 && p[4] === GROWTH && validLevel(p[5])) {
        for (const r of REMOTE) if (r.alive && r.id === id) { r.level = p[5]; break; }
        return;
      }
      if (!joined && t === 0x30 && p[4] === 82 && p[5] === 1 && id < NET.id && ahead.size < CAP * ROOMS) ahead.add(id);
      return;
    }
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
    if (!(Math.abs(x) < 400 && Math.abs(y) < 400 && Math.abs(z) < 400 && Math.abs(ry) < 1e4 && sp >= 0 && sp <= MAX_SPEED)) return;
    if (!joined) ahead.delete(id); // 먼저 입장한 토끼를 두 번 세지 않는다.
    let r = null, free = null, old = null;
    for (const q of REMOTE) { if (q.alive && q.id === id) { r = q; break; } if (!q.alive && !free) free = q; if (!old || q.seen < old.seen) old = q; }
    if (!r) { r = free || old; r.lamb = false; r.lambAt = 0; r.level = 0; r.ex = 0; r.exAt = -Infinity; r.id = id; r.alive = true; r.fresh = true; }
    r.tx = x; r.ty = y; r.tz = z; r.try = ry; r.tspeed = sp; const appearance = dv.getUint32(24, true);
    r.look = appearance & 1023; r.school = byId.has(appearance >>> 10) ? appearance >>> 10 : 0; const info = dv.getUint32(28, true);
    if (r.fresh || r.wait !== waitKind(info)) r.ticket = null;
    r.nick = info % 10000000; r.wait = waitKind(info); r.seen = performance.now();
    if (r.fresh) { r.x = x; r.y = y; r.z = z; r.ry = ry; r.speed = sp; r.fresh = false; }
  }
}
const u16 = (n) => new Uint8Array([n >> 8 & 255, n & 255]);
function send(b) { if (ws && ws.readyState === 1) ws.send(b); }
let RT = 'x', room = 1, roomTopic = null, probeT = 0, joined = false;
// 채팅 본문 없이 [접속 ID 4바이트, 표현 번호 1바이트]만 전송. 저장·재전송하지 않는다.
export function sendExpression(id) {
  if (!netOnline() || !roomTopic || stopped || !validExpression(id)) return;
  const signal = new Uint8Array(5); signal.set(byeB); signal[4]=id;
  send(pkt(0x30,roomTopic,signal));
}
const RK = { block: 'b', lodge: 'd', heaven: 'h', hell: 'l', exile: 'x' };
const bye = () => send(pkt(0x30, byeTopic, byeB));
// 위치 전송 전 두 차례만 알린다. 뒷순서 토끼는 자기보다 앞선 대기자 수만 필요하다.
const claim = new Uint8Array([...byeB, 82, 1]);
const ahead = new Set();
let claims = 0, claimAt = 0, fullRuns = 0;
function resetRoom() {
  joined = false; NET.wait = ''; NET.ticket = null; NET.channel = ''; NET.room = 0; NET.count = 0; ahead.clear(); claims = 0;
  for (const r of REMOTE) r.alive = false;
}
// 방 옮기기: 이전 방 구독 해제, 새 방 구독, 잠깐 인원 세기
function joinRoom(n) {
  if (roomTopic) { if (joined) bye(); send(pkt(0xa2, u16(pid++), roomTopic)); }
  resetRoom();
  room = n; probeT = performance.now(); pubT = 0;
  claimAt = probeT + 250 + Math.random() * 300;
  if (n === 1) fullRuns = 0;
  roomTopic = str(RB + RT + room);
  send(pkt(0x82, u16(pid++), roomTopic, new Uint8Array([0])));
  pid &= 0x7fff; if (!pid) pid = 1;
}
function probeRoom(now) {
  // 백그라운드 탭이 오래 멈췄다면 오래된 명단으로 입장하지 않는다.
  if (now - probeT > PROBE + 2000) { joinRoom(room); return; }
  if (now - probeT < PROBE || !claims) {
    if (claims < 2 && now >= claimAt) {
      send(pkt(0x30, roomTopic, claim));
      claims++; claimAt = probeT + 1250 + Math.random() * 300;
    }
    return;
  }
  const occupied = REMOTE.reduce((n, r) => n + Number(r.alive), 0);
  const offset = Math.floor((occupied + ahead.size) / CAP);
  if (!offset) {
    joined = true; NET.room = room; NET.channel = RT + room; ahead.clear();
    return;
  }
  // 한꺼번에 들어오는 경우 한 방씩 순회하지 않고 바로 목표 방으로 간다.
  // 이미 찬 방이 여럿 이어지면 뒤쪽으로 탐색 범위를 늘린다.
  fullRuns = occupied >= CAP ? fullRuns + 1 : 0;
  const skip = Math.max(offset, 2 ** Math.min(4, Math.max(0, fullRuns - 2)));
  if (room < ROOMS) joinRoom(Math.min(ROOMS, room + skip));
  else {
    fullRuns = 0;
    joinRoom(1 + Math.floor(Math.random() * (ROOMS - 1)));
  }
}
// 세계를 건너면 그 세계의 1번 방부터 다시 찾는다 (빈 방이 생기면 자연히 모인다)
export function netRealm(name) {
  RT = RK[name] || 'x';
  if (ws && ws.readyState === 1 && NET.state === '온라인') joinRoom(1); else roomTopic = null;
}

// 구버전의 위치·학교·매칭 형식은 유지한다. 단계 변경 직후와 새로 온 친구를 위해 2초마다 알린다.
const GROWTH = 71; // 'G' (입장 대기 'R'과 구분)
const growthSignal = new Uint8Array([...byeB, GROWTH, 0]);
const LAMB = 76; // 'L'
const lambSignal = new Uint8Array([...byeB, LAMB, 0]);
let growthT = 0, lambT = 0;
let lastTicket, ticketAt = 0;
let lastWait = '', pubT = 0, lx = 1e9, lz = 1e9, lry = 0;
// 이동 중 최대 4회/초, 24명 이상일 때 최대 2회/초, 정지 시 2초마다. 대결 신호는 지연시키지 않는다.
export function netUpdate(dt, now, P, look) {
  if (!stopped && ws && ws.readyState === 1 && NET.state === '온라인') {
    if (!roomTopic) joinRoom(1);
    if (!joined) probeRoom(now);
    const moved = Math.abs(P.x - lx) + Math.abs(P.z - lz) + Math.abs(P.ry - lry) > 0.05 || P.speed > 0.1 || !P.ground;
    const interval = !moved ? 2000 : NET.count >= 23 ? 500 : 250;
    const level = validLevel(P.level) ? P.level : 0;
    const lamb = P.lamb ? 1 : 0, costumeChanged = lambSignal[5] !== lamb;
    const changed = growthSignal[5] !== level;
    if (joined && (!pubT || now - pubT >= interval || ((changed || costumeChanged || NET.wait !== lastWait || NET.ticket !== lastTicket) && now - pubT >= 120)) && ws.bufferedAmount < 8192) {
      const first = !pubT, waitChanged = NET.wait !== lastWait;
      pubT = now; lx = P.x; lz = P.z; lry = P.ry;
      outU[0] = NET.id; outF[1] = P.x; outF[2] = P.y; outF[3] = P.z; outF[4] = P.ry; outF[5] = P.speed; outU[6] = (look & 1023) | ((school.public ? school.id : 0) << 10); lastWait = NET.wait; outU[7] = packNick(NICK.code, lastWait);
      send(pkt(0x30, roomTopic, outB));
      if (lastWait && NET.ticket && (first || waitChanged || NET.ticket !== lastTicket || now-ticketAt >= 1500)) {
        const {order,nonce} = NET.ticket;
        const signal = new Uint32Array([NET.id,packNick(0,lastWait),order,nonce]);
        send(pkt(0x30,roomTopic,new Uint8Array(signal.buffer)));
        ticketAt = now;
      }
      lastTicket = NET.ticket;
      if (costumeChanged || (lamb && (first || now - lambT >= 2000))) {
        lambSignal[5] = lamb; lambT = now;
        send(pkt(0x30, roomTopic, lambSignal));
      }
      if (changed || (level && (first || now - growthT >= 2000))) {
        growthSignal[5] = level; growthT = now;
        send(pkt(0x30, roomTopic, growthSignal));
      }
    }
    if (now - pingT > 20000) { pingT = now; send(new Uint8Array([0xc0, 0])); }
  }
  // 보간 + 시간 초과 제거
  const k = Math.min(1, dt * 7); // 위치 수신 사이를 부드럽게 잇기
  let n = 0;
  for (let i = 0; i < MAXR; i++) {
    const r = REMOTE[i]; if (!r.alive) continue;
    if (r.ex && (preferences.hidden || now-r.exAt >= EXPRESS_MS)) r.ex=0;
    if (r.lamb && now - r.lambAt > 6500) r.lamb = false; // 복귀 신호 유실 대비
    if (now - r.seen > 6000) { r.alive = false; continue; }
    r.x += (r.tx - r.x) * k; r.y += (r.ty - r.y) * k; r.z += (r.tz - r.z) * k;
    let d = r.try - r.ry; d = Math.atan2(Math.sin(d), Math.cos(d)); r.ry += d * k;
    r.speed += (r.tspeed - r.speed) * k;
    r.hop += dt * hopRate(r.speed, r.level, RT === RK.lodge || RT === RK.block);
    n++;
  }
  NET.count = n;
}

export function startNet() {
  if (new URLSearchParams(location.search).has('solo')) { NET.state = '혼자 모드'; return; }
  connect();
  addEventListener('pagehide', () => { send(pkt(0x30, byeTopic, byeB)); send(new Uint8Array([0xe0, 0])); });
}
