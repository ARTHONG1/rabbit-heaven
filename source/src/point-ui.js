import { nextBudget, SIZE } from './point-game.js';

const colors = ['#80f4d1', '#ffaca8', '#ffda75'];
const labels = ['A','B','C'];
const coord = i => `${Math.floor(i / SIZE) + 1}행 ${i % SIZE + 1}열`;
export const pointCSS = `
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
#ok .point .clock{display:block;color:var(--gold);font-variant-numeric:tabular-nums}
#ok .point .clock.urgent,#ok .point .warning{color:#ffaca8;font-weight:950}
@media(min-width:560px) and (min-aspect-ratio:6/5){
  #ok .card.board.point{--side:min(680px,100dvh - 60px,96vw - 340px);grid-template-rows:1fr auto auto auto 1fr;column-gap:22px}
  #ok .point #ok-c{grid-area:1/1/6/2;width:100%}
  #ok .point #ok-extra{grid-area:3/2}
  #ok .point #ok-b{grid-area:4/2}
}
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

export function pointPanel(el, session, button, confirm, resign, render) {
  const {point:g, me} = session;
  const mine = g.first === me, letter = mine ? 'A' : 'B';
  el.tag.textContent = `포인트 오목 · ${g.round}라운드 · 나 ${me === 1 ? '흑돌' : '백돌'}`;
  el.clock = document.createElement('span'); el.clock.className = 'clock'; el.tag.append(el.clock);
  pointClock(el,g,performance.now());
  function note(text,cls='') {
    const node = document.createElement('div'); node.className = cls; node.textContent = text; el.extra.append(node);
    return node;
  }
  if (g.idle[me] && (g.pickMs === undefined || g.autoPick[me]) && !g.locked) {
    note('이번 라운드도 직접 확정한 게 없으면 져요.','warning');
  }
  const bankLimited = g.running(me) && g.bank[me] <= g.phaseMs;
  if (bankLimited) {
    note('내 총시간이 다 되면 져요. 꼭 확정해요!','warning');
  }
  let action;
  if (g.bidding) {
    el.h.textContent = g.locked ? (g.autoBid[me] ? '배분이 자동 확정됐어요' : '배분을 확정했어요') : `내 ${g.budget[me]}점을 나눠 주세요`;
    el.p.textContent = `동점이면 내 칸: ${mine ? 'A · C' : 'B'}  |  상대 ${g.peerReady ? '확정' : '배분 중'}`;
    const row = note('','bids');
    const controls = labels.map((label,k) => {
      const box = document.createElement('div'); box.className = 'bid'; box.style.setProperty('--accent',colors[k]); row.append(box);
      const value = document.createElement('strong'), buttons = document.createElement('div');
      box.append(value,buttons);
      const change = delta => {
        if (g.locked || performance.now() >= g.due(me) || (delta > 0 ? !g.left : g.bids[k] === 1)) return;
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
      balance.textContent = `남은 ${g.left}점 중 ${Math.floor(g.left/2)}점 이월 → 다음 ${nextBudget(g.left)}점`;
    }
    refresh();
    note(g.locked || bankLimited ? '더 많이 낸 쪽이 차지해요. 상대 점수는 비밀!'
      : '더 많이 낸 쪽이 차지해요.\n시간이 다 되면 지금 배분으로 확정해요. 기본은 1점씩!');
    action = button(g.locked ? '기다리는 중' : '배분 확정',confirm,'y'); action.disabled = g.locked;
  } else {
    const target = g.cells.length ? 'B' : 'A';
    el.h.textContent = g.picking ? `${target} 자리를 골라요` : `상대가 ${target}를 고르고 있어요`;
    el.p.textContent = g.picking ? (g.preview < 0 ? '빈 교차점을 누르고 확정하세요.' : `${target} · ${coord(g.preview)}  |  다시 눌러 변경`) : `내 자리는 ${letter} · 내 점수 ${g.budget[me]}점`;
    if (g.last.length) note(`지난 결과  ·  ${g.last.map((i,k) => `${labels[k]} ${g.board[i] === me ? '나' : '상대'}`).join('  /  ')}`,'balance');
    if (g.autoPick[me]) note(`${letter} 자리가 자동 확정됐어요.`);
    const rule = 'A와 B 사이에 C가 생겨요. 세 칸에 점수를 나눠 돌 5개를 이어요.';
    note(bankLimited ? rule : `${rule}\n시간이 다 되면 고른 자리로, 안 고르면 가운데와 가장 가까운 빈칸으로 확정해요.`,'hint');
    action = button(g.picking ? `${target} 확정` : '상대 차례',confirm,'y'); action.disabled = !g.picking || g.preview < 0;
  }
  button('규칙', null).dataset.guide = '';
  button('기권',resign);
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
