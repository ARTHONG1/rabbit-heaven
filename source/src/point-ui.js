import { nextBudget } from './point-game.js';
import { coord } from './omok-view.js';

const labels = ['A','B','C'];
export const pointCSS = `
#ok .point .bids{display:grid;width:100%;max-width:580px;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--gap)}
#ok .point .bid{--accent:var(--mint);display:grid;align-items:center;justify-items:center;gap:3px;
  grid-template:'mark value' auto 'pos pos' auto 'less more' auto / repeat(2,minmax(0,1fr));
  background:#031b20a6;border-radius:14px;padding:5px;box-shadow:inset 0 2px var(--accent)}
#ok .point .bid[data-cell=B]{--accent:var(--coral)}
#ok .point .bid[data-cell=C]{--accent:var(--gold)}
#ok .point .bid b{grid-area:mark;display:grid;place-items:center;width:25px;height:25px;font-size:15px;font-weight:950;
  color:#152632;background:var(--accent);border-radius:50%}
#ok .point [data-cell=B] b{border-radius:0;clip-path:polygon(50% 0,100% 50%,50% 100%,0 50%);font-size:14px}
#ok .point [data-cell=C] b{border-radius:0;clip-path:polygon(25% 7%,75% 7%,100% 50%,75% 93%,25% 93%,0 50%)}
#ok .point .bid strong{grid-area:value;color:var(--accent);font-size:calc(var(--text) + 4px);font-weight:900;white-space:nowrap}
#ok .point .bid span{grid-area:pos;font-size:var(--text);white-space:nowrap}
#ok .card.board .bid button{grid-area:less;width:100%;padding:0;border-radius:10px;color:var(--accent);font-size:22px;line-height:1}
#ok .card.board .bid button:last-child{grid-area:more}
#ok .point .balance{color:var(--gold);font-weight:850}
#ok .point .hint{color:#b9d6d2;font-size:var(--text);text-wrap:balance}
@media(max-width:355px){
  #ok .point .bid{padding:4px;row-gap:1px}
}
@media(min-width:540px) and (orientation:landscape){
  #ok .point .bids{grid-template-columns:minmax(0,1fr)}
  #ok .point .bid{grid-template:'mark pos less value more' auto / auto 1fr var(--tap) 2.8em var(--tap);
    padding:6px 7px;box-shadow:inset 2px 0 var(--accent)}
  #ok .point .bid b{width:clamp(26px,4vmin,36px);height:clamp(26px,4vmin,36px);font-size:calc(var(--text) + 2px)}
  #ok .point .bid strong{font-size:calc(var(--text) + 2px)}
}
@media(min-width:540px) and (orientation:landscape) and (max-height:540px){
  #ok .point .bid{padding-block:2px}
  #ok .point .bids{gap:3px}
}
@media(min-width:540px) and (orientation:landscape) and (max-height:400px){
  #ok .board.bidding #ok-extra{gap:2px;line-height:1.2}
  #ok .point .bid{padding-block:1px}
}
@media(min-width:540px) and (orientation:landscape) and (max-height:345px){
  #ok .point .bids{gap:2px}
  #ok .card.board .bid button{min-height:34px}
}
`;

export function pointClock(el, game, time) {
  const me = game.me, mine = game.running(me);
  const due = game.due(mine ? me : 3 - me);
  const seconds = Math.max(0,Math.ceil((due-time)/1000));
  const bank = Math.ceil(game.remaining(me,time)/1000);
  const total = `${Math.floor(bank/60)}:${String(bank%60).padStart(2,'0')}`;
  let status = '공개 대기 중';
  if (Number.isFinite(due)) {
    const who = mine ? (game.bidding ? '내 배분' : '내 차례') : '상대';
    const action = game.bidding ? '배분 확정' : `${game.cells.length ? 'B' : 'A'} 확정`;
    const prompt = game.picking && game.preview < 0 ? `빈칸을 골라 ${action}!` : `${action}을 눌러요`;
    const warning = mine && seconds <= 10 ? ` · ${prompt}` : '';
    status = seconds ? `${who} ${seconds}초${warning}` : '시간 종료 · 확인 중';
  }
  const value = `${status} · 내 총시간 ${total}`;
  if (el.clock.textContent !== value) {
    el.clock.textContent = value;
    el.clock.classList.toggle('urgent',mine && seconds <= 10);
  }
}

