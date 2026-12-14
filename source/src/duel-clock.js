// 경과 시간만 주고받는다. 상대방 기기의 performance.now() 원점과는 무관하다.
export const GRACE = 1000;
export class OmokClock {
  constructor(time) {
    this.started = time;
    this.bank = [0,300000,300000];
    this.player = 1;
    this.missed = [false,false,false];
    this.passed = 0;
    this.turn = 0;
    this.loser = 0;
  }
  get deadline() { return this.started + Math.min(60000,this.bank[this.player]); }
  remaining(p,t) {
    return this.bank[p] - (this.player === p ? Math.max(0,Math.min(t,this.deadline)-this.started) : 0);
  }
  move(t,spent=t-this.started) {
    if (this.loser || !Number.isFinite(spent) || spent<0 || this.started+spent>=this.deadline || t>=this.deadline+GRACE) return false;
    this.missed[this.player]=false;
    this.passed=0;
    this.turn++;
    this.bank[this.player]-=spent;
    this.spent=spent;
    this.started=t;
    this.player=3-this.player;
    return true;
  }
  // 넘긴 차례도 번호를 소비하지만 돌은 추가하지 않는다. 3은 양쪽 방치.
  pass(t,remote=false) {
    if (this.loser || t<this.deadline-(remote?GRACE:0)) return false;
    const p=this.player;
    this.spent=Math.min(60000,this.bank[p]);
    this.bank[p]-=this.spent;
    if (this.passed) this.loser=3;
    else if (!this.bank[p] || this.missed[p]) this.loser=p;
    this.missed[p]=true;
    this.passed=p;
    this.turn++;
    this.started=t;
    this.player=3-p;
    return true;
  }
}

// 시간 초과 뒤에도 연속으로 같은 색 돌을 놓을 수 있어 돌의 순번으로 색을 정하지 않는다.
export class OmokGame extends OmokClock {
  constructor(time,size) {
    super(time);
    this.size=size;
    this.board=new Uint8Array(size*size);
    this.stones=[];
    this.winner=0;
  }
  place(i,t,spent) {
    const p=this.player;
    if (this.winner || !Number.isInteger(i) || this.board[i]!==0 || !this.move(t,spent)) return false;
    this.board[i]=p;
    this.stones.push(i);
    const n=this.size;
    for (const [dx,dy] of [[1,0],[0,1],[1,1],[1,-1]]) {
      let count=1;
      for (const s of [-1,1]) {
        let x=i%n, y=Math.floor(i/n);
        for (;;) {
          x+=dx*s; y+=dy*s;
          if (x<0 || x>=n || y<0 || y>=n || this.board[y*n+x]!==p) break;
          count++;
        }
      }
      if (count>=5) { this.winner=p; break; }
    }
    if (!this.winner && this.stones.length===this.board.length) this.winner=3;
    return true;
  }
  packet() {
    return {turn:this.turn, cell:this.passed ? -1 : this.stones.at(-1), spent:this.spent};
  }
  receive(m,t) {
    if (this.winner || m.turn!==this.turn+1) return false;
    if (m.cell===-1) return this.pass(t,true);
    return Number.isFinite(m.spent) && this.place(m.cell,t,m.spent);
  }
}
export function seconds(ms) { return Math.max(0,Math.ceil(ms/1000)); }
export function mmss(ms) {
  const n=seconds(ms);
  return `${Math.floor(n/60)}:${String(n%60).padStart(2,'0')}`;
}
// -1은 미제출. 둘 다 미제출이면 판수와 승수에 반영하지 않는다.
export function rpsHand(mine,other) {
  if (mine<0 && other<0) return null;
  if (mine<0) return '패';
  if (other<0) return '승';
  if (mine===other) return '무';
  return (mine-other+3)%3===2 ? '승' : '패';
}
export function rpsResult(win,lose,played) {
  if (win<2 && lose<2 && played<7) return undefined;
  return win===lose ? null : win>lose;
}
