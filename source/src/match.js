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
kinds.push('chess','baduk');
export function packNick(nick, kind) {
  return nick + Math.max(0,kinds.indexOf(kind)) * 10000000;
}
export const waitKind = value => kinds[Math.floor(value / 10000000)] || '';
export const available = (r, kind, t) => r.alive && r.wait === kind && t - r.seen < 4000;

// 각자 한 명만 선택한다. 같은 거리라면 ID 순, 양쪽 모두 1초를 채워야 예약 가능.
export class Search {
  constructor(kind, t) {
    this.kind = kind;
    this.until = t + 180000;
  }
  reset() { this.id = null; this.offer = null; }
  focus(players, pos, cooldown, t) {
    let best = null, distance = 4.5 ** 2;
    for (const r of players) {
      if (!available(r, this.kind, t) || cooldown.get(r.id) > t) continue;
      const d = (r.tx-pos.x)**2 + (r.tz-pos.z)**2;
      if (d < distance || (d === distance && (!best || r.id < best.id))) {
        distance = d; best = r;
      }
    }
    if (this.id !== best?.id) {
      this.reset(); this.id = best?.id; this.since = t;
    }
    return best && t - this.since >= 1000 && t < this.until ? best : null;
  }
}
