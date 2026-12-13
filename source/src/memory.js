import { P, clearInput } from './player.js';
import { animals, MemoryGame } from './memory-game.js';
import { faces, paw } from './memory-art.js';
import { memoryCSS } from './memory-style.js';

const bestKey = 'ace-memory-best';
function readBest() {
  try {
    const n = Number(localStorage.getItem(bestKey));
    if (Number.isSafeInteger(n) && n >= animals.length) return n;
  } catch {}
  return 0;
}

export function initMemory() {
  const style = document.createElement('style'); style.textContent = memoryCSS; document.head.append(style);
  const dialog = document.createElement('dialog'); dialog.id = 'memory';
  dialog.setAttribute('aria-labelledby','memory-title');
  dialog.innerHTML = `
    <header><h2 id="memory-title">동물 메모리</h2><button data-guide>규칙</button><button class="exit" aria-label="동물 메모리 닫기">×</button></header>
    <div class="stats"><span>찾은 짝 <b></b></span><span>시도 <b></b></span><span>최고 <b></b></span></div>
    <section aria-label="동물 카드 16장"></section>
    <footer><p role="status"></p><button class="again" hidden>다시 하기</button></footer>`;
  document.body.append(dialog);
  const find = selector => dialog.querySelector(selector);
  const board = find('section'), message = find('p'), again = find('.again');
  const [pairs, turns, record] = dialog.querySelectorAll('.stats b');
  let game, timer, best = readBest();
  function paint(text) {
    pairs.textContent = `${game.matched.size} / ${animals.length}`;
    turns.textContent = `${game.turns}회`;
    record.textContent = best ? `${best}회` : '—';
    message.textContent = text;
    game.deck.forEach((animal,i) => {
      const card = board.children[i], found = game.matched.has(animal), visible = found || game.open.includes(i);
      card.classList.toggle('up',visible);
      card.classList.toggle('found',found);
      card.setAttribute('aria-label',`${i+1}번 ${visible ? animal : '뒷면'}${found ? ' · 짝 완성' : ''}`);
      card.setAttribute('aria-disabled',String(visible || game.open.length === 2));
    });
  }
  function start() {
    game = new MemoryGame();
    again.hidden = true;
    board.innerHTML = game.deck.map((animal,i)=>`<button data-index="${i}"><span class="back">${paw}<b>${i+1}</b></span><span class="face">${faces[animal]}</span></button>`).join('');
    paint('카드 두 장을 뒤집어 같은 동물을 찾아요!');
    board.firstChild.focus();
  }
  board.onclick = e => {
    const card = e.target.closest('button');
    if (!card || !dialog.open) return;
    const i = Number(card.dataset.index), animal = game.deck[i];
    switch (game.flip(i)) {
      case 'first': return paint(`${animal} 카드! 같은 동물은 어디 있을까요?`);
      case 'miss':
        paint('다른 동물이에요. 위치를 기억해요!');
        timer = setTimeout(()=>{ game.hideMiss(); paint('다시 두 장을 골라 보세요.'); }, 1100);
        break;
      case 'match': return paint(`${animal} 한 쌍을 찾았어요!`);
      case 'complete': {
        const improved = !best || game.turns < best;
        if (improved) {
          best = game.turns;
          try { localStorage.setItem(bestKey,String(best)); } catch {}
        }
        paint(`모두 찾았어요! ${improved?'새 최고 기록! ':''}${game.turns}회`);
        again.hidden = false; again.focus();
        break;
      }
    }
  };
  board.onkeydown = e => {
    const i = Number(e.target.dataset.index);
    const delta = {ArrowUp:-4,ArrowDown:4,ArrowLeft:-1,ArrowRight:1}[e.key];
    if (!delta) return;
    e.preventDefault();
    if ((delta === 1 && i%4 === 3) || (delta === -1 && i%4 === 0)) return;
    board.children[i+delta]?.focus();
  };
  function close() {
    clearTimeout(timer); dialog.close(); P.lock2 = !!P.out;
    board.replaceChildren(); game = null;
  }
  dialog.oncancel = e => { e.preventDefault(); close(); };
  find('.exit').onclick = close;
  again.onclick = start;
  return {
    active: () => dialog.open,
    launch() {
      clearInput(); P.lock2 = true; dialog.showModal(); start();
    }
  };
}
