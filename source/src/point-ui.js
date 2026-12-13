import { nextBudget, SIZE } from './point-game.js';

const colors = ['#80f4d1', '#ffaca8', '#ffda75'];
const labels = ['A','B','C'];
const coord = i => `${Math.floor(i / SIZE) + 1}행 ${i % SIZE + 1}열`;
export const pointCSS = `
#ok .choices.games{grid-template-columns:repeat(4,minmax(0,1fr))}
#ok .games .tile{font-size:clamp(16px,3.5vw,23px)}
#ok .games .tile:nth-child(4){--tile:#cab6ff;--base:#8860c7}
@media(max-width:559px) and (orientation:portrait){
  #ok .choices.games{grid-template-columns:repeat(2,minmax(0,1fr));row-gap:14px}
  #ok .games .tile{padding:6px 1px;gap:2px;font-size:18px}
  #ok .games .tile svg{width:min(13vh,86px)}
}
#ok .card.point{gap:12px;padding:14px}
#ok .point header{gap:3px}
#ok .point #ok-c{width:min(100%,max(202px,100dvh - 340px))}
#ok .point #ok-h{font-size:clamp(20px,3vmin,27px)}
#ok .point .tag{font-size:15px;letter-spacing:0}
#ok .point #ok-p{font-size:15px}
#ok .point #ok-extra{width:100%;font-size:14px;gap:7px}
#ok .point #ok-b{width:100%;gap:8px;flex-wrap:nowrap}
#ok .card.point button{min-height:42px;min-width:0;padding:5px 12px;font-size:16px;touch-action:manipulation}
#ok .point button:disabled{opacity:.55;cursor:default}
#ok .point #ok-b .y{flex:1;max-width:260px}
#ok .bids{width:100%;display:grid;grid-template-columns:repeat(3,1fr);gap:6px}
#ok .bid{display:grid;justify-items:center;gap:4px;padding:5px 1px 9px;border-radius:14px;background:#100e2b88;color:var(--accent)}
#ok .bid strong{font-size:19px;line-height:1.15}
#ok .bid div{display:flex;gap:5px}
#ok .card.point .bid button{padding:0;width:clamp(38px,11vw,44px);font-size:22px;line-height:1}
#ok .point .hint{background:#19143599;border-radius:15px;padding:9px 12px;line-height:1.6;text-align:left}
#ok .point .balance{color:var(--gold);font-size:15px}
#ok .point .clock{color:var(--gold)}
@media(min-width:560px) and (min-aspect-ratio:6/5){
  #ok .card.board.point{--side:min(680px,100dvh - 60px,96vw - 340px);grid-template-rows:1fr auto auto auto 1fr;column-gap:22px}
  #ok .point #ok-c{grid-area:1/1/6/2;width:100%}
  #ok .point #ok-extra{grid-area:3/2}
  #ok .point #ok-b{grid-area:4/2}
}
@media(max-aspect-ratio:6/5){#ok .point.reading #ok-c{display:none}}
@media(max-height:510px),(max-width:355px){
  #ok .card.board.point{padding:9px;gap:8px 16px}
  #ok .point .tag,#ok .point #ok-p,#ok .point #ok-extra,#ok .point .balance{font-size:13px}
  #ok .point #ok-extra{gap:4px}
  #ok .card.point button{padding:4px 9px;min-height:36px;font-size:15px}
  #ok .card.point .bid button{width:36px}
  #ok .point .hint{padding:6px 9px;line-height:1.45}
  #ok .point #ok-c{max-width:max(200px,100dvh - 275px)}
}
@media(max-height:510px) and (orientation:landscape){#ok .point #ok-c{max-width:none}}
`;

export function pointClock(el, game, time) {
  const n = Math.max(0,Math.ceil((game.deadline-time)/1000));
  const value = n ? `${n}초` : '동기화 중';
  if (el.clock.textContent !== value) el.clock.textContent = value;
}

