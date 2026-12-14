import { initialPosition, playMove, status, canMate } from './chess-rules.js';
import { GRACE } from './duel-clock.js';

const BANK = 480_000, TURN = 90_000;
export const RECOVERY = 15_000;
const other = side => side === 'w' ? 'b' : 'w';
const square = i => Number.isInteger(i) && i >= 0 && i < 64;
function cleanMove(m) {
  if (!square(m?.from) || !square(m.to)) return null;
  const {from,to,promotion} = m;
  if (promotion === undefined) return {from,to};
  return ['Q','R','B','N'].includes(promotion) ? {from,to,promotion} : null;
}

// 통신 오류 대조용. 이전 수까지 포함해 반복 국면 이력과 두 시계가 같은지 확인한다.
function checksum(hash, p, clocks, move) {
  const text = [p.ply,p.turn,p.castling,p.ep,p.halfmove,p.board.join(','),
    clocks.w,clocks.b,move?.from,move?.to,move?.promotion].join('|');
  for (let i=0; i<text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  return hash >>> 0;
}

// 번갈아 두므로 최대 한 수만 앞설 수 있다. 자기 마지막 수를 확인될 때까지
// 다시 보낸다. 전송 시각 대신 착수까지 쓴 시간과 그 뒤 지난 시간만 전달한다.
export class ChessGame {
  constructor(side, t) {
    this.side = side;
    this.position = initialPosition();
    this.bank = {w:BANK,b:BANK};
    this.key = checksum(2166136261,this.position,this.bank);
    this.started = t;
    this.last = this.outcome = null;
    this.synced = true;
    this.confirmed = false;
    this.serial = this.received = this.peerAge = 0;
  }
  get mine() { return this.position.turn === this.side; }
  get limit() { return Math.min(TURN,this.bank[this.position.turn]); }
  view(t) {
    const {position,last} = this, clocks = {...this.bank};
    const elapsed = Math.max(0, Math.min(t-this.started,this.limit));
    clocks[position.turn] -= elapsed;
    return {position,last,clocks,remaining:this.limit-elapsed};
  }
  move(input,t) {
    if (!this.mine || this.outcome) return false;
    return this.#apply(input,Math.floor(t-this.started),t);
  }
  #apply(input,spent,t,key) {
    const move = cleanMove(input);
    if (!move || !Number.isSafeInteger(spent) || spent < 0 || spent >= this.limit) return false;
    const next = playMove(this.position,move);
    if (!next) return false;
    const bank = {...this.bank};
    bank[this.position.turn] -= spent;
    const hash = checksum(this.key,next,bank,move);
    if (key !== undefined && hash !== key) return false;
    this.key = hash;
    this.bank = bank;
    this.last = move;
    this.spent = spent;
    this.started = t;
    this.position = next;
    this.synced = this.mine;
    this.peerAge = 0;
    const {result,winner} = status(next);
    if (result) {
      this.action = undefined;
      this.outcome = {result,winner};
    }
    return true;
  }
  resign(t) {
    if (this.outcome || this.expire(t)) return false;
    this.action = 'resign';
    this.outcome = {result:'resign', winner:other(this.side)};
    return true;
  }
  expire(t) {
    if (this.outcome || !this.mine || t-this.started < this.limit) return false;
    this.action = 'time';
    this.#timeout();
    return true;
  }
  #timeout() {
    const p = this.position, winner = other(p.turn);
    this.outcome = p.ply < 2 ? {result:'idle',winner:null} :
      {result:'time',winner:canMate(p,winner) ? winner : null};
  }
  get verdict() {
    return this.outcome && `${this.outcome.result}:${this.outcome.winner}`;
  }
  packet(t) {
    const data = {id:++this.serial, ply:this.position.ply, key:this.key,
      age:Math.max(0,Math.floor(t-this.started))};
    if (this.last && !this.mine) { data.move = this.last; data.spent = this.spent; }
    if (this.action) data.action = this.action;
    if (this.confirmed) data.ack = this.verdict;
    return data;
  }
  // 상대 시계의 만료는 추정하지 않는다. 해당 차례의 기기가 보낸 만료를
  // 양쪽에서 검증하고, 마지막 수·기권도 같은 판의 수신 확인 뒤에만 정산한다.
  receive(data,t) {
    if (this.confirmed || !Number.isSafeInteger(data?.id) || data.id <= this.received ||
        !Number.isInteger(data.key) || !Number.isSafeInteger(data.age) || data.age < 0 ||
        ![undefined,'time','resign'].includes(data.action)) return false;
    const elapsed = t-this.started, {ply,key,age,action} = data;
    const advanced = ply === this.position.ply+1;
    if (advanced) {
      if (this.mine || action === 'time' || (this.outcome && this.action !== 'resign') ||
          !Number.isSafeInteger(data.spent) || data.spent < this.peerAge) return false;
      const delay = elapsed - data.spent - age;
      if (delay < -GRACE || delay > (this.synced ? GRACE : RECOVERY) ||
          !this.#apply(data.move,data.spent,t,key)) return false;
    } else {
      if (ply !== this.position.ply || key !== this.key) return false;
      if (this.mine && this.last) {
        const move = cleanMove(data.move);
        if (!move || move.from !== this.last.from || move.to !== this.last.to ||
            move.promotion !== this.last.promotion || data.spent !== this.spent) return false;
      } else if (data.move !== undefined || data.spent !== undefined) return false;
      if (!this.mine) {
        // 직전 수가 유실돼 늦게 도착했다면 최초 확인 때만 상대의 시작 시각을 맞춘다.
        const delay = elapsed-age;
        if (age < this.peerAge || delay < -GRACE || delay > (this.synced ? GRACE : RECOVERY) ||
            (action === 'time' ? age < this.limit : !this.outcome && age >= this.limit)) return false;
        this.peerAge = age;
        if (!this.synced && delay > 0) this.started = t-age;
        this.synced = true;
      } else if (action === 'time') return false;
    }
    this.received = data.id;
    if (action === 'time' && (!this.outcome || this.action === 'resign')) {
      this.action = undefined;
      this.#timeout();
      this.confirmed = true;
    } else if (action === 'resign' && (!this.outcome || this.action === 'resign')) {
      this.outcome = {result:'resign',winner:this.action ? null : this.side};
      this.confirmed = true;
    }
    // 상대가 보낸 승자 선언은 쓰지 않는다. 직접 재현한 종료 수, 기권·시간 신호,
    // 또는 우리가 먼저 보낸 결과와 일치하는 확인만 종료 조건이다.
    if (this.outcome && ((advanced && !this.action) || data.ack === this.verdict)) this.confirmed = true;
    return true;
  }
}
