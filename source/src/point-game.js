// 두 사람이 고른 자리 A·B 사이에 다리 C를 놓는다. 전송 순서와 관계없이 같은 판을 계산한다.
import { GRACE } from './duel-clock.js';
export const SIZE = 15;
const PICK_MS = 30_000, BID_MS = 45_000, BANK_MS = 360_000;
const x = i => i % SIZE, y = i => Math.floor(i / SIZE);
export const free = (board, i) => Number.isInteger(i) && board[i] === 0;
export const total = bids => bids[0] + bids[1] + bids[2];
export const nextBudget = left => 10 + Math.floor(left / 2);
export const validBid = (bids, budget) => Array.isArray(bids) && bids.length === 3 &&
  bids.every(n => Number.isInteger(n) && n >= 1) && total(bids) <= budget;

// 거리가 같으면 위쪽, 그다음 왼쪽 우선. A·B와 겹치지 않게 마지막 세 칸까지 선택한다.
function nearest(board, cx, cy, a, b) {
  let best = -1, dist = Infinity;
  for (let i = 0; i < board.length; i++) {
    if (board[i] || i === a || i === b) continue;
    const d = (x(i) - cx)**2 + (y(i) - cy)**2;
    if (d < dist) { best = i; dist = d; }
  }
  return best;
}

export function bridge(board, a, b) {
  return nearest(board, (x(a) + x(b))/2, (y(a) + y(b))/2, a, b);
}

export function lines(board) {
  const found = [];
  for (let i = 0; i < board.length; i++) {
    const color = board[i];
    if (!color) continue;
    const same = (a,b) => a >= 0 && b >= 0 && a < SIZE && b < SIZE && board[b*SIZE + a] === color;
    for (const [dx,dy] of [[1,0],[0,1],[1,1],[1,-1]]) {
      if (same(x(i)-dx, y(i)-dy)) continue;
      let n = 1;
      while (same(x(i)+n*dx, y(i)+n*dy)) n++;
      if (n >= 5) found.push({ color, start:i, end:i + (n-1)*(dy*SIZE + dx) });
    }
  }
  return found;
}

