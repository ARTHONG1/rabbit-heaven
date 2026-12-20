// 온라인 2인 숫자 야구 상태 머신: 비밀 설정 25초 → 번갈아 공수 교대(100초) + 말공격 + SHA-256 커밋-리빌 검증
import {
  STD, validDigits, evaluate, formatScore, scoreKind,
  randomSecret, randomSalt, commitSecret, verifyReveal,
} from './baseball-rules.js';
import { GRACE } from './duel-clock.js';

export const SETUP_MS = 25_000;
export const TURN_MS = 100_000;
export const MAX_INNINGS = STD.maxInnings;
export const RECOVERY = 15_000;

export class BaseballDuel {
  constructor(side, gameId, t, onChange = () => {}) {
    this.side = side; // 1 = 선공(1회초 타자), 2 = 후공(1회초 투수)
    this.peer = 3 - side;
    this.gameId = gameId;
    this.onChange = onChange;

    this.phase = 'setup'; // setup | play | verify | over
    this.started = t;
    this.turnStarted = t;

    this.mySecret = null;
    this.mySalt = null;
    this.myCommit = null;
    this.mySecretAuto = false;

    this.peerCommit = null;
    this.peerSecret = null;
    this.peerSalt = null;
    this.peerVerified = null; // true | false | null

    this.inning = 1;
    this.half = 'top'; // top(초, side 1 공격) | bottom(말, side 2 공격)
    this.ply = 0; // 확정된 공격 수 (0부터 시작)
    this.topSolved = false;
    this.missed = { 1: 0, 2: 0 };
    this.lastTurnTimeout = false;
    this.dirty = false; // 시간 초과 자동 진행 여부 (학교 순위 제외 기준)

    // 현재 진행 중인 공격(수비자의 S/B 응답 대기)
    this.pending = null; // { ply, attacker, guess, timeout }
    this.entries = []; // 확정된 공격 기록

    this.outcome = null; // { result, winner }
    this.localResign = false;
    this.peerResign = false;
    this.confirmed = false;
    this.serial = 0;
    this.received = 0;
    this._hashing = false;
    this._verifying = false;
  }

  get key() {
    return this.ply * 10 + (this.outcome ? 5 : this.phase === 'play' ? 2 : 1);
  }

  get synced() {
    return this.phase === 'play' && !this.pending && !this.outcome;
  }

  get attacker() {
    return this.half === 'top' ? 1 : 2;
  }

  get mine() {
    return this.phase === 'play' && this.attacker === this.side && !this.pending && !this.outcome;
  }

  get inningLabel() {
    return `${this.inning}회${this.half === 'top' ? '초' : '말'}`;
  }

  get myHistory() {
    return this.entries.filter(e => e.attacker === this.side);
  }

  get peerHistory() {
    return this.entries.filter(e => e.attacker === this.peer);
  }

  view(t) {
    const limit = this.phase === 'setup' ? SETUP_MS : TURN_MS;
    const base = this.phase === 'setup' ? this.started : this.turnStarted;
    const remaining = Math.max(0, limit - Math.max(0, t - base));
    return {
      phase: this.phase,
      side: this.side,
      attacker: this.attacker,
      mine: this.mine,
      inning: this.inning,
      half: this.half,
      inningLabel: this.inningLabel,
      ply: this.ply,
      topSolved: this.topSolved,
      mySecret: this.mySecret,
      peerSecret: this.peerSecret,
      myReady: !!this.myCommit,
      peerReady: !!this.peerCommit,
      pending: this.pending,
      entries: this.entries,
      myHistory: this.myHistory,
      peerHistory: this.peerHistory,
      missed: { ...this.missed },
      remaining,
      limit,
      outcome: this.outcome,
      finished: !!this.outcome,
      confirmed: this.confirmed,
      dirty: this.dirty,
    };
  }

