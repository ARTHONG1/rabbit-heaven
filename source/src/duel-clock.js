// 경과 시간만 주고받는다. 상대방 기기의 performance.now() 원점과는 무관하다.
export const GRACE = 1000;
export class OmokClock {
  constructor(time) {
    this.started = time;
    this.bank = [0,180000,180000];
    this.player = 1;
  }
  get deadline() { return this.started + Math.min(60000,this.bank[this.player]); }
  remaining(p,t) {
    return this.bank[p] - (this.player === p ? Math.max(0,Math.min(t,this.deadline)-this.started) : 0);
  }
  move(t,spent=t-this.started) {
    if (!Number.isFinite(spent) || spent<0 || this.started+spent>=this.deadline || t>=this.deadline+GRACE) return false;
    this.bank[this.player]-=spent;
    this.spent=spent;
    this.started=t;
    this.player=3-this.player;
    return true;
  }
}
export function seconds(ms) { return Math.max(0,Math.ceil(ms/1000)); }
export function mmss(ms) {
  const n=seconds(ms);
  return `${Math.floor(n/60)}:${String(n%60).padStart(2,'0')}`;
}
// 동시 입력에서 두 사람이 모두 놓치면 어느 쪽에도 승리를 주지 않는다.
// 개인 시간이 다르면 먼저 만료된 시점의 상태를 판정한다.
export function expired(t,one,two) {
  const first=Math.min(one,two);
  if (t<first+GRACE) return 0;
  return (one===first?1:0)+(two===first?2:0);
}
export function rpsResult(win,lose,played) {
  if (win<2 && lose<2 && played<7) return undefined;
  return win===lose ? null : win>lose;
}
