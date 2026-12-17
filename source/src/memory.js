import { P, clearInput } from './player.js';
import { animals, MemoryGame, MEMORY_MS, memoryTime } from './memory-game.js';
import { faces, paw } from './memory-art.js';
import { memoryCSS } from './memory-style.js';
import { cue, stopSounds } from './game-sound.js';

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
    <div class="stats"><span>찾은 짝 <b></b></span><span>시도 <b></b></span><span>최고 <b></b></span><span class="clock" role="timer"></span></div>
    <section aria-label="동물 카드 16장"></section>
    <footer><p role="status"></p><button class="again" hidden>다시 하기</button></footer>`;
  document.body.append(dialog);
  const find = selector => dialog.querySelector(selector);
  const board = find('section'), message = find('p'), again = find('.again');
  const [pairs, turns, record] = dialog.querySelectorAll('.stats b');
  const clock = find('.clock');
  let game, deadline, timer, alarm, best = readBest();
  function stop() {
    clearTimeout(timer); clearTimeout(alarm);
    deadline = 0;
  }
  function end(text) {
    stop(); paint(text);
    again.hidden = false; again.focus();
  }
  function expired(now = Date.now()) {
    if (!deadline) return true;
    if (now < deadline) return false;
    clock.textContent = '0:00';
    cue('lose');
    end('시간 종료! 이번 판은 미완료예요.');
    return true;
  }
  function lastHint() {
    return game.open.length ? '한 장 더 골라 짝을 맞혀요!' : `남은 ${animals.length - game.matched.size}쌍을 찾아요!`;
  }
  function countdown() {
    const now = Date.now();
    if (expired(now)) return;
    const left = deadline - now;
    if (left <= 10000 && game.open.length < 2) message.textContent = lastHint();
    clock.classList.toggle('urgent',left <= 10000);
    clock.textContent = `${left <= 10000 ? '곧 종료!' : '남은 시간'} ${memoryTime(left)}`;
    alarm = setTimeout(countdown,left % 1000 || 1000);
  }
  function paint(text) {
    pairs.textContent = `${game.matched.size} / ${animals.length}`;
    turns.textContent = `${game.turns}회`;
    record.textContent = best ? `${best}회` : '—';
    message.textContent = deadline && deadline - Date.now() <= 10000 && game.open.length < 2
      ? lastHint() : text;
    game.deck.forEach((animal,i) => {
      const card = board.children[i], found = game.matched.has(animal), visible = found || game.open.includes(i);
      card.classList.toggle('up',visible);
      card.classList.toggle('found',found);
      card.setAttribute('aria-label',`${i+1}번 ${visible ? animal : '뒷면'}${found ? ' · 짝 완성' : ''}`);
      card.setAttribute('aria-disabled',String(!deadline || visible || game.open.length === 2));
    });
  }
  function start() {
    stop();
    game = new MemoryGame();
    again.hidden = true;
    board.innerHTML = game.deck.map((animal,i)=>`<button data-index="${i}"><span class="back">${paw}<b>${i+1}</b></span><span class="face">${faces[animal]}</span></button>`).join('');
    deadline = Date.now() + MEMORY_MS;
    countdown();
    paint('5분 안에 같은 동물 8쌍을 찾아요!');
    board.firstChild.focus();
    cue('start');
  }
  board.onclick = e => {
    const card = e.target.closest('button');
    if (!card || !dialog.open || expired()) return;
    const i = Number(card.dataset.index), animal = game.deck[i];
    switch (game.flip(i)) {
      case 'first':
        cue('select');
        return paint(`${animal} 카드! 같은 동물은 어디 있을까요?`);
      case 'miss':
        cue('miss');
        paint('다른 동물이에요. 위치를 기억해요!');
        timer = setTimeout(()=>{
          if (expired()) return;
          game.hideMiss(); paint('다시 두 장을 골라 보세요.');
        }, 1100);
        break;
      case 'match':
        cue('hit');
        return paint(`${animal} 한 쌍을 찾았어요!`);
      case 'complete': {
        cue('win');
        const improved = !best || game.turns < best;
        if (improved) {
          best = game.turns;
          try { localStorage.setItem(bestKey,String(best)); } catch {}
        }
        clock.classList.toggle('urgent',false);
        clock.textContent = '완료';
        end(`모두 찾았어요! ${improved?'새 최고 기록! ':''}${game.turns}회`);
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
    stopSounds();
    stop(); dialog.close(); P.lock2 = !!P.out;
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
