import { MemoryGame } from './memory-game.js';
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

const STEP = 220, REVEAL = 1000;

export function createMemoryDuel({ el, me, g, send, finish }) {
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
      if (!canPick() || game.open.includes(i) || game.matched.has(game.deck[i])) return;
      flips.push(i);
      outgoing = { g, round, flips: flips.slice() };
      reveal();
      sync();
    };
    board.append(card);
    return card;
  });
  el.extra.append(style,board);

  function paint() {
    const miss = game.open.length === 2;
    const hint = game.complete ? '여덟 쌍을 모두 찾았어요!' : miss ? '다른 동물이에요!' :
      turn() !== me ? '상대 차례' : game.open.length ? '내 차례 · 한 장 더!' : '내 차례 · 두 장을 골라요';
    el.p.innerHTML = `<span class="md-score"><b>나 ${score[me]}쌍</b> : <b>상대 ${score[other]}쌍</b></span><strong>${hint}</strong>`;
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
      stopped = true;
      const a = score[me], b = score[other];
      finish(a === b ? null : a > b, `나 ${a}쌍 : 상대 ${b}쌍`);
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
    if (result === 'miss') {
      round++; flips = []; shown = 0;
      timer = setTimeout(() => {
        timer = null;
        game.hideMiss();
        paint();
        if (flips.length) reveal();
      },REVEAL);
    } else {
      if (result === 'match' || result === 'complete') {
        owners.set(game.deck[i],turn());
        score[turn()]++;
      }
      if (!game.complete) timer = setTimeout(() => {
        timer = null;
        if (turn() === me) paint();
        else reveal();
      },STEP);
    }
    paint();
    if (game.complete) {
      if (turn() !== me) outgoing = { g, round, flips, ack: true };
      settle();
    }
  }

  function receive(data) {
    if (stopped || data?.g !== g || data.round !== round || !Array.isArray(data.flips)) return;
    const next = data.flips;
    if (data.ack === true && game.complete && turn() === me) {
      if (next.length === flips.length && flips.every((i,n) => next[n] === i)) acknowledged = true;
      return;
    }
    if (data.ack !== undefined || game.complete || turn() === me || !extendsTurn(game,flips,next)) return;
    flips = next.slice();
    if (!timer) reveal();
  }

  paint();
  return { receive, sync, destroy() {
    stopped = true;
    clearTimeout(timer);
    board.remove(); style.remove();
  } };
}

const CSS = `
#ok .card[data-mode=memory]{width:min(96vw,560px);padding:clamp(10px,2vmin,18px);gap:clamp(9px,1.8vmin,15px);justify-items:center}
#ok [data-mode=memory] header{gap:4px}
#ok [data-mode=memory] #ok-h{font-size:clamp(21px,4vmin,30px)}
#ok [data-mode=memory] .tag{font-size:clamp(13px,2.1vmin,17px)}
#ok [data-mode=memory] #ok-p{display:grid;gap:4px;font-size:clamp(14px,2.2vmin,18px)}
#ok .md-score{display:flex;align-items:center;justify-content:center;gap:.7em;border-radius:16px;background:#18123f88;padding:3px 14px}
#ok .md-score b{color:var(--mint);font-size:1.12em}#ok .md-score b+b{color:var(--gold)}
#ok [data-mode=memory] #ok-b{width:100%;padding-bottom:5px}
#ok [data-mode=memory] #ok-b button{font-size:16px;min-height:42px;padding:6px 18px}
#ok [data-mode=memory] #ok-extra{width:min(100%,max(232px,100dvh - 252px));padding-bottom:6px}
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