  setSecret(digits, t, auto = false) {
    if (this.phase !== 'setup' || this.mySecret || this._hashing || this.outcome) return false;
    const chosen = digits ? digits.slice() : randomSecret(STD);
    if (!validDigits(chosen, STD)) return false;
    this.mySecret = chosen;
    this.mySalt = randomSalt();
    this.mySecretAuto = auto;
    this._hashing = true;
    commitSecret(this.gameId, this.side, chosen, this.mySalt).then(hash => {
      this._hashing = false;
      this.myCommit = hash;
      this.#tryStartPlay(t);
      this.onChange('commit');
    }).catch(() => {
      this._hashing = false;
      this.#fail('암호 확인을 준비할 수 없어 승패 없이 종료했어요.');
    });
    return true;
  }

  #tryStartPlay(t) {
    if (this.phase === 'setup' && this.myCommit && this.peerCommit && !this.outcome) {
      this.phase = 'play';
      this.turnStarted = t;
    }
  }

  guess(digits, t) {
    if (!this.mine || t - this.turnStarted >= TURN_MS || !validDigits(digits, STD)) return false;
    this.pending = { ply: this.ply, attacker: this.side, guess: digits.slice(), timeout: false };
    this.onChange('guess');
    return true;
  }

  resign() {
    if (this.outcome || this.localResign) return false;
    this.localResign = true;
    this.dirty = true;
    this.outcome = { result: 'resign', winner: this.peer };
    this.phase = 'over';
    this.onChange('resign');
    return true;
  }

  expire(t) {
    if (this.outcome) return false;
    if (this.phase === 'setup') {
      if (!this.mySecret && !this._hashing && t - this.started >= SETUP_MS) {
        // 시간 내에 못 정하면 무작위 비밀 숫자를 자동 배정하고 바로 시작한다.
        return this.setSecret(null, t, true);
      }
      return false;
    }
    if (this.phase === 'play' && this.mine && t - this.turnStarted >= TURN_MS) {
      this.dirty = true;
      this.#commitEntry({
        ply: this.ply,
        inning: this.inning,
        half: this.half,
        attacker: this.side,
        guess: null,
        timeout: true,
        result: { strikes: 0, balls: 0, out: true, homerun: false },
      }, t);
      return true;
    }
    return false;
  }

  #commitEntry(entry, t) {
    if (entry.ply !== this.ply) return false;
    const item = {
      ...entry,
      text: entry.timeout ? '시간 초과 · OUT' : formatScore(entry.result),
      kind: entry.timeout ? 'out' : scoreKind(entry.result),
    };
    this.entries.push(item);
    this.pending = null;
    this.ply++;

    if (item.timeout) {
      this.dirty = true;
      this.missed[item.attacker]++;
      if (this.missed[item.attacker] >= 2) {
        this.#finish({ result: 'forfeit', winner: 3 - item.attacker });
        return true;
      }
      if (this.lastTurnTimeout) {
        this.#finish({ result: 'idle', winner: null });
        return true;
      }
      this.lastTurnTimeout = true;
    } else {
      this.missed[item.attacker] = 0;
      this.lastTurnTimeout = false;
    }

    const isHr = !item.timeout && item.result.homerun;
    if (this.half === 'top') {
      this.topSolved = isHr;
      this.half = 'bottom';
      this.turnStarted = t;
      this.onChange('entry', item);
      return true;
    }

    // 말공격 정산
    if (this.topSolved && isHr) {
      this.#finish({ result: 'draw_hr', winner: null });
    } else if (this.topSolved && !isHr) {
      this.#finish({ result: 'homerun', winner: 1 });
    } else if (!this.topSolved && isHr) {
      this.#finish({ result: 'homerun', winner: 2 });
    } else if (this.inning >= MAX_INNINGS) {
      this.#finish({ result: 'draw_9', winner: null });
    } else {
      this.inning++;
      this.half = 'top';
      this.topSolved = false;
      this.turnStarted = t;
    }
    this.onChange('entry', item);
    return true;
  }

  #finish(outcome) {
    this.outcome = outcome;
    // 기권·무효 외에는 상대 비밀 숫자를 커밋-리빌로 검증한 뒤 최종 확정한다.
    if (outcome.result === 'resign' || outcome.result === 'void') {
      this.phase = 'over';
    } else {
      this.phase = 'verify';
      this.#tryVerify();
    }
  }

  #fail(reason) {
    this.outcome = { result: 'void', winner: null, reason };
    this.phase = 'over';
    this.confirmed = true;
    this.dirty = true;
    this.onChange('void');
  }

  #tryVerify() {
    if (this.phase !== 'verify' || this._verifying || !this.peerSecret || !this.peerSalt) return;
    if (!this.peerCommit) {
      this.confirmed = true;
      this.phase = 'over';
      this.onChange('verified');
      return;
    }
    this._verifying = true;
    // 내가 공격해서 받은 모든 판정이 상대의 실제 비밀 숫자와 일치하는지 검증한다.
    const myGuesses = this.entries.filter(e => e.attacker === this.side);
    verifyReveal(this.gameId, this.peer, this.peerCommit, this.peerSecret, this.peerSalt, myGuesses).then(ok => {
      this._verifying = false;
      this.peerVerified = ok;
      if (!ok) {
        this.#fail('비밀 숫자 검증이 일치하지 않아 승패 없이 종료했어요.');
        return;
      }
      this.phase = 'over';
      if (this.peerAckReveal) this.confirmed = true;
      this.onChange('verified');
    }).catch(() => {
      this._verifying = false;
      this.#fail('비밀 숫자 검증을 완료할 수 없어 승패 없이 종료했어요.');
    });
  }

  get verdict() {
    return this.outcome && `${this.outcome.result}:${this.outcome.winner}`;
  }

  packet(t) {
    const data = {
      id: ++this.serial,
      phase: this.phase,
      ply: this.ply,
      key: this.key,
      age: Math.max(0, Math.floor(t - (this.phase === 'setup' ? this.started : this.turnStarted))),
    };
    if (this.myCommit) data.commit = this.myCommit;
    if (this.pending && this.pending.attacker === this.side) {
      data.guess = { ply: this.pending.ply, digits: this.pending.guess };
    }
    // 마지막 확정 엔트리 (상대가 놓쳤을 때 복구용)
    const last = this.entries.at(-1);
    if (last) {
      data.last = {
        ply: last.ply,
        attacker: last.attacker,
        guess: last.guess,
        timeout: !!last.timeout,
        s: last.result.strikes,
        b: last.result.balls,
      };
    }
    if (this.localResign) data.resign = true;
    if (this.outcome && this.mySecret && this.mySalt) {
      data.reveal = { secret: this.mySecret, salt: this.mySalt };
    }
    if (this.peerVerified === true) data.ackReveal = true;
    if (this.confirmed) data.ack = this.verdict;
    return data;
  }

  receive(data, t) {
    if (!data || !Number.isSafeInteger(data.id) || data.id <= this.received) return false;
    this.received = data.id;

    // 1. 기권 처리
    if (data.resign) {
      this.peerResign = true;
      if (this.localResign) {
        this.outcome = { result: 'resign', winner: null };
      } else if (!this.outcome) {
        this.outcome = { result: 'resign', winner: this.side };
        this.dirty = true;
      }
      this.phase = 'over';
      this.confirmed = true;
      this.onChange('resign');
      return true;
    }
    if (this.localResign && data.ack === this.verdict) {
      this.confirmed = true;
      this.onChange('resign');
      return true;
    }

    // 2. 커밋 수신
    if (!this.peerCommit && typeof data.commit === 'string' && /^[a-f0-9]{64}$/.test(data.commit)) {
      this.peerCommit = data.commit;
      this.#tryStartPlay(t);
      this.onChange('peerCommit');
    }

    // 3. 상대가 타임아웃이나 판정 완료로 보낸 마지막 확정 엔트리 수신
    if (this.phase === 'play' && data.last && data.last.ply === this.ply) {
      const L = data.last;
      if (L.timeout && L.attacker === this.peer && this.attacker === this.peer) {
        this.#commitEntry({
          ply: L.ply,
          inning: this.inning,
          half: this.half,
          attacker: this.peer,
          guess: null,
          timeout: true,
          result: { strikes: 0, balls: 0, out: true, homerun: false },
        }, t);
      } else if (!L.timeout && L.attacker === this.side && this.pending && this.pending.ply === L.ply) {
        // 내가 보낸 guess에 대한 상대의 S/B 판정 응답!
        if (Number.isInteger(L.s) && Number.isInteger(L.b) && L.s >= 0 && L.b >= 0 && L.s + L.b <= STD.digits) {
          const result = {
            strikes: L.s,
            balls: L.b,
            out: L.s === 0 && L.b === 0,
            homerun: L.s === STD.digits,
          };
          this.#commitEntry({
            ply: L.ply,
            inning: this.inning,
            half: this.half,
            attacker: this.side,
            guess: this.pending.guess.slice(),
            timeout: false,
            result,
          }, t);
        }
      }
    }

    // 4. 상대 공격자의 새 추측 수신 → 내 비밀 숫자와 비교해 즉시 판정!
    if (this.phase === 'play' && this.attacker === this.peer && data.guess && data.guess.ply === this.ply) {
      if (validDigits(data.guess.digits, STD) && this.mySecret) {
        const result = evaluate(this.mySecret, data.guess.digits);
        this.#commitEntry({
          ply: this.ply,
          inning: this.inning,
          half: this.half,
          attacker: this.peer,
          guess: data.guess.digits.slice(),
          timeout: false,
          result,
        }, t);
      }
    }

    // 5. 종료 후 리빌 수신 및 상호 확인
    if (data.reveal && !this.peerSecret && Array.isArray(data.reveal.secret)) {
      this.peerSecret = data.reveal.secret.slice();
      this.peerSalt = data.reveal.salt;
      this.#tryVerify();
    }
    if (data.ackReveal) {
      this.peerAckReveal = true;
      if (this.outcome && this.peerVerified === true) {
        this.phase = 'over';
        this.confirmed = true;
        this.onChange('verified');
      }
    }
    if (this.outcome && data.ack === this.verdict && (this.phase === 'over' || this.outcome.result === 'resign')) {
      this.confirmed = true;
      this.onChange('confirmed');
    }

    // 상대 턴 타이머 살짝 보정 (지연 보정)
    if (this.phase === 'play' && this.attacker === this.peer && !this.outcome) {
      const expected = t - Math.min(data.age, TURN_MS);
      if (Math.abs(expected - this.turnStarted) > GRACE) {
        this.turnStarted = expected;
      }
    }
    return true;
  }
}

