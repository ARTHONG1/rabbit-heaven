import { nextBudget } from './point-game.js';
import { coord } from './omok-view.js';

const labels = ['A','B','C'];
export const pointCSS = `
#ok .point .bids{display:grid;width:100%;max-width:580px;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--gap)}
#ok .point .bid{--accent:var(--mint);display:grid;align-items:center;justify-items:center;gap:3px;
  grid-template:'mark value' auto 'pos pos' auto 'less more' auto / minmax(0,1fr) minmax(0,1fr);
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

export function pointClock(el,game,time) {
  const mine=game.running(game.me), due=game.due(mine ? game.me : 3-game.me);
  const seconds=Math.max(0,Math.ceil((due-time)/1000));
  const who=mine ? '내' : '상대';
  const status=!Number.isFinite(due) ? '세 자리 결과 확인 중' : !seconds ? '시간 종료 · 확인 중' :
    `${who} ${game.bidding ? '배분' : '선택'} ${seconds}초`;
  if(el.clock.textContent!==status) {
    el.clock.textContent=status;
    el.clock.classList.toggle('urgent',mine && seconds<=10);
  }
}

export function pointPanel(el,session,button,confirm,resign,highlight,op) {
  const {point:g,me}=session, mine=g.first===me;
  const stone=p=>p===1 ? '흑' : '백';
  el.tag.textContent=`${g.round}라운드 · 나(${stone(me)}) vs ${op}(${stone(3-me)})`;
  el.clock=document.createElement('span'); el.clock.className='clock'; el.clock.role='timer'; el.tag.append(el.clock);
  pointClock(el,g,performance.now());
  function note(text,cls='') {
    const node=document.createElement('div'); node.className=cls; node.textContent=text; el.extra.append(node);
    return node;
  }
  if(g.bidding) {
    el.h.textContent=g.locked ? (g.autoBid ? '1점씩 자동 배분했어요' : '배분을 확정했어요') : `내 ${g.budget}점을 나눠 주세요`;
    el.p.textContent=`선택자 ${stone(g.first)} · 동점은 ${mine?'상대':'내'} 몫 | 상대 ${g.peerReady?'확정':'배분 중'}`;
    const row = note('','bids');
    const controls = labels.map((label,k) => {
      const box = document.createElement('div'); box.className = 'bid'; box.dataset.cell = label;
      const marker = document.createElement('b'), position = document.createElement('span'), value = document.createElement('strong');
      marker.textContent = label; position.textContent = coord(g.cells[k],19);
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
    if(!g.locked) note('비공개 · 최소 1점씩, 시간 초과 시 1·1·1점','hint');
    button(g.locked ? '기다리는 중' : '배분 확정',confirm,'y').disabled=g.locked;
  } else {
    const n=g.draft.length;
    el.h.textContent=g.picking ? `한 줄로 세 자리 선택 · ${n}/3` : '상대가 고르고 있어요';
    el.p.textContent=`선택자 ${stone(g.first)} · 내 점수 ${g.budget}점 · 동점은 ${mine?'상대':'내'} 몫`;
    if(g.last.length) note(`지난 결과 · ${g.last.map((i,k)=>`${labels[k]} ${stone(g.board[i])}`).join(' / ')}`,'balance');
    if(g.picking && n) note(g.draft.map((i,k)=>`${labels[k]} ${coord(i,19)}`).join('  ·  '));
    note(g.picking ? (n===3 ? '다시 누르면 취소, 다른 곳을 누르면 새로 선택해요.' :
      '가로·세로·대각선으로 이어진 빈 세 곳을 눌러요.') : '세 자리가 정해지면 동시에 점수를 나눠요.','hint');
    button(g.picking ? '세 자리 확정' : '상대 차례',confirm,'y').disabled=!g.picking || n!==3;
  }
  button('규칙',null).dataset.guide='';
  button('기권',resign);
}
