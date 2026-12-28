import { createCellNotes } from './cell-notes.js';
import { CellEntry } from './cell-entry.js';
import { checkGuess, checkSecret, makeSecret, normalize } from './equation-rules.js';
import { createEquationStage } from './equation-stage.js';
import { equationCSS } from './equation-style.js';

const icons = {
  time: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 018 0v3m-4 5v2"/>',
  swap: '<path d="M3 8h18l-4-4m4 12H3l4 4"/>',
  erase: '<path d="M3 12l6-8h11q2 0 2 2v12q0 2-2 2H9zM12 9l6 6m0-6l-6 6"/>',
  magic: '<path d="M10 4c1 7 1 7 8 9-7 1-7 1-8 9-2-8-2-8-8-9 6-2 6-2 8-9zm9-2v6m-3-3h6"/>',
  eye: '<path d="M2 12Q12-3 22 12 12 27 2 12z"/><circle cx="12" cy="12" r="3"/>',
  check: '<path d="M4 12l5 5L20 6"/>',
};
const icon = key => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[key]}</svg>`;
const signs = { G: '✓', Y: '↔', R: '−' };
const clues = { G: '제자리', Y: '다른 자리', R: '없거나 다 씀' };
const legend = Object.keys(signs).map(c => `<span><i class="${c}">${signs[c]}</i>${clues[c]}</span>`).join('');
const blank = () => Array(9).fill('');
const keys = [...'123+−456×÷789='].map(k => `<button data-k="${k}" class="${k === '=' ? 'equals' : /\d/.test(k) ? 'digit' : 'operator'}">${k}</button>`).join('');
const text = (el, s) => { if (el.textContent !== s) el.textContent = s; };

function layout(solo) {
  return `<style>${equationCSS}</style>
  <div class="shell">
    <header>
      <h1><span class="lamps" aria-hidden="true"><i></i><i></i><i></i></span>수식 신호등</h1>
      <div class="score"><b id="eq-turn"></b><strong role="timer">${icon('time')}<span id="eq-clock"></span></strong><span id="eq-peer"></span></div>
      <nav><button id="eq-guide">규칙</button><button id="eq-agree" ${solo ? 'hidden' : ''}>수업 마치기</button><button id="eq-exit">${solo ? '나가기' : '기권'}</button></nav>
    </header>
    <div class="arena glass">
      <div class="scene"><canvas aria-label="두 선수의 대결 무대"></canvas></div>
      <div class="players"><b><small>나</small><span></span></b><i>VS</i><b><small>${solo ? '연습' : '상대'}</small><span></span></b></div>
    </div>
    <section class="notes glass">
      <div class="intro">
        <h2>${icon('lock')}<span id="eq-task"></span></h2>
        <p id="eq-instructions"></p>
        <div class="tools"><button id="eq-help">${icon('magic')}도움 식 받기</button><button id="eq-undo">원래대로</button></div>
      </div>
      <div class="log-head"><h2>내 추측 기록</h2></div>
      <button id="eq-peek" aria-label="길게 눌러 내 비밀 식 확인">${icon('eye')}<span>꾹 눌러 내 식 보기</span></button>
      <div class="legend">${legend}</div>
      <div id="eq-history" tabindex="0" aria-label="지난 추측과 신호" role="region"></div>
    </section>
    <section class="editor glass">
      <div class="toolbar"><h2 id="eq-title"></h2>
        <button id="eq-lock">${icon('lock')}<span></span></button>
        <button id="eq-swap" aria-label="등호 위치 바꾸기">${icon('swap')}<span>등호 이동</span></button>
        <button id="eq-clear">비우기</button>
      </div>
      <div class="cells" role="group" aria-label="아홉 칸">${blank().map((_, i) => `<button data-cell="${i}"><span></span>${icon('lock')}</button>`).join('')}</div>
      <div id="eq-hint" role="status"></div>
      <div class="pad">${keys}<button id="eq-erase" aria-label="지우기">${icon('erase')}</button></div>
      <button class="primary" id="eq-send">${icon('check')}<span></span></button>
    </section>
  </div>
  <dialog aria-labelledby="eq-dialog-title"><h2 id="eq-dialog-title"></h2><div class="content"></div><div class="actions"></div></dialog>`;
}

function guide(solo) {
  return (solo ? `<h3>연습 친구의 식을 찾아요</h3>
    <p>친구가 <b>12×13=156</b>처럼 계산이 맞는 식을 숨겼어요. 1~9와 + − × ÷ = 만 쓸 수 있어요. 한 차례에 5분씩, 한 줄을 제출하면 바로 신호가 켜져요.</p>` : `<h3>1. 나만 아는 식을 만들어요</h3>
    <p>아홉 칸에 1~9와 + − × ÷를 쓰고, =는 딱 한 번 넣어요. 예를 들어 <b>12×13=156</b>처럼 양쪽 값이 같아야 해요. 등호 외에는 여러 번 써도 돼요.</p>
    <p>숫자를 붙이면 한 수가 돼요. 연산 기호는 수 사이에만 써요. × ÷부터 계산하고 같은 순위는 왼쪽부터 계산해요. 분수도 그대로 비교해요. 0은 쓸 수 없고 계산 도중이나 끝에도 0이 나오면 안 돼요.</p>
    <p>준비 시간은 5분이에요. 도움 식을 고쳐 써도 괜찮아요. 시간이 다 되면 완성한 올바른 식이 확정되고, 아니면 새 식을 받아요.</p>
    <h3>2. 상대의 식을 찾아요</h3>
    <p>한 차례에 5분씩, 두 사람 모두 한 줄씩 추측해요. 둘 다 내거나 시간이 지나면 내 줄에 신호가 켜져요.</p>`) + `
    <p>추측은 <b>1234=5678</b>처럼 계산이 틀려도 돼요. 기호 위치도 자유지만 아홉 칸과 등호 하나는 꼭 지켜요.</p>
    <div class="legend">${legend}</div>
    <p>같은 글자는 초록을 먼저 세고 남은 수만큼 왼쪽부터 노랑이에요. 빨강은 그 글자가 없거나 다른 칸에서 다 썼다는 뜻이에요.</p>
    <p>같은 칸을 두 번 누르면 나만 보는 메모가 열려요. 확정·의심·제외를 표시하거나 후보를 여러 개 골라요. 다음 차례에도 남지만 제출되지는 않아요.</p>
    <p>원하는 칸을 누른 뒤 숫자나 기호를 넣으면 그 칸만 바뀌어요. 지난 줄을 복사해 고쳐도 돼요. 칸을 누르고 ‘칸 고정’을 선택하면 다음 차례에도 남아요. 바꾸려면 그 칸을 선택해 고정을 풀어요. ‘등호 이동’을 누른 뒤 다른 칸을 고르면 두 글자가 맞바뀌어요.</p>
    <h3>${solo ? '' : '3. '}모두 초록이면 성공!</h3>
    <p>못 낸 차례에는 단서가 없어요. 순서까지 모두 맞혀야 해요.${solo ? '' : ' 먼저 제출해도 유리하지 않아요. 동시에 맞히면 새 식으로 다시 겨뤄요. 둘 다 연속 두 차례 못 내거나 수업 마치기에 동의하면 승패 없이 끝나요. 혼자 기권하면 져요.'}</p>
    <p>키보드의 * / - 도 쓸 수 있어요. 화살표로 칸 선택 · Backspace로 지우기 · Enter로 제출</p>`;
}

// Red tiles refer to unallocated occurrences, not necessarily to absent characters.
function historyRow({ guess, colors }, index) {
  const row = document.createElement('div');
  row.className = 'entry';
  const num = document.createElement('small');
  num.textContent = index + 1;
  num.title = `${index + 1}번째 추측`;
  row.append(num);
  if (!guess) {
    const missed = document.createElement('span');
    missed.textContent = '시간 초과 · 제출하지 않았어요';
    row.append(missed);
    return row;
  }
  for (let i = 0; i < 9; i++) {
    const c = colors[i], tile = document.createElement('b'), mark = document.createElement('i');
    tile.className = c;
    const used = c === 'R' && [...guess].some((x, j) => x === guess[i] && colors[j] !== 'R');
    tile.title = `${i + 1}번 칸 ${guess[i]} · ${used ? '다른 칸에서 다 썼어요' : clues[c]}`;
    tile.setAttribute('aria-label', tile.title);
    mark.textContent = signs[c];
    mark.setAttribute('aria-hidden', 'true');
    tile.append(guess[i], mark);
    row.append(tile);
  }
  const copy = document.createElement('button');
  copy.dataset.copy = index;
  copy.setAttribute('aria-label', `${index + 1}번째 추측 복사`);
  copy.textContent = '복사';
  row.append(copy);
  return row;
}

export function openEquation({ onExit, onSubmit, onDraft, onAgree, looks, lambs, myName, opName, solo = false }) {
  const root = document.createElement('section');
  root.id = 'eq';
  root.tabIndex = -1;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', solo ? '수식 신호등 연습' : '수식 신호등 대결');
  root.innerHTML = layout(solo);
  const $ = s => root.querySelector(s);
  const dialog = $('dialog'), hint = $('#eq-hint'), peer = $('#eq-peer'), clock = $('#eq-clock');
  const history = $('#eq-history'), peek = $('#eq-peek'), agree = $('#eq-agree'), send = $('#eq-send');
  const help = $('#eq-help'), undo = $('#eq-undo'), lock = $('#eq-lock'), swap = $('#eq-swap');
  const cells = [...root.querySelectorAll('[data-cell]')], pad = [...root.querySelectorAll('.pad button')];
  $('.players b:first-child span').textContent = myName || '나';
  $('.players b:last-child span').textContent = opName || (solo ? '연습 친구' : '친구');
  document.body.append(root);
  root.focus({ preventScroll: true });
  const stage = createEquationStage($('canvas'), { looks, lambs });

  let v, turn, closed = false, sent = false, logSize = -1, viewStamp;
  const entry = new CellEntry(9), line = entry.cells;
  let original, moving = false, suggestion = '';
  const pins = new Set();
  const notes = createCellNotes(root, [...'123456789+−×÷='], drawLine);
  const setup = () => v.phase === 'setup';
  const locked = () => sent || v.locked || !!v.outcome;
  const blocked = () => closed || !v || !!document.querySelector('dialog[open]');
  const editable = () => !blocked() && !locked() && v.ms > 0;
  const focus = () => root.focus({ preventScroll: true });
  const validate = str => (setup() ? checkSecret : checkGuess)(str);

  function message(msg, error = false) {
    text(hint, msg);
    hint.classList.toggle('error', error);
  }
  function tip() {
    if (v.outcome) return '대결 결과를 확인하고 있어요.';
    if (locked()) return '상대가 마칠 때까지 잠시 기다려 주세요.';
    if (moving) return '등호와 자리를 바꿀 칸을 눌러 주세요.';
    if (pins.has(entry.cursor)) return '고정한 칸이에요. 바꾸려면 고정을 풀어 주세요.';
    if (entry.empty && (setup() || !v.history.length)) return '칸을 한 번 누르면 입력, 두 번 누르면 메모! 등호는 한 번만.';
    if (entry.full) return validate(line.join('')) || (setup() ? '계산이 맞아요! 이 식으로 확정할까요?' : '준비됐어요. 바꾸려면 원하는 칸을 눌러요.');
    if (line[entry.cursor]) return `${entry.cursor + 1}번 칸 선택 · 숫자나 기호를 누르면 이 칸만 바뀌어요.`;
    if (setup()) return '1~9와 연산 기호를 쓰고, 등호는 딱 한 번!';
    const prev = v.history.at(-1);
    if (prev && !prev.guess) return '지난 차례는 시간 초과! 이번에는 꼭 제출해요.';
    if (prev && prev.colors[prev.guess.indexOf('=')] === 'Y') return '노란 등호를 다른 칸으로 옮겨 볼까요?';
    return '등호는 한 번만! 추측은 계산이 틀려도 괜찮아요.';
  }
  function drawLine() {
    const frozen = locked(), masked = setup() && frozen;
    if (frozen) notes.close();
    cells.forEach((b, i) => {
      const value = masked ? '•' : line[i];
      text(b.firstElementChild, value);
      b.disabled = frozen;
      b.classList.toggle('current', !frozen && i === entry.cursor);
      b.classList.toggle('pinned', pins.has(i));
      b.classList.toggle('source', moving && value === '=');
      notes.decorate(b, i, `${i + 1}번 칸 ${masked ? '비밀' : value || '빈칸'}${pins.has(i) ? ' 고정' : ''}`);
      b.setAttribute('aria-pressed', String(!frozen && i === entry.cursor));
    });
    lock.hidden = setup();
    lock.disabled = frozen || !line[entry.cursor];
    lock.setAttribute('aria-pressed', String(pins.has(entry.cursor)));
    text($('#eq-lock span'), pins.has(entry.cursor) ? '고정 풀기' : '칸 고정');
    swap.disabled = frozen;
    swap.setAttribute('aria-pressed', String(moving));
    text($('#eq-swap span'), moving ? '이동 취소' : '등호 이동');
    $('#eq-clear').disabled = frozen || !line.some(Boolean);
    for (const key of pad) key.disabled = frozen;
    send.disabled = frozen;
    text($('#eq-send span'), v.outcome ? '결과 확인 중' : frozen ? (setup() ? '내 식 확정 완료' : '제출 완료') : setup() ? '내 식 확정' : '추측 제출');
    undo.hidden = !original || frozen;
    message(tip());
  }
  function changed() {
    moving = false;
    drawLine();
    if (setup()) onDraft(line.join(''));
  }
  function choose(i) {
    entry.select(i);
    if (!moving || pins.has(i)) { moving = false; drawLine(); return; }
    const from = line.indexOf('=');
    [line[from], line[i]] = [line[i], line[from]];
    entry.select(line[from] ? i : from);
    changed();
  }
  function insert(k) {
    if (moving) return message(tip());
    if (!/^[1-9+−×÷=]$/.test(k)) return message('1~9와 + − × ÷ = 만 쓸 수 있어요.', true);
    if (k === '=' && line.includes('=') && line[entry.cursor] !== '=') {
      const existing = line.indexOf('=');
      cells[existing].classList.add('source');
      return message(`${existing + 1}번 칸에 이미 등호가 있어요.`, true);
    }
    if (pins.has(entry.cursor)) return message(tip(), true);
    if (!entry.put(k)) return message('아홉 칸이 찼어요. 고칠 칸을 눌러 주세요.', true);
    changed();
  }
  function erase(back = true) {
    if (moving) { moving = false; drawLine(); return; }
    if (pins.has(entry.cursor)) return message('고정한 칸은 먼저 풀어 주세요.', true);
    if (entry.erase(back)) changed();
  }
  function replace(next) {
    // Copy and paste are atomic: no partial overwrites or extra equals around pins.
    if ([...pins].some(i => next[i] !== line[i])) return message('다른 글자가 고정돼 있어요. 먼저 풀어 주세요.', true);
    entry.reset(next, Math.max(0, next.findIndex((_, i) => !pins.has(i))));
    changed();
  }
  function submit() {
    if (!editable()) return;
    if (moving) return message(tip());
    const str = line.join(''), error = validate(str);
    if (error) return message(error, true);
    // The host may synchronously update (even advance the round) inside onSubmit.
    const before = turn;
    const ok = onSubmit(str);
    if (closed || turn !== before || locked()) return;
    if (!ok) return message('제출하지 못했어요. 남은 시간을 확인해 주세요.', true);
    sent = true; render();
  }

  // Only put the secret in the document for the duration of an intentional hold.
  let holdTimer, holding = false;
  function cover() {
    clearTimeout(holdTimer); holding = false;
    text(peek.lastElementChild, '꾹 눌러 내 식 보기');
    peek.classList.remove('revealed');
  }
  function reveal() {
    if (holding || blocked() || !v.mySecret) return;
    holding = true;
    holdTimer = setTimeout(() => {
      if (!holding || blocked() || !v.mySecret) return;
      text(peek.lastElementChild, v.mySecret);
      peek.classList.add('revealed');
    }, 360);
  }
  peek.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0 || blocked()) return;
    peek.setPointerCapture(e.pointerId); reveal();
  };
  peek.onpointerup = peek.onpointercancel = peek.onlostpointercapture = peek.onblur = cover;
  peek.oncontextmenu = e => e.preventDefault();
  peek.onkeyup = cover;

  function modal(title, body, actions) {
    cover();
    text($('#eq-dialog-title'), title);
    // Only fixed game copy is HTML. Names, history and help values use text nodes.
    $('.content').innerHTML = body;
    $('.actions').replaceChildren();
    for (const [label, action, primary] of actions) {
      const b = document.createElement('button');
      b.textContent = label;
      if (primary) b.className = 'primary';
      b.onclick = () => {
        if (!dialog.open || document.querySelectorAll('dialog[open]').length !== 1) return;
        if (action?.() !== false && dialog.open) dialog.close();
      };
      $('.actions').append(b);
    }
    dialog.showModal();
    dialog.scrollTop = 0;
  }
  dialog.onkeydown = e => e.stopPropagation();
  dialog.onclose = () => {
    if (dialog.open) return;
    $('.content').replaceChildren();
    if (!blocked()) focus();
  };
  function offer() {
    function another() {
      for (let i = 0; i < 12; i++) {
        const candidate = makeSecret();
        if (candidate !== suggestion && candidate !== line.join('')) { suggestion = candidate; break; }
      }
      if (!suggestion) suggestion = makeSecret();
      text($('#eq-example'), suggestion);
      return false;
    }
    modal('도움 식 받기', '<strong id="eq-example"></strong><p>고쳐 써도 괜찮아요. 내 식 확정을 눌러야 잠겨요.</p>', [
      ['닫기'], ['다른 식', another], ['이 식 쓰기', () => {
        if (!setup() || locked() || v.ms <= 0 || checkSecret(suggestion)) return;
        original ??= line.slice();
        replace([...suggestion]);
      }, true],
    ]);
    another();
  }
  function finishLesson() {
    if (solo || v.myEnd || v.outcome) return;
    modal('수업을 마칠까요?', `<p>${v.theirEnd ? '상대가 수업 마치기를 요청했어요.' : '상대에게 수업 마치기를 요청해요.'} 둘 다 동의하면 승패 없이 끝나요. 동의하기 전까지 대결은 계속돼요.</p>`, [
      ['계속하기'], [v.theirEnd ? '동의하기' : '요청하기', () => { if (!v.myEnd && !v.outcome) onAgree(); }, true],
    ]);
  }

  root.onclick = e => {
    const b = e.target.closest('button');
    if (!b || b.disabled || dialog.contains(b) || blocked()) return;
    if (b.id === 'eq-guide') return modal('수식 신호등 규칙', guide(solo), [['돌아가기', null, true]]);
    if (b.id === 'eq-exit') { cover(); return onExit(); }
    if (b === agree) return finishLesson();
    if (!editable() || b === peek) return;
    focus();
    const { cell, k, copy } = b.dataset;
    if (cell != null) {
      const i = Number(cell);
      if (moving) return choose(i);
      const repeat = entry.tap(i);
      drawLine();
      if (repeat) notes.open(i, line[i]);
      return;
    }
    if (k) return insert(k);
    if (copy != null) return replace([...v.history[copy].guess]);
    if (b === help && setup()) return offer();
    if (b === undo && original) { const old = original; original = null; return replace(old); }
    if (b === send) return submit();
    if (b.id === 'eq-erase') return erase();
    if (b.id === 'eq-clear') return replace(line.map((c, i) => pins.has(i) ? c : ''));
    entry.select(entry.cursor);
    if (b === swap) {
      const i = line.indexOf('=');
      if (i < 0) return message('등호를 한 번 넣어 주세요.', true);
      if (pins.has(i)) { entry.select(i); drawLine(); return message('등호의 고정을 먼저 풀어 주세요.', true); }
      moving = !moving;
    }
    if (b === lock && !setup() && line[entry.cursor]) {
      moving = false;
      if (pins.has(entry.cursor)) pins.delete(entry.cursor);
      else pins.add(entry.cursor);
    }
    drawLine();
  };
  function keydown(e) {
    if (blocked() || e.defaultPrevented || e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key;
    if (k === 'Tab') {
      const list = [...root.querySelectorAll('button:enabled,[tabindex="0"]')].filter(el => el.getClientRects().length);
      const end = e.shiftKey ? list.at(-1) : list[0];
      if (end && (e.target === (e.shiftKey ? list[0] : list.at(-1)) || !root.contains(e.target) || e.target === root)) {
        e.preventDefault(); end.focus();
      }
      return;
    }
    if (k === 'Escape') {
      e.preventDefault(); e.stopPropagation(); cover();
      if (!e.repeat && !v.outcome) { if (moving) { moving = false; drawLine(); } else onExit(); }
      return;
    }
    if ((k === 'Enter' || k === ' ') && e.target.closest?.('button')) {
      if (e.target === peek) { e.preventDefault(); reveal(); }
      return;
    }
    if (!editable()) return;
    if (k === 'Enter') { e.preventDefault(); if (!e.repeat) submit(); return; }
    if (k === 'Backspace' || k === 'Delete') { e.preventDefault(); erase(k === 'Backspace'); return; }
    if (k === 'ArrowLeft' || k === 'ArrowRight') {
      e.preventDefault(); focus(); choose((entry.cursor + (k === 'ArrowLeft' ? 8 : 1)) % 9); return;
    }
    if (k.length === 1 && k !== ' ') {
      e.preventDefault(); e.stopPropagation(); focus();
      if (!e.repeat) insert(normalize(k));
    }
  }
  function paste(e) {
    if (!editable() || !e.clipboardData) return;
    e.preventDefault();
    const str = normalize(e.clipboardData.getData('text/plain'));
    const error = validate(str);
    if (error) return message(error, true);
    replace([...str]);
  }
  window.addEventListener('keydown', keydown, true);
  window.addEventListener('paste', paste, true);
  window.addEventListener('blur', cover);
  document.addEventListener('visibilitychange', cover);

  function drawHistory() {
    if (v.history.length !== logSize) {
      if (logSize < 1) history.replaceChildren();
      if (!v.history.length) history.textContent = '첫 추측을 내면 여기에 신호가 켜져요.';
      for (let i = Math.max(0, logSize); i < v.history.length; i++) history.append(historyRow(v.history[i], i));
      logSize = v.history.length;
      history.scrollTop = history.scrollHeight;
    }
    for (const b of history.querySelectorAll('button')) b.disabled = locked();
  }
  function render() {
    const making = setup(), frozen = locked();
    if ((v.outcome || (making && frozen && $('#eq-example'))) && dialog.open) dialog.close();
    if (making && frozen) { original = null; suggestion = ''; entry.reset(); notes.reset(); }
    root.classList.toggle('guess', !making);
    root.classList.toggle('waiting', frozen);
    text($('#eq-turn'), `${v.match > 1 ? `${v.match}판 · ` : ''}${making ? '준비' : `${v.round}차례`}`);
    text(peer, solo ? '혼자 연습' : `상대 ${v.peerReady ? (making ? '준비 완료' : '제출 완료') : making ? '준비 중' : '추측 중'}`);
    peer.classList.toggle('ready', !solo && v.peerReady);
    if (!solo) {
      agree.disabled = !!(v.myEnd || v.outcome);
      agree.classList.toggle('request', v.theirEnd && !v.myEnd);
      text(agree, v.myEnd ? '동의 대기 중' : v.theirEnd ? '마치기 요청 옴' : '수업 마치기');
    }
    $('#eq-exit').disabled = !!v.outcome;
    text($('#eq-task'), frozen ? '내 식을 숨겼어요' : v.match > 1 ? '동시 정답! 새 식으로 재대결' : '비밀 식 만들기');
    text($('#eq-instructions'), frozen ? '둘 다 준비하면 바로 시작해요.' : '9칸에 친구 몰래 계산이 맞는 식을 만들어요. 등호 양쪽의 값이 같아야 해요.');
    text($('#eq-title'), making ? '내 비밀 식' : '상대 식 추측');
    help.hidden = !making || frozen;
    peek.hidden = !v.mySecret || (making && !frozen);
    drawLine();
    drawHistory();
  }
  function update(next) {
    if (closed) return;
    const prev = v;
    v = next;
    const id = `${v.match}:${v.phase}:${v.round}`;
    if (id !== turn) {
      cover();
      $('.content').replaceChildren();
      if (dialog.open) dialog.close();
      if (setup() || prev?.match !== v.match) { pins.clear(); logSize = -1; }
      if (prev?.match !== v.match || prev?.phase !== v.phase) notes.reset();
      else notes.close();
      turn = id; sent = false; moving = false; original = null; suggestion = '';
      entry.reset(line.map((c, i) => pins.has(i) ? c : ''));
    }
    const stamp = [turn, v.locked, v.peerReady, v.myEnd, v.theirEnd, !!v.outcome, !!v.mySecret, v.history.length].join('/');
    if (viewStamp !== stamp) { viewStamp = stamp; render(); }
    const sec = Math.max(0, Math.ceil(v.ms / 1000));
    text(clock, `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`);
    root.classList.toggle('urgent', !locked() && sec <= 60);
    stage.update(v);
  }
  function close() {
    if (closed) return;
    closed = true; cover(); notes.close();
    if (dialog.open) dialog.close();
    window.removeEventListener('keydown', keydown, true);
    window.removeEventListener('paste', paste, true);
    window.removeEventListener('blur', cover);
    document.removeEventListener('visibilitychange', cover);
    stage.close(); root.remove();
  }
  return { update, close };
}
