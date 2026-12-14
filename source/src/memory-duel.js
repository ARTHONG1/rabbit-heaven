import { MemoryGame, MEMORY_MS, memoryTime } from './memory-game.js';
import { faces, paw } from './memory-art.js';

// 같은 g로 양쪽에서 같은 순서로 섞는다. 0도 유효한 시드다 (Mulberry32).
function seeded(g) {
  return () => {
    g = (g + 0x6d2b79f5) | 0;
    let x = Math.imul(g ^ (g >>> 15), g | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

// 틀리기 전까지 한 사람이 고른 카드만 누적한다. 아무리 오래 해도 최대 16장.
// 이미 받은 순서는 바꿀 수 없고, 마지막 두 장만 서로 달라도 된다.
function extendsTurn(game, flips, next) {
  if (next.length <= flips.length || next.length > game.deck.length) return false;
  for (let n = 0; n < next.length; n++) {
    const i = next[n];
    if (!Number.isInteger(i) || i < 0 || i >= game.deck.length || next.indexOf(i) !== n) return false;
    const animal = game.deck[i];
    if (n < flips.length ? i !== flips[n] : game.matched.has(animal)) return false;
    if (n % 2 && n + 1 < next.length && game.deck[next[n-1]] !== animal) return false;
  }
  return true;
}

const STEP = 220, REVEAL = 1000, TURN_MS = 12_000, GRACE = 1000;

export function createMemoryDuel({ el, me, g, send, finish, onTimeout }) {
  const game = new MemoryGame(seeded(g));
  const score = [0,0,0], owners = new Map(), other = 3 - me;
  let round = 0, flips = [], shown = 0, timer, stopped = false;
  let outgoing = { g, round, flips: [] }, acknowledged = false;
  const turn = () => 1 + round % 2;
  const canPick = () => !stopped && !timer && !game.complete && turn() === me;
  const doc = el.extra.ownerDocument;
  const style = doc.createElement('style');
  style.textContent = CSS;
  const board = doc.createElement('section');
  board.className = 'memory-duel';
  board.setAttribute('aria-label','동물 카드 16장');
  const cards = game.deck.map((_,i) => {
    const card = doc.createElement('button');
    card.type = 'button'; card.dataset.index = i;
    card.innerHTML = `<span class="back">${paw}<b>${i+1}</b></span><span class="face"></span>`;
    card.onclick = () => {
      if (expired() || !canPick() || game.open.includes(i) || game.matched.has(game.deck[i])) return;
      flips.push(i);
      outgoing = { g, round, flips: flips.slice() };
      reveal();
      sync();
    };
    board.append(card);
    return card;
  });
  el.extra.append(style,board);

  const start = Date.now(), endAt = start + MEMORY_MS;
  let turnEnd = start + TURN_MS, alarm;

  function stop() {
    stopped = true;
    clearTimeout(timer); clearTimeout(alarm);
    for (const card of cards) card.disabled = true;
  }

  function finishByScore() {
    stop();
    const a = score[me], b = score[other];
    finish(a === b ? null : a > b, `나 ${a}쌍 : 상대 ${b}쌍`);
  }

  // 타이머 실행이 늦어져도 클릭·수신 시각으로 검사한다. 유예는 상대의 전송에만 적용한다.
  function expired(now = Date.now()) {
    if (stopped) return true;
    if (game.complete) return false;
    const timeoutAt = turnEnd + (turn() === me ? 0 : GRACE);
    // 수신 유예는 차례 마감과 전체 마감 중 어느 쪽이 먼저였는지 바꾸지 않는다.
    if (turnEnd < endAt && now >= timeoutAt) {
      stop();
      onTimeout(turn() === me);
      return true;
    }
    if (now < endAt || turnEnd < endAt) return false;
    // 마감 전에 수신한 연속 정답은 아직 한 장씩 보여 주는 중이어도 점수에 포함한다.
    for (let n = shown - shown % 2; n + 1 < flips.length; n += 2) {
      if (game.deck[flips[n]] === game.deck[flips[n+1]]) score[turn()]++;
    }
    finishByScore();
    return true;
  }

  function status(now) {
    clearTimeout(alarm);
    const miss = game.open.length === 2;
    const total = endAt - now, left = turnEnd - now;
    const urgent = Math.min(total,left) <= 5000;
    const remaining = turnEnd === Infinity ? '확인 중' : left <= 0 ? '수신 대기' : `차례 ${Math.ceil(Math.min(left,total)/1000)}초`;
    const clock = game.complete ? '' : `<span role="timer" class="md-time${urgent?' urgent':''}">${urgent?'곧 마감! ':''}${remaining} · 전체 ${memoryTime(total)}</span>`;
    const hint = game.complete ? '여덟 쌍을 모두 찾았어요!' : miss ? '다른 동물이에요!' :
      turn() !== me ? '상대 차례' : game.open.length ? '내 차례 · 한 장 더!' : '내 차례 · 두 장을 골라요';
    el.p.innerHTML = `<span class="md-score"><b>나 ${score[me]}쌍</b> : <b>상대 ${score[other]}쌍</b></span><strong>${hint}</strong>${clock}`;
    if (!game.complete) {
      const wait = Math.min(total > 0 ? total % 1000 || 1000 : GRACE, left > 0 ? left % 1000 || 1000 : left + GRACE);
      alarm = setTimeout(() => {
        const now = Date.now();
        if (!expired(now)) status(now);
      },wait);
    }
  }

  function paint() {
    status(Date.now());
    cards.forEach((card,i) => {
      const animal = game.deck[i], owner = owners.get(animal);
      const up = !!owner || game.open.includes(i);
      const label = owner ? (owner === me ? '나' : '상대') : '';
      if (up !== card.classList.contains('up')) {
        card.lastElementChild.innerHTML = up ? faces[animal] : '';
        card.classList.toggle('up',up);
      }
      card.dataset.owner = label;
      card.disabled = up || !canPick();
      card.setAttribute('aria-label',`${i+1}번 ${up ? animal : '뒷면'}${owner ? ' · '+label : ''}`);
    });
  }

  function sync() {
    if (!stopped) send(outgoing);
  }

  // 마지막 수는 다음 차례로 수신을 확인할 수 없다. 양쪽이 마지막 수와 그 확인을
  // 여러 번 보내고, 확인만 유실돼도 이미 확정된 결과를 막지 않는다.
  function settle(attempt = 0) {
    if (attempt >= 4 && (turn() !== me || acknowledged || attempt >= 20)) {
      finishByScore();
      return;
    }
    timer = setTimeout(() => settle(attempt+1),250);
    if (attempt || turn() !== me) sync();
  }

  // 수가 한꺼번에 복구되어도 한 장씩 보여 준다. 틀린 두 장은 가릴 때까지 잠근다.
  function reveal() {
    timer = null;
    if (shown === flips.length) return;
    const i = flips[shown++], result = game.flip(i);
    // 첫 장은 기존 시계를 유지하고, 두 장이 모이면 연출이 끝난 뒤부터 새 12초다.
    if (result !== 'first' || shown < flips.length) turnEnd = Infinity;
    if (result === 'miss') {
      round++; flips = []; shown = 0;
      timer = setTimeout(() => {
        timer = null;
        if (expired()) return;
        game.hideMiss();
        turnEnd = Date.now() + TURN_MS;
        if (flips.length) reveal();
        else paint();
      },REVEAL);
    } else {
      if (result === 'match' || result === 'complete') {
        owners.set(game.deck[i],turn());
        score[turn()]++;
      }
      if (!game.complete) timer = setTimeout(() => {
        timer = null;
        if (expired()) return;
        if (result === 'match') turnEnd = Date.now() + TURN_MS;
        if (shown < flips.length) reveal();
        else paint();
      },STEP);
    }
    paint();
    if (game.complete) {
      if (turn() !== me) outgoing = { g, round, flips, ack: true };
      settle();
    }
  }

  function receive(data) {
    if (expired() || data?.g !== g || data.round !== round || !Array.isArray(data.flips)) return;
    const next = data.flips;
    if (data.ack === true && game.complete && turn() === me) {
      if (next.length === flips.length && flips.every((i,n) => next[n] === i)) acknowledged = true;
      return;
    }
    if (data.ack !== undefined || game.complete || turn() === me || !extendsTurn(game,flips,next)) return;
    flips = next.slice();
    if (!timer) reveal();
    else if (shown % 2) turnEnd = Infinity; // 첫 장 연출 중 두 번째 카드까지 도착
  }

  paint();
  return { receive, sync, get settled() { return stopped || game.complete; }, destroy() {
    stop();
    board.remove(); style.remove();
  } };
}

const CSS = `
#ok .card[data-mode=memory]{width:min(96vw,560px);padding:clamp(10px,2vmin,18px);gap:clamp(9px,1.8vmin,15px);justify-items:center}
#ok [data-mode=memory] header{gap:4px}
#ok [data-mode=memory] #ok-h{font-size:clamp(21px,4vmin,30px)}
#ok [data-mode=memory] .tag{font-size:clamp(13px,2.1vmin,17px)}
#ok [data-mode=memory] #ok-p{display:grid;gap:4px;font-size:clamp(14px,2.2vmin,18px)}
#ok .md-time{font-variant-numeric:tabular-nums;color:var(--mint);font-weight:800;font-size:.94em}
#ok .md-time.urgent{color:#ffaeaa;text-decoration:underline}
#ok .md-score{display:flex;align-items:center;justify-content:center;gap:.7em;border-radius:16px;background:#18123f88;padding:3px 14px}
#ok .md-score b{color:var(--mint);font-size:1.12em}#ok .md-score b+b{color:var(--gold)}
#ok [data-mode=memory] #ok-b{width:100%;padding-bottom:5px}
#ok [data-mode=memory] #ok-b button{font-size:16px;min-height:42px;padding:6px 18px}
#ok [data-mode=memory] #ok-extra{width:min(100%,max(232px,100dvh - 278px));padding-bottom:6px}
#ok .memory-duel{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:clamp(8px,1.6vmin,13px);width:100%}
#ok .card .memory-duel button[data-index]{position:relative;aspect-ratio:1;min-height:0;min-width:0;padding:0;border:0;border-radius:16%;background:none;box-shadow:none;perspective:540px;opacity:1;translate:none;filter:none;touch-action:manipulation}
#ok .memory-duel button:disabled{cursor:default}
#ok .memory-duel button span{position:absolute;inset:0;display:grid;place-items:center;pointer-events:none;border-radius:16%;border:2px solid #dcd7ff;backface-visibility:hidden;-webkit-backface-visibility:hidden}
#ok .memory-duel .back{color:#ffe8a5;background:linear-gradient(145deg,#967de2,#6553b3);box-shadow:inset 0 -4px #47308d44,0 4px #40316d,0 6px #181231}
#ok .memory-duel .back::before{content:'';position:absolute;inset:6%;border:1px dashed #e7ddff88;border-radius:14%}
#ok .memory-duel .back svg{width:54%;transform:rotate(-12deg)}
#ok .memory-duel .back b{position:absolute;left:10%;top:5%;font-size:clamp(11px,1.85vmin,16px);color:white;text-shadow:0 1px 2px #362554}
#ok .memory-duel .face{background:#fff9eb;border-color:#fff;box-shadow:0 4px #d79059,0 6px #181231;transform:rotateY(180deg)}
#ok .memory-duel .face svg{width:92%}#ok .memory-duel .up .back{transform:rotateY(-180deg)}#ok .memory-duel .up .face{transform:rotateY(0)}
#ok .memory-duel [data-owner="나"] .face{border-color:var(--mint);background:#bcf5de;box-shadow:0 4px #469b9a,0 6px #181231}
#ok .memory-duel [data-owner="상대"] .face{border-color:var(--gold);background:#ffefc6}
#ok .memory-duel [data-owner]:not([data-owner=""])::after{content:attr(data-owner);position:absolute;bottom:1%;right:1%;padding:1px 4px;border-radius:9px;background:#241947df;color:white;font-size:clamp(10px,1.6vmin,14px)}
@media(hover:hover){#ok .memory-duel button:enabled:hover .back{border-color:var(--gold);background:#8870db}}
@media(prefers-reduced-motion:no-preference){#ok .memory-duel button span{transition:transform .2s ease}}
@media(min-width:540px) and (min-aspect-ratio:6/5){
  #ok .card[data-mode=memory]{width:min(96vw,830px,100dvh + 270px);grid-template-columns:minmax(0,1fr) clamp(190px,30vw,262px);grid-template-rows:1fr auto auto 1fr}
  #ok [data-mode=memory] #ok-extra{grid-area:1/1/5/2;width:min(100%,100dvh - 62px)}
  #ok [data-mode=memory] header{grid-area:2/2;gap:9px}
  #ok [data-mode=memory] #ok-b{grid-area:3/2}
}
`;