export function pointPanel(el, session, button, confirm, resign, render) {
  const {point:g, me} = session;
  const mine = g.first === me, letter = mine ? 'A' : 'B';
  el.tag.textContent = `포인트 오목 · ${g.round}라운드 · 나 ${me === 1 ? '흑돌' : '백돌'} · `;
  el.clock = document.createElement('span'); el.clock.className = 'clock'; el.tag.append(el.clock);
  pointClock(el,g,performance.now());
  function note(text,cls='') {
    const node = document.createElement('div'); node.className = cls; node.textContent = text; el.extra.append(node);
    return node;
  }
  if (session.surrender) {
    el.h.textContent = '정말 기권할까요?';
    el.p.textContent = '기권하면 패배해요. 유배지에서는 게임 아웃이에요.';
    button('계속하기', () => { session.surrender = false; render(); },'mint');
    button('기권 확정',resign);
    return;
  }
  if (session.rules) {
    el.h.textContent = '포인트 오목 규칙';
    el.p.textContent = '규칙을 보는 동안에도 시간이 흘러요.';
    note('① 번갈아 먼저 골라요. A와 B를 한 칸씩 고르면 중간에 가장 가까운 빈칸이 C가 돼요.\n② 칸마다 1점 이상! 더 많이 낸 쪽이 돌을 놓아요. 동점이면 A·B는 고른 사람, C는 A를 고른 사람이 가져가요.\n③ 다음 점수는 10점 + 남은 점수의 절반(버림). 각 단계 90초 뒤 자동 확정돼요.\n④ 다섯 개 이상 이으면 승리! 동시에 이으면 무승부예요.','hint');
    button('돌아가기', () => { session.rules = false; render(); },'mint');
    return;
  }
  let action;
  if (g.bidding) {
    el.h.textContent = g.locked ? '배분을 확정했어요' : `내 ${g.budget[me]}점을 나눠 주세요`;
    el.p.textContent = `동점이면 내 칸: ${mine ? 'A · C' : 'B'}  |  상대 ${g.peerReady ? '확정' : '배분 중'}`;
    const row = note('','bids');
    const controls = labels.map((label,k) => {
      const box = document.createElement('div'); box.className = 'bid'; box.style.setProperty('--accent',colors[k]); row.append(box);
      const value = document.createElement('strong'), buttons = document.createElement('div');
      box.append(value,buttons);
      const change = delta => {
        if (g.locked || (delta > 0 ? !g.left : g.bids[k] === 1)) return;
        g.bids[k] += delta; refresh();
      };
      const minus = button('−', () => change(-1),'',buttons), plus = button('+', () => change(1),'',buttons);
      minus.setAttribute('aria-label',`${label} 1점 빼기`); plus.setAttribute('aria-label',`${label} 1점 더하기`);
      return () => {
        value.textContent = `${label}  ${g.bids[k]}점`;
        minus.disabled = g.locked || g.bids[k] === 1; plus.disabled = g.locked || !g.left;
      };
    });
    const balance = note('','balance'); balance.setAttribute('aria-live','polite');
    function refresh() {
      controls.forEach(fn => fn());
      balance.textContent = `남은 ${g.left}점  →  다음 ${nextBudget(g.left)}점`;
    }
    refresh();
    note('더 많이 낸 쪽이 차지해요. 상대 점수는 비밀!');
    action = button(g.locked ? '기다리는 중' : '배분 확정',confirm,'y'); action.disabled = g.locked;
  } else {
    const target = g.cells.length ? 'B' : 'A';
    el.h.textContent = g.picking ? `${target} 자리를 골라요` : `상대가 ${target}를 고르고 있어요`;
    el.p.textContent = g.picking ? (g.preview < 0 ? '빈 교차점을 누르고 확정하세요.' : `${target} · ${coord(g.preview)}  |  다시 눌러 변경`) : `내 자리는 ${letter} · 내 점수 ${g.budget[me]}점`;
    if (g.last.length) note(`지난 결과  ·  ${g.last.map((i,k) => `${labels[k]} ${g.board[i] === me ? '나' : '상대'}`).join('  /  ')}`,'balance');
    note('한 칸씩 고르면 중간에 C가 생겨요.\n세 칸에 몰래 점수를 나눠 돌 5개를 이어요.','hint');
    action = button(g.picking ? `${target} 확정` : '상대 차례',confirm,'y'); action.disabled = !g.picking || g.preview < 0;
  }
  button('규칙', () => { session.rules = true; render(); });
  button('기권', () => { session.surrender = true; render(); });
}

export function drawPoints(ctx,s,game,playing) {
  const cx = i => (i%SIZE+.5)*s, cy = i => (Math.floor(i/SIZE)+.5)*s;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `900 ${s*.62}px system-ui`;
  if (playing) game.markers.forEach((i,k) => {
    ctx.beginPath(); ctx.arc(cx(i),cy(i),s*.47,0,Math.PI*2);
    ctx.fillStyle = colors[k]; ctx.fill(); ctx.strokeStyle = '#201b3e'; ctx.lineWidth = .065*s; ctx.stroke();
    ctx.fillStyle = '#201b3e'; ctx.fillText(labels[k],cx(i),cy(i)+.025*s);
  });
  for (const line of game.lines) {
    ctx.beginPath(); ctx.moveTo(cx(line.start),cy(line.start)); ctx.lineTo(cx(line.end),cy(line.end));
    ctx.strokeStyle = line.color === 1 ? '#80f4d1' : '#d63450'; ctx.lineWidth = s*.14; ctx.stroke();
  }
}
