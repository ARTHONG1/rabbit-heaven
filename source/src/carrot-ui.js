import { warned } from './carrot-game.js';
import { PICK_SECONDS } from './carrot-rounds.js';
import { nickText } from './names.js';
import { carrotCSS } from './carrot-style.js';

const labels = ['A', 'B', 'C'];
const hand = [1, 1, 2, 2, 3, 3];
// 좌표 원점은 당근 잎과 뿌리가 만나는 곳. 카드와 바구니 안에서 같은 그림을 쓴다.
const defs = `<svg aria-hidden="true" width="0" height="0" style="position:absolute;width:0;height:0"><defs>
  <g id="cg-root" stroke-linejoin="round" stroke-linecap="round" stroke-width="2.5">
    <path fill="#89df65" stroke="#346144" d="M-3 2Q-21-7-13-13Q-9-16-5-9Q-8-22 0-22Q7-22 4-9Q10-18 15-12Q20-5 3 2Z"/>
    <path d="M0-13V1M-9-8L0 0 10-8" fill="none" stroke="#50a448"/>
    <path fill="#ff9635" stroke="#873c29" d="M-14 9C-17-6 17-6 14 9Q11 29 2 42C-2 47-10 30-14 9Z"/>
    <path fill="#f36525" d="M10 3Q18 8 1 41L-2 39Q9 15 10 3"/>
    <path stroke="#c75624" d="M-13 12l8 1M11 20l-6 1M-6 29h5"/><path stroke="#ffe691" d="M-9 7Q-7 3-3 4"/>
  </g>
</defs></svg>`;

function carrots(n) {
  const roots = Array.from({length:n}, (_,i) => {
    const x = i - (n - 1) / 2;
    return `<use href="#cg-root" transform="translate(${x*26} ${Math.abs(x)*4}) rotate(${x*11})"/>`;
  });
  return `<svg aria-hidden="true" viewBox="-50 -24 100 74">${roots.join('')}</svg>`;
}

function basket(i) {
  const eyes = [
    '<path d="M71 96q4-9 9 0m20 0q4-9 9 0"/>',
    '<path d="M75 92v5m30-5v5" stroke-width="6"/>',
    '<path d="M75 92v5m26-6 8 4-8 3"/>'
  ];
  return `<svg class="cg-art" aria-hidden="true" viewBox="0 0 180 140" stroke="#623643" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
    <ellipse cx="90" cy="127" rx="71" ry="8" fill="#6a385f33" stroke="none"/>
    <path d="M34 69C39-11 139-12 146 69" fill="none" stroke-width="16"/>
    <path d="M34 69C39-11 139-12 146 69" fill="none" stroke="#e69348" stroke-width="9"/>
    <path d="M39 44C55 2 112 1 134 37" fill="none" stroke="#ffdb82" stroke-width="4"/>
    <ellipse cx="90" cy="65" rx="74" ry="17" fill="#ac5b38"/>
    <g class="cg-harvest"></g>
    <path fill="#ffbc59" d="M19 65L32 114Q36 127 53 128Q92 132 130 127Q143 126 148 112L161 65Z"/>
    <path fill="#dc7c39" stroke="none" d="M23 73L155 75L152 88Q90 95 26 86ZM29 94L35 112Q36 124 53 126Q132 132 141 119L151 91Q146 107 132 112Q64 128 29 94"/>
    <path fill="none" stroke="#ac5b38" stroke-width="3" d="M28 98Q88 111 149 98M34 112Q90 124 145 112M44 82L51 126M61 86L66 128M118 86L114 128M136 82L129 126"/>
    <path stroke="#ffdf86" d="M32 91l9 2m8 1 10 1m65 1 8-1m7-2 8-1m-98 15 9 2m62 0 9-2"/>
    <path fill="var(--ribbon)" d="M19 57Q89 71 161 57C171 56 171 74 161 76Q89 90 19 76C9 75 9 56 19 57Z"/>
    <path fill="none" stroke="#fff9db" stroke-width="3" stroke-dasharray="5 6" d="M20 63Q91 77 160 63"/>
    <path fill="#ffdb89" stroke="none" d="M66 85Q90 87 115 85L111 114Q89 118 68 114Z"/>
    <path stroke="#f1876d" stroke-width="6" d="M70 103h5m30 0h5"/>
    <g fill="none">${eyes[i]}<path d="M85 101q5 8 10 0" stroke-width="3"/></g>
    <g transform="translate(140 70) rotate(-10)" fill="var(--ribbon)" stroke-width="3">
      <path d="M0 3L-6 22L-12 16L-20 17L-6 0M0 3L7 23L13 16L21 17L6 0"/>
      <path d="M0 0Q-22-22-19 1Q-18 15 0 3Q20 15 19-3Q19-20 0 0"/><circle r="6" fill="#fff3bb"/>
    </g>
  </svg>`;
}