export function pointPanel(el, session, button, confirm, resign, highlight) {
  const {point:g, me} = session;
  const mine = g.first === me, letter = mine ? 'A' : 'B';
  el.tag.textContent = `포인트 오목 · ${g.round}라운드 · 나 ${me === 1 ? '흑돌' : '백돌'}`;
  el.clock = document.createElement('span'); el.clock.className = 'clock'; el.clock.role = 'timer'; el.tag.append(el.clock);
  pointClock(el,g,performance.now());
  function note(text,cls='') {
    const node = document.createElement('div'); node.className = cls; node.textContent = text; el.extra.append(node);
    return node;
  }
  const bankLimited = g.running(me) && g.bank[me] <= g.phaseMs;
  if (g.idle[me] && (g.pickMs === undefined || g.autoPick[me]) && !g.locked) {
    note('이번에도 직접 확정하지 않으면 져요.','warning');
  }
  if (bankLimited) note('내 총시간이 다 되기 전에 확정해야 해요!','warning');
  if (g.bidding) {
    el.h.textContent = g.locked ? (g.autoBid[me] ? '배분이 자동 확정됐어요' : '배분을 확정했어요') : `내 ${g.budget[me]}점을 나눠 주세요`;
    el.p.textContent = `동점이면 내 칸: ${mine ? 'A · C' : 'B'}  |  상대 ${g.peerReady ? '확정' : '배분 중'}`;
    const row = note('','bids');
    const controls = labels.map((label,k) => {
      const box = document.createElement('div'); box.className = 'bid'; box.dataset.cell = label;
      const marker = document.createElement('b'), position = document.createElement('span'), value = document.createElement('strong');
      marker.textContent = label; position.textContent = coord(g.cells[k]);
      box.role = 'group'; box.setAttribute('aria-label',`${label} ${position.textContent}`);
      box.append(marker,position); row.append(box);
      const change = delta => {
        if (g.locked || performance.now() >= g.due(me) || (delta > 0 ? !g.left : g.bids[k] === 1)) return;
        g.bids[k] += delta; refresh(); highlight(k);
      };
      const minus = button('−', () => change(-1),'',box);
      box.append(value);
      const plus = button('+', () => change(1),'',box);
      minus.setAttribute('aria-label',`${label} 1점 빼기`); plus.setAttribute('aria-label',`${label} 1점 더하기`);
      return () => {
        value.textContent = `${g.bids[k]}점`;
        minus.disabled = g.locked || g.bids[k] === 1; plus.disabled = g.locked || !g.left;
      };
    });
    const balance = note('','balance'); balance.setAttribute('aria-live','polite');
    function refresh() {
      controls.forEach(fn => fn());
      balance.textContent = `남은 ${g.left}점 중 ${Math.floor(g.left/2)}점 이월 → 다음 ${nextBudget(g.left)}점`;
    }
    refresh();
    note('C는 두 칸의 중점에 가장 가까운 빈자리예요.','hint');
    if (!g.locked && !bankLimited) note('시간이 다 되면 지금 배분대로 확정해요.','hint');
    button(g.locked ? '기다리는 중' : '배분 확정',confirm,'y').disabled = g.locked;
  } else {
    const target = g.cells.length ? 'B' : 'A';
    el.h.textContent = g.picking ? `${target} 자리를 골라요` : `상대가 ${target}를 고르고 있어요`;
    el.p.textContent = g.picking ? (g.preview < 0 ? '빈 교차점을 누르고 확정하세요.' : `${target} · ${coord(g.preview)}  |  다시 눌러 변경`) : `내 자리는 ${letter} · 내 점수 ${g.budget[me]}점`;
    if (g.last.length) note(`지난 결과  ·  ${g.last.map((i,k) => `${labels[k]} ${g.board[i] === me ? '나' : '상대'}`).join('  /  ')}`,'balance');
    if (g.autoPick[me]) note(`${letter} 자리가 자동 확정됐어요.`);
    note('A와 B 사이에 C가 생겨요. 각 칸에 더 많이 낸 쪽이 돌을 놓아요.','hint');
    if (g.picking && !bankLimited) note('시간이 다 되면 고른 자리로, 안 고르면 가운데와 가장 가까운 빈칸으로 확정해요.','hint');
    button(g.picking ? `${target} 확정` : '상대 차례',confirm,'y').disabled = !g.picking || g.preview < 0;
  }
  button('규칙', null).dataset.guide = '';
  button('기권',resign);
}