export function baseballSummary(game) {
  if (!game.outcome) return '';
  const { result, winner, reason } = game.outcome;
  const secrets = game.mySecret && game.peerSecret
    ? `내 비밀 숫자 ${game.mySecret.join(' ')} · 상대 비밀 숫자 ${game.peerSecret.join(' ')}`
    : '';
  const won = winner === game.side;
  if (result === 'void') return reason || '확인을 마칠 수 없어 승패 없이 종료했어요.';
  if (result === 'homerun') {
    const line = won
      ? `${game.inning}회 홈런 승리!`
      : `상대가 ${game.inning}회에 홈런을 쳤어요.`;
    return [line, secrets].filter(Boolean).join('\n');
  }
  if (result === 'draw_hr') return [`${game.inning}회에 두 사람 모두 홈런을 쳤어요!`, secrets].filter(Boolean).join('\n');
  if (result === 'draw_9') return [`${MAX_INNINGS}이닝 동안 승부가 나지 않았어요.`, secrets].filter(Boolean).join('\n');
  if (result === 'idle') return '두 사람 모두 시간 안에 입력하지 않아 승패 없이 마쳤어요.';
  if (result === 'forfeit') return won ? '상대가 차례를 두 번 연속 놓쳤어요.' : '내가 차례를 두 번 연속 놓쳤어요.';
  if (result === 'resign') {
    if (!winner) return '두 사람이 동시에 기권했어요.';
    return won ? '상대가 기권했어요.' : '기권했어요.';
  }
  return secrets;
}
