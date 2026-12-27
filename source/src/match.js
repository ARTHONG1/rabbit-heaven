// 32바이트 위치 메시지의 마지막 칸. 이전 버전도 % 10000000으로 같은 토끼 번호를 읽는다.
const kinds = ['', 'omok', 'gugu', 'rps', 'point', 'memory', 'carrot'];
export const groups = new Map();
for (const role of ['host','member']) for (let cap=3;cap<=8;cap++) {
  for (let n=1;n<=cap;n++) {
    const key = `${role}:${n}:${cap}`;
    groups.set(key,{role,n,cap,open:role==='host' && n<cap});
    kinds.push(key);
  }
}
// 기존 게임과 모집 인원 번호를 유지한다.
kinds.push('chess','baduk','kingdom');
// 무거운 13의 고정 정원 모집과 구분한다. 한 팀당 대표 한 명만 모집 수에 포함.
export const bellGroups = new Map();
for (const role of ['host','member']) for (let n=1;n<=4;n++) {
  const key = `bell:${role}:${n}`;
  bellGroups.set(key,{role,n,open:role==='host' && n<4});
  kinds.push(key);
}
kinds.push('baseball','equation');
export function packNick(nick, kind) {
  return nick + Math.max(0,kinds.indexOf(kind)) * 10000000;
}
export const waitKind = value => kinds[Math.floor(value / 10000000)] || '';
export const available = (r, kind, t) => r.alive && r.wait === kind && t - r.seen < 4000;

// 기기별 시각을 비교하지 않고, 방 안에서 이미 받은 대기표 뒤에 줄을 선다.
// 동시에 신청해 순번이 같으면 세션 ID 순. 재신청은 새 nonce로 구별한다.
export function ticket(players,t) {
  let last = 0;
  for (const r of players) if (queued(r,r.wait,t)) last = Math.max(last,r.ticket.order);
  return {order:Math.min(0x7fffffff,last+1), nonce:1+Math.floor(Math.random()*0xfffffffe)};
}
export const queued = (r,kind,t) => available(r,kind,t) && !!r.ticket && t-r.ticket.seen < 4500;
export const earlier = (a,b) => a.ticket.order < b.ticket.order ||
  (a.ticket.order === b.ticket.order && a.id < b.id);
export function elapsed(ms) {
  const seconds = Math.max(0,Math.floor(ms/1000));
  return [Math.floor(seconds/60),seconds%60].map(n=>String(n).padStart(2,'0')).join(':');
}

export class Search {
  constructor(kind, t) {
    this.kind = kind; this.started = t;
    this.until = t + 180000;
  }
  reset() { this.id = null; this.offer = null; this.ticket = null; }
  focus(players, cooldown, t) {
    let best;
    for (const r of players) {
      if (!queued(r,this.kind,t) || cooldown.get(r.id) > t) continue;
      if (!best || earlier(r,best)) best = r;
    }
    if (this.id !== best?.id || this.target !== best?.ticket.nonce) {
      this.offer = null; this.id = best?.id; this.target = best?.ticket.nonce; this.since = t;
    }
    // 잠깐 명단을 모은 뒤 서로를 선택한 두 사람만 예약한다.
    return best && t-this.since >= 450 && t < this.until ? best : null;
  }
}
