import { checkSecret, checkGuess, lights, makeSecret, normalize } from './equation-rules.js';

const LIMIT = 300_000, VERSION = 4, GREEN = 'GGGGGGGGG';
const hex = bytes => Array.from(bytes, b => b.toString(16).padStart(2,'0')).join('');
const hash = s => typeof s === 'string' && /^[a-f0-9]{64}$/.test(s);
async function digest(...parts) {
  const bytes = new TextEncoder().encode(JSON.stringify(['equation',VERSION,...parts]));
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)));
}
const scored = (secret,guess) => guess ? lights(secret,guess) : '';
const validLog = (secret,log) => !checkSecret(secret) && log.every(({guess,colors}) =>
  guess === '' ? colors === '' : !checkGuess(guess) && lights(secret,guess) === colors);

// 차례별 스냅샷을 재전송한다. 상대가 다음 차례에 도착하기 전까지 직전 응답도
// 함께 보낸다. 재대결도 같은 규칙을 써서 검증 완료 패킷이 유실돼도 복구한다.
export class EquationDuel {
  constructor(side,gameId,t,onChange = () => {}) {
    this.side = side;
    this.peer = 3-side;
    this.key = gameId; // 종료 영수증은 두 기기의 차례가 달라도 같은 대결을 찾는다.
    this.onChange = onChange;
    this.serial = this.received = this.position = this.match = 0;
    this.outcome = null;
    this.confirmed = this.myEnd = this.theirEnd = this.resigned = false;
    this.#reset(t);
  }
  #reset(t) {
    this.match++;
    this.phase = 'setup';
    this.round = 1;
    this.started = t;
    this.mySecret = this.peerSecret = this.input = '';
    this.salt = this.commit = this.peerCommit = undefined;
    this.history = [];
    this.peerHistory = [];
    this.idle = 0;
    this.winner = this.proof = this.peerProof = undefined;
    this.verifying = false;
    this.#clearRow();
  }
  #clearRow() {
    this.locked = this.peerReady = false;
    this.guess = this.peerGuess = this.colors = this.reply = undefined;
  }
  get synced() { return !this.previous && !(this.locked && this.peerReady) && !this.outcome; }
  view(t) {
    const {phase,round,match,locked,peerReady,myEnd,theirEnd,history,outcome,mySecret} = this;
    return {phase,round,match,ms:Math.max(0,LIMIT-Math.max(0,t-this.started)),
      locked,peerReady,myEnd,theirEnd,history,outcome,mySecret};
  }
  draft(s) {
    if (!this.locked && !this.outcome && this.phase === 'setup') this.input = normalize(s);
  }
  submit(s,t) {
    if (this.outcome || this.locked || typeof s !== 'string' || !(t>=this.started && t<this.started+LIMIT)) return false;
    s = normalize(s);
    if (this.phase === 'setup' ? checkSecret(s) : checkGuess(s)) return false;
    this.#lock(s,t);
    return true;
  }
  expire(t) {
    if (this.outcome || this.locked || !(t>=this.started+LIMIT)) return false;
    // 만료는 각자 자기 기기에서만 확정한다. 추측 미제출은 빈 문자열로 구분한다.
    this.#lock(this.phase === 'guess' ? '' : checkSecret(this.input) ? makeSecret() : this.input,t);
    return true;
  }
  #lock(s,t) {
    this.locked = true;
    if (this.phase === 'guess') this.guess = s;
    else {
      this.mySecret = s;
      this.#seal(t);
    }
  }
  async #seal(t) {
    try {
      this.salt = hex(crypto.getRandomValues(new Uint8Array(16)));
      this.commit = await digest(this.key,this.match,this.side,this.mySecret,this.salt);
    } catch {
      await Promise.resolve(); // 동기 예외도 입력 콜백 안에서 재진입하지 않는다.
      if (!this.outcome) this.#end('void');
    }
    if (this.commit && this.peerCommit && !this.outcome) this.#advance(t);
    this.onChange();
  }
  #advance(t) {
    this.previous = this.#row();
    if (this.winner === 0) return this.#reset(t);
    if (this.phase === 'guess') this.round++;
    this.phase = 'guess';
    this.started = t;
    this.#clearRow();
  }
  #end(result,winner=0) {
    this.outcome = {result,winner};
  }
  agree() {
    if (this.outcome || this.proof || this.myEnd) return false;
    this.myEnd = true;
    if (this.theirEnd) this.#end('agree');
    return true;
  }
  resign() {
    if (this.outcome || this.proof) return false;
    this.resigned = true;
    this.#end('resign',this.peer);
    return true;
  }
  #row() {
    const row = {match:this.match,round:this.phase === 'setup' ? 0 : this.round};
    if (!row.round) {
      if (this.commit) row.commit = this.commit;
    } else if (this.locked) {
      row.ready = true;
      if (this.peerReady) row.guess = this.guess;
      if (this.reply !== undefined) row.colors = this.reply;
      if (this.winner !== undefined) {
        row.winner = this.winner;
        // 상대가 내 식을 맞혔거나 상대 식을 검증한 뒤에만 원문을 공개한다.
        if (this.reply === GREEN || this.proof) row.reveal = {secret:this.mySecret,salt:this.salt};
        if (this.proof) row.proof = this.proof;
      }
    }
    return row;
  }
  get verdict() { return this.outcome && `${this.outcome.result}:${this.outcome.winner}`; }
  packet() {
    const data = {v:VERSION,key:this.key,side:this.side,id:++this.serial,...this.#row()};
    if (this.previous) data.previous = {...this.previous};
    if (this.outcome && this.outcome.result !== 'solve') delete data.reveal;
    if (this.myEnd) data.end = true;
    if (this.resigned) data.resign = true;
    if (this.outcome) data.verdict = this.verdict;
    if (this.confirmed) data.ack = this.verdict;
    return data;
  }
  #current(row) {
    return row?.match === this.match && row.round === (this.phase === 'setup' ? 0 : this.round);
  }
  receive(data,t) {
    if (this.confirmed || data?.v !== VERSION || data.key !== this.key || data.side !== this.peer ||
        !Number.isSafeInteger(data.id) || data.id <= this.received) return false;
    const before = this.verdict;
    if (!Number.isSafeInteger(data.match) || Math.abs(data.match-this.match)>1 ||
        !Number.isSafeInteger(data.round) || data.round<0) return false;
    // 기권·합의는 서로 다른 차례에 걸쳐도 유효하다. 승자 선언은 절대 수용하지 않는다.
    if (data.end === true && !this.theirEnd) { this.theirEnd = true; this.position++; }
    if (data.verdict === 'void:0') this.#end('void');
    else if (this.outcome?.result !== 'void') {
      if (data.resign === true) this.#end('resign',this.resigned ? 0 : this.side);
      else if (!this.resigned && this.myEnd && this.theirEnd) this.#end('agree');
    }
    if (!this.outcome) {
      if (!this.#current(data)) {
        if (!this.#current(data.previous) || !this.#readRow(data.previous,t)) return false;
      }
      if (!this.outcome && this.#current(data)) {
        this.previous = null;
        if (!this.#readRow(data,t)) return false;
      }
    }
    this.received = data.id;
    if (before !== this.verdict) this.position++;
    if (this.outcome && data.verdict === this.verdict) this.confirmed = true;
    return true;
  }
  #readRow(row,t) {
    if (this.phase === 'setup') {
      if (row.commit === undefined) return true;
      if (!hash(row.commit) || (this.peerCommit && row.commit !== this.peerCommit)) return false;
      if (!this.peerCommit) {
        this.peerCommit = row.commit;
        this.peerReady = true;
        this.position++;
        if (this.commit) this.#advance(t);
      }
      return true;
    }
    const {guess,colors,winner,reveal,proof} = row;
    if (guess !== undefined && (row.ready !== true || !this.locked || (guess !== '' && checkGuess(guess)) ||
        (this.peerGuess !== undefined && guess !== this.peerGuess))) return false;
    if (colors !== undefined && (guess === undefined || (this.guess === '' ? colors !== '' :
        typeof colors !== 'string' || !/^[GYR]{9}$/.test(colors) || colors[this.guess.indexOf('=')] === 'R'))) return false;
    if (row.ready === true && !this.peerReady) { this.peerReady = true; this.position++; }
    if (guess !== undefined && this.peerGuess === undefined) {
      this.peerGuess = guess;
      this.reply = scored(this.mySecret,guess);
      this.position++;
    }
    if (colors === undefined) return true;
    if (this.colors === undefined) {
      this.colors = colors;
      this.history.push({guess:this.guess,colors});
      this.peerHistory.push({guess,colors:this.reply});
      this.position++;
      const mine = colors === GREEN, theirs = this.reply === GREEN;
      if (mine || theirs) this.winner = mine && theirs ? 0 : mine ? this.side : this.peer;
      else if (winner === undefined) {
        this.idle = !this.guess && !guess ? this.idle+1 : 0;
        if (this.idle === 2) this.#end('idle'); else this.#advance(t);
        return true;
      }
    }
    if (colors !== this.colors || (winner !== undefined && winner !== this.winner)) this.#end('void');
    else if (winner !== undefined) {
      if (proof !== undefined) this.peerProof = proof;
      if (reveal !== undefined && !this.verifying) this.#verify(reveal ?? {},t);
      else this.#settle(t);
    }
    return true;
  }
  async #verify({secret,salt},t) {
    this.verifying = true;
    const {key,match,side,peer,mySecret,history,peerHistory} = this;
    let proof;
    try {
      if (typeof salt === 'string' && /^[a-f0-9]{32}$/.test(salt) &&
          validLog(secret,history) && validLog(mySecret,peerHistory)) {
        const [a,b,log] = await Promise.all([
          digest(key,match,side,mySecret,this.salt), digest(key,match,peer,secret,salt),
          digest(key,match,side===1 ? history : peerHistory,side===1 ? peerHistory : history),
        ]);
        if (a === this.commit && b === this.peerCommit) proof = log;
      }
    } catch { /* 검증할 수 없으면 무효 */ }
    await Promise.resolve();
    if (this.outcome) return;
    if (!proof) this.#end('void');
    else {
      this.peerSecret = secret;
      this.proof = proof;
      this.#settle(t);
    }
    this.onChange();
  }
  #settle(t) {
    if (!this.proof || this.peerProof === undefined) return;
    if (this.proof !== this.peerProof) this.#end('void');
    else if (this.winner === 0) this.#advance(t);
    else this.#end('solve',this.winner);
  }
}
