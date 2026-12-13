// 접속 번호가 아닌 현재 방의 세션 ID로만 상대를 고정한다.
export const INVITE_MS = 20000;
export const INBOX = 'rabbit-heaven-invitations';
// 저장된 설정이 없으면 수신. 이전 버전에서 직접 끈 설정은 유지한다.
export const inboxEnabled = value => value === null || value === '1';
export function nearby(players, pos, t, id, range = 4.5) {
  let best, distance = range ** 2;
  for (const r of players) {
    if (!r.alive || t-r.seen >= 4000 || (id !== undefined && r.id !== id)) continue;
    const d = (r.tx-pos.x)**2 + (r.tz-pos.z)**2;
    if (d < distance || (d === distance && (!best || r.id < best.id))) {
      distance = d; best = r;
    }
  }
  return best;
}

// 발신과 수신에 별도 적용. 차단된 시도는 시간을 연장하지 않는다.
export class InviteLimit {
  recent = [];
  quietUntil = 0;
  remaining(id,t) {
    this.recent = this.recent.filter(e => t-e.at < 60000);
    const same = this.recent.find(e => e.id === id);
    const until = Math.max(this.quietUntil, same ? same.at+60000 : 0,
      this.recent.length >= 3 ? this.recent[0].at+60000 : 0);
    return Math.max(0,Math.ceil((until-t)/1000));
  }
  take(id,t) {
    if (this.remaining(id,t)) return false;
    this.recent.push({id,at:t}); this.quietUntil = t+10000;
    return true;
  }
  rest(t) { this.quietUntil = t+20000; }
}