// 바구니 속 당근은 뒤에서 앞으로 겹쳐 쌓고, 14개 이상이면 합계와 터짐 표시로 구분한다.
function harvest(total) {
  const pile = [[90,37,0],[60,41,-28],[120,41,28],[76,29,-14],[104,29,14],[44,49,-36],
    [136,49,36],[90,47,4],[66,50,-20],[114,50,20],[81,55,-10],[99,55,10],[90,25,-5]];
  return pile.slice(0,total).map(([x,y,r]) => `<use href="#cg-root" transform="translate(${x} ${y}) rotate(${r})"/>`).join('');
}

export function createCarrotUI({root, me, players, submit, leave, exile}) {
  root.innerHTML = `<style>${carrotCSS}</style><section class="cg" aria-label="무거운 13">${defs}
    <div class="cg-head">
      <h2>무거운 <b>13</b></h2><span class="cg-round"></span>
      <button type="button" data-guide>규칙</button><button type="button" class="cg-exit">기권</button>
    </div>
    <div class="cg-clock"><span role="timer"></span><div><i></i></div><span class="cg-count"></span></div>
    <div class="cg-tip" role="status" tabindex="-1"></div>
    <div class="cg-bins" role="group" aria-label="바구니 선택">
      ${labels.map((label,i) => `<button type="button" data-basket="${i}" aria-pressed="false">
        <span class="cg-label">${label}</span>${basket(i)}<span class="cg-pop">펑!</span>
        <span class="cg-sum"><small></small><b></b><em> / 13</em></span><span class="cg-fill"><i></i></span>
      </button>`).join('')}
    </div>
    <div class="cg-turn">
      <div class="cg-hand" role="group" aria-label="당근 카드 선택">${hand.map((n,i) =>
        `<button type="button" data-card="${n}" aria-label="당근 ${n}개, ${i%2+1}번째 카드" aria-pressed="false"><b>${n}</b>${carrots(n)}</button>`).join('')}</div>
      <button type="button" data-confirm disabled>선택 확정</button>
    </div>
    <div class="cg-team" role="list" aria-label="참가자와 남은 하트" style="--cols:${Math.min(players.length,4)}">
      ${players.map(p => `<div role="listitem" class="cg-player${p.id===me?' cg-me':''}"><span></span><strong></strong><small></small></div>`).join('')}
    </div>
    <dialog aria-labelledby="cg-exit-title"><h3 id="cg-exit-title">기권하면 패배해요</h3>
      <p>${exile?'유배지에서 지면 게임 아웃이에요. ':''}친구들은 계속해요. 이 창에서도 시간은 흘러요.</p><button type="button" autofocus>계속하기</button> <button type="button" class="cg-leave">기권 확정</button>
    </dialog>
  </section>`;
  const get = sel => root.querySelector(sel);
  const board = get('.cg'), tip = get('.cg-tip'), clock = get('.cg-clock'), countText = get('.cg-count');
  const confirm = get('[data-confirm]'), dialog = get('dialog');
  const bins = [...root.querySelectorAll('[data-basket]')], cards = [...root.querySelectorAll('[data-card]')];
  const roster = [...root.querySelectorAll('.cg-player')];
  const names = players.map(p => nickText(p.nick) || '친구 토끼');
  roster.forEach((row,i) => {
    row.querySelector('span').textContent = players[i].id===me ? '나' : names[i];
    row.title = names[i];
  });
  const exit = get('.cg-exit');
  function escape() {
    if (exit.disabled || !mine) return;
    if (dialog.open) dialog.close();
    else if (mine.out) leave();
    else dialog.showModal();
  }
  exit.onclick = escape;
  dialog.querySelector('button').onclick = () => dialog.close();
  get('.cg-leave').onclick = () => { dialog.close(); leave(); };
  board.onkeydown = e => {
    if (e.key !== 'Escape') return;
    e.stopPropagation();
    e.preventDefault();
    if (!e.repeat) escape();
  };

  let basketIndex = -1, cardIndex = -1, submitted = false, enabled = false;
  let round, phase, locked, tick, count, alive, mine, warning, goneCount, urgent;
  function choice() {
    bins.forEach((b,i) => b.setAttribute('aria-pressed', i===basketIndex));
    cards.forEach((b,i) => b.setAttribute('aria-pressed', i===cardIndex));
    const ready = basketIndex >= 0 && cardIndex >= 0;
    confirm.disabled = !enabled || !ready;
    confirm.textContent = enabled ? (ready ? `${labels[basketIndex]}에 ${hand[cardIndex]}개 넣기` : '선택 확정')
      : mine.out ? '관전 중' : phase==='show' ? '결과 공개' : phase==='open' ? '공개 준비 중' : submitted ? '확정 완료' : '선택 마감';
    if (!enabled) return;
    if (urgent) {
      const action = ready ? '넣기 버튼을 눌러요.' : basketIndex >= 0 ? '카드를 골라요.'
        : cardIndex >= 0 ? '바구니를 골라요.' : '바구니와 카드를 골라요.';
      tip.textContent = action + (warning ? ' 또 놓치면 기권패예요!' : ' 늦으면 자동 선택돼요.');
      return;
    }
    tip.textContent = warning ? '이번에도 확정하지 않으면 기권패예요!' : ready ? '확정하면 바꿀 수 없어요.' : basketIndex >= 0 ? '당근 카드 한 장을 골라요.'
      : cardIndex >= 0 ? '당근을 담을 바구니를 골라요.' : '바구니와 카드를 골라요. 13개를 넘으면 펑!';
  }
  bins.forEach((b,i) => b.onclick = () => { if (enabled) { basketIndex = i; choice(); } });
  cards.forEach((b,i) => b.onclick = () => { if (enabled) { cardIndex = i; choice(); } });
  confirm.onclick = () => {
    if (!enabled || confirm.disabled) return;
    if (submit({basket:basketIndex, card:hand[cardIndex]})) {
      submitted = true;
      lockChoice();
    } else tip.textContent = '확정하지 못했어요. 다시 시도해 주세요.';
  };
  function lockChoice() {
    enabled = false;
    if (document.activeElement?.matches('[data-confirm],[data-basket],[data-card]')) tip.focus({preventScroll:true});
    for (const b of [...bins,...cards]) b.disabled = true;
    choice();
    tip.textContent = mine.out ? '탈락했어요. 남은 친구들의 경기를 관전해요.' : phase==='open' ? '모두의 선택을 공개하고 있어요.'
      : submitted ? `${labels[basketIndex]}에 ${hand[cardIndex]}개 확정! 친구들을 기다려요.` : '친구들의 선택을 기다려요.';
  }

  function paintBoard(state,last,gone,quits) {
    board.classList.toggle('cg-show', !!last);
    bins.forEach((b,i) => {
      const total = last ? last.totals[i] : state.baskets[i];
      const burst = last?.burst.includes(i) || false;
      b.classList.toggle('cg-burst',burst);
      b.classList.toggle('cg-added', !!last && total>last.before[i]);
      b.querySelector('.cg-harvest').innerHTML = harvest(total);
      const sum = last ? `${last.before[i]} + ${total-last.before[i]} = ` : '';
      b.querySelector('small').textContent = sum;
      b.querySelector('b').textContent = total;
      b.querySelector('i').style.width = `${Math.min(total/13,1)*100}%`;
      b.setAttribute('aria-label',`${labels[i]} 바구니, ${sum}${total}개${burst?', 터짐':''}`);
    });
    roster.forEach((row,i) => {
      const p = state.players.find(p => p.id===players[i].id);
      const move = last?.moves.find(m => m.id===p.id), hurt = !!last?.hurt.includes(p.id);
      const info = move ? `${move.auto?'자동 ':''}${labels[move.basket]} +${move.card}${hurt?' · ♥−1':''}` : '';
      const out = p.forfeit || quits.has(p.id) ? '기권패' : p.out && !p.disconnected ? '탈락'
        : p.disconnected || gone.has(p.id) ? '연결 종료' : '';
      row.classList.toggle('cg-out',!!out);
      row.classList.toggle('cg-hurt',hurt);
      row.querySelector('strong').textContent = out || '♥'.repeat(p.hp) + '♡'.repeat(3-p.hp);
      row.querySelector('small').textContent = info;
      row.setAttribute('aria-label',`${p.id===me?'나, ':''}${names[i]}, ${out || `하트 ${p.hp}개`} ${info}`);
    });
    if (last) {
      const burst = last.burst.map(i => labels[i]).join('·');
      tip.textContent = state.result && !last.moves.length ? '승부가 끝났어요. 결과 확인 중…'
        : warning && !mine.out && !state.result ? '자동 선택됐어요. 다음에도 놓치면 기권패예요!'
        : !burst ? '모든 바구니가 안전해요!' : `${burst} 바구니가 터졌어요! ` +
        (last.hurt.includes(me) ? (mine.out ? '하트가 없어 탈락했어요.' : '내 하트 −1') : '넣은 토끼는 하트 −1');
    }
  }

  // 같은 라운드에서는 시계와 확정 인원만 갱신한다. 손패·바구니는 라운드 전환 때만 바뀐다.
  function update(frame) {
    const {state,gone,quits} = frame;
    const last = frame.phase==='show' ? state.last : null;
    const nextRound = last ? last.round : state.round;
    const sec = Math.max(0,Math.ceil(frame.seconds));
    const low = frame.phase==='pick' && !frame.locked && sec<=10;
    if (round!==nextRound || phase!==frame.phase || locked!==frame.locked || goneCount!==gone.size || urgent!==low) {
      urgent = low;
      const redraw = round!==nextRound || phase!==frame.phase || goneCount!==gone.size;
      goneCount = gone.size;
      if (round!==nextRound || last) { basketIndex = cardIndex = -1; submitted = false; }
      round = nextRound; phase = frame.phase; locked = frame.locked;
      mine = state.players.find(p => p.id===me);
      warning = warned(state,me);
      alive = state.players.filter(p => !p.out && !gone.has(p.id)).length;
      exit.textContent = mine.out ? '관전 종료' : '기권';
      exit.disabled = !!state.result;
      if (dialog.open && (mine.out || state.result)) dialog.close();
      enabled = phase==='pick' && !locked && !mine.out && !submitted;
      if (enabled) {
        bins.forEach(b => b.disabled = false);
        choice();
      } else lockChoice();
      if (redraw) {
        const available = mine.cards.slice();
        cards.forEach((b,i) => {
          const at = available.indexOf(hand[i]);
          b.classList.toggle('cg-used',at<0);
          b.disabled = !enabled || at<0;
          if (at>=0) available.splice(at,1);
        });
        get('.cg-round').textContent = `${round}라운드`;
        paintBoard(state,last,gone,quits);
        tick = count = null;
      }
    }
    const alert = enabled && urgent;
    if (tick!==sec || clock.classList.contains('cg-low')!==alert) {
      tick = sec;
      clock.classList.toggle('cg-low',alert);
      clock.firstElementChild.textContent = phase==='pick' ? `${alert?'서둘러요! ':''}${sec}초` : last ? '공개' : '대기';
      clock.querySelector('i').style.width = `${phase==='pick' ? Math.min(100,sec*100/PICK_SECONDS) : 100}%`;
    }
    if (count!==frame.count) {
      count = frame.count;
      countText.textContent = last ? `${alive}명 생존` : `${count}/${alive}명 확정`;
    }
  }
  return {update, escape, destroy() { if (dialog.open) dialog.close(); root.replaceChildren(); }};
}