export class PointGame {
  constructor(me, time) {
    this.me = me;
    this.board = new Uint8Array(SIZE * SIZE);
    this.budget = [0,10,10];
    this.bank = [0,BANK_MS,BANK_MS];
    this.round = 1;
    this.last = [];
    this.lines = [];
    this.outcome = 0; // 1·2 승리, 3 무승부
    this.loser = 0; // 1·2 총시간 소진 또는 연속 방치, 3 승패 없이 종료
    this.dirty = false;
    this.idle = [0,0,0];
    this.start(time);
  }
  start(time) {
    this.first = this.round % 2 ? 1 : 2;
    this.cells = [];
    this.preview = -1;
    this.bids = [1,1,1];
    this.locked = this.peerReady = false;
    this.pickMs = this.bidMs = undefined;
    this.autoPick = [false,false,false];
    this.autoBid = [false,false,false];
    this.started = time;
  }
  get bidding() { return this.cells.length === 3; }
  get picker() { return this.cells.length ? 3 - this.first : this.first; }
  get picking() { return !this.bidding && this.running(this.me); }
  running(p) {
    if (this.outcome || this.loser) return false;
    if (!this.bidding) return p === this.picker;
    return p === this.me ? !this.locked : !this.peerReady;
  }
  get phaseMs() { return this.bidding ? BID_MS : PICK_MS; }
  limit(p) { return Math.min(this.bank[p], this.phaseMs); }
  due(p) { return this.running(p) ? this.started + this.limit(p) : Infinity; }
  get deadline() {
    // 둘 다 확정한 뒤에는 공개 신호 동기화만 기다린다.
    return this.locked && this.peerReady ? this.revealAt : Math.min(this.due(1),this.due(2));
  }
  remaining(p,time) {
    const elapsed = this.running(p) ? Math.max(0,time - this.started) : 0;
    return this.bank[p] - Math.min(elapsed,this.limit(p));
  }
  timeout(time) {
    return (time >= this.due(1) ? 1 : 0) + (time >= this.due(2) ? 2 : 0);
  }
  // 단계 마감은 상대가 보낸 확정을 기다린다. 총시간만 먼저 소진한 쪽을 판정하고,
  // 상대가 먼저 또는 동시에 소진됐다면 마감 직전 전송한 확정을 한 번 더 기다린다.
  expireBank(time) {
    const due = p => this.bank[p] <= this.phaseMs ? this.due(p) : Infinity;
    const mine = due(this.me), other = due(3 - this.me);
    const first = Math.min(mine,other);
    if (!Number.isFinite(first) || time < first + (other === first ? GRACE : 0)) return false;
    this.loser = mine === other ? 3 : mine < other ? this.me : 3 - this.me;
    if (mine === first) this.bank[this.me] = 0;
    if (other === first) this.bank[3 - this.me] = 0;
    this.dirty = true;
    return true;
  }
  get left() { return this.budget[this.me] - total(this.bids); }
  get markers() {
    if (this.preview < 0) return this.cells;
    if (!this.cells.length) return [this.preview];
    return [this.cells[0], this.preview, bridge(this.board, this.cells[0], this.preview)];
  }
  select(i,time = performance.now()) {
    if (!this.picking || time >= this.deadline || !free(this.board,i) || this.cells.includes(i)) return false;
    this.preview = i;
    return true;
  }
  // 각 기기의 시계 원점과 전송 지연이 다르므로 확정한 쪽의 단계별 사용 시간만 차감한다.
  commit(p,time,spent = p === this.me ? time - this.started : undefined,auto = false) {
    if (!this.running(p) || !Number.isFinite(spent) || spent < 0 || spent >= this.bank[p]) return false;
    if (typeof auto !== 'boolean' || (auto ? spent !== this.phaseMs : spent >= this.phaseMs)) return false;
    // 단계 마감 뒤에도 재전송을 받을 수 있다. 총시간 만료는 expireBank에서 먼저 검사한다.
    this.bank[p] -= spent;
    if (auto) this.dirty = true;
    if (this.bidding) {
      this.autoBid[p] = auto;
      if (p === this.me) { this.locked = true; this.bidMs = spent; }
      else this.peerReady = true;
      if (this.locked && this.peerReady) this.revealAt = time;
    } else {
      this.autoPick[p] = auto;
      if (p === this.me) this.pickMs = spent;
    }
    return true;
  }
  pick(i,time) {
    this.preview = -1;
    this.cells.push(i);
    if (this.cells.length === 2) this.cells.push(bridge(this.board, ...this.cells));
    this.started = time;
  }
  confirm(time) {
    if (this.picking && this.preview < 0) return false;
    if (this.bidding && !validBid(this.bids,this.budget[this.me])) return false;
    if (!this.commit(this.me,time)) return false;
    if (this.picking) this.pick(this.preview,time);
    return true;
  }
  // 미리 고른 값은 본인만 안다. 타이머가 늦게 실행돼도 단계 시간만 한 번 차감한다.
  autoConfirm(time) {
    const p = this.me;
    if (this.expireBank(time) || time < this.due(p) || this.bank[p] <= this.phaseMs) return false;
    if (this.bidding) {
      if (!validBid(this.bids,this.budget[p])) this.bids = [1,1,1];
      return this.commit(p,time,BID_MS,true);
    }
    const center = (SIZE - 1)/2;
    const cell = free(this.board,this.preview) && !this.cells.includes(this.preview)
      ? this.preview : nearest(this.board,center,center,this.cells[0]);
    if (cell < 0 || !this.commit(p,time,PICK_MS,true)) return false;
    this.pick(cell,time);
    return true;
  }
  // 두 쪽 모두 확정하기 전에는 배분값을 보내지 않는다. 매번 자기 자리도 함께 재전송한다.
  packet() {
    const cell = this.cells[this.first === this.me ? 0 : 1];
    const bid = this.locked && this.peerReady ? this.bids.slice() : undefined;
    return { r:this.round, cell, pickMs:this.pickMs, autoPick:this.autoPick[this.me],
      ready:this.locked, bidMs:this.bidMs, autoBid:this.autoBid[this.me], bid };
  }
  receive(m,time) {
    if (this.outcome || this.loser || m.r !== this.round || typeof m.ready !== 'boolean') return false;
    if (this.expireBank(time)) return false;
    const other = 3 - this.me, index = this.first === other ? 0 : 1;
    let changed = false;
    if (this.cells.length === index && free(this.board,m.cell) && !this.cells.includes(m.cell)) {
      if (!this.commit(other,time,m.pickMs,m.autoPick)) return false;
      this.pick(m.cell,time);
      changed = true;
    }
    if (!this.bidding || m.cell !== this.cells[index] || !m.ready) return changed;
    if (!this.peerReady) {
      if (!this.commit(other,time,m.bidMs,m.autoBid)) return changed;
      // 같은 시각에 총시간이 끝나도 상대가 먼저 확정했다면 내 시간만 만료된다.
      if (this.expireBank(time)) return true;
      changed = true;
    }
    if (!this.locked || !validBid(m.bid,this.budget[other])) return changed;
    this.previous = this.packet();
    this.settle(m.bid,time);
    return true;
  }
  settle(theirs,time) {
    // 단계별이 아닌 라운드별로 센다. 방치 판정은 돌 배치·이월·승리보다 먼저 한다.
    for (const p of [1,2]) {
      this.idle[p] = this.autoPick[p] && this.autoBid[p] ? this.idle[p] + 1 : 0;
      if (this.idle[p] >= 2) this.loser += p;
    }
    if (this.round === 1 && this.idle[1] && this.idle[2]) this.loser = 3;
    if (this.loser) return;
    const bids = this.me === 1 ? [null,this.bids,theirs] : [null,theirs,this.bids];
    this.last = this.cells;
    this.last.forEach((i,k) => {
      const diff = bids[1][k] - bids[2][k];
      const priority = k === 1 ? 3 - this.first : this.first;
      this.board[i] = diff === 0 ? priority : diff > 0 ? 1 : 2;
    });
    for (const p of [1,2]) this.budget[p] = nextBudget(this.budget[p] - total(bids[p]));
    this.lines = lines(this.board);
    const wins = new Set(this.lines.map(l => l.color));
    if (wins.size === 1) this.outcome = this.lines[0].color;
    else if (wins.size || !this.board.includes(0)) this.outcome = 3;
    if (this.outcome) this.cells = [];
    else { this.round++; this.start(time); }
  }
}
