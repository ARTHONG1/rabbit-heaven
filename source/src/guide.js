import { CAM, P, clearInput } from './player.js';
import { games, bookIcon, matching, outcome } from './guide-pages.js';
import { guideCSS } from './guide-style.js';

const discovery = 'ace-found-tablet';
let unlocked = false;
export function discoverTablet() {
  unlocked = true;
  try { localStorage.setItem(discovery,'1'); } catch {}
}
const stars = g => `<span class="level" aria-label="난이도 5점 중 ${g.level}점">${'★'.repeat(g.level)}${'☆'.repeat(5-g.level)}</span>`;
const btn = (action, label, extra='') => `<button type="button" data-go="${action}" ${extra}>${label}</button>`;
const tabs = { rules:'게임 방법', demo:'플레이 예시', tips:'꿀팁', video:'영상' };

export function initGuide(openGames, context) {
  const style = document.createElement('style'); style.textContent = guideCSS; document.head.append(style);
  const dialog = document.createElement('dialog'); dialog.id = 'guide';
  dialog.setAttribute('aria-labelledby','guide-heading'); document.body.append(dialog);
  let origin, key, tab, step, timer, previous;
  const stop = () => { clearInterval(timer); timer = 0; };
  const focus = selector => dialog.querySelector(selector)?.focus({preventScroll:true});
  function close() {
    stop(); dialog.close(); P.help = false;
    const answer = origin === 'gugu' && document.getElementById('gg-in');
    if (answer?.offsetWidth) answer.focus({preventScroll:true});
    else if (previous?.isConnected && previous.offsetWidth) previous.focus({preventScroll:true});
    else if (origin) document.querySelector('#ok-h')?.focus({preventScroll:true});
  }
  function open() {
    if (dialog.open) return close();
    if (P.help || CAM.free || P.out || P.travel || P.choosing) return;
    origin = context();
    if (origin === 'busy') return;
    key = origin || ''; previous = document.activeElement;
    try { unlocked ||= localStorage.getItem(discovery) === '1'; } catch {}
    clearInput(); P.help = true; tab = 'rules'; step = 0;
    render(); dialog.showModal(); focus('#guide-heading');
  }
  function library() {
    return `<details><summary class="intro">함께 하기 · 초대와 자동 매칭, 모집 방법</summary>
      <article>${matching.map(text=>`<p>${text}</p>`).join('')}</article></details><div class="shelf">`+
      Object.entries(games).map(([id,g])=>{
        if (id==='magic' && !unlocked) return '<div class="secret">🔒 히든 게임 · 비밀 석판을 발견하면 열려요!</div>';
        return btn(id,`${g.art}<span><strong>${g.name}</strong> ${g.video?'<i>▶ 영상</i>':''}
          <small>${g.players} &nbsp; ${stars(g)}</small><span class="summary">${g.goal}</span></span>`, `class="entry" aria-label="${g.name} 설명"`);
      }).join('')+'</div>';
  }
  function lesson(g) {
    if (tab==='tips') return `<article><h3>이렇게 해 보세요!</h3><p>${g.tip}</p><h3>게임이 끝나면?</h3><p>${outcome(g)}</p></article>`;
    if (tab==='video') {
      const video = g.video;
      return `<article><h3>${video.title}</h3><small>${video.meta}</small><p>${video.description}</p>
        ${origin?'<b>영상을 보려면 대결이 끝난 뒤 도감을 열어 주세요.</b>':`<a href="${video.url}" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">▶ 유튜브에서 보기 ↗ <small>새 탭</small></a>`}
        <p>${btn('demo','우리 게임 예시 보기')}</p></article>`;
    }
    // 규칙은 [제목, 설명, 선택 그림], 예시는 [제목, 그림, 설명].
    const [title,body,extra] = g[tab][step];
    const [picture,caption] = tab==='demo' ? [body,extra] : [extra,body];
    return `<article aria-live="polite"><small>${step+1} / ${g[tab].length}</small><h3>${title}</h3>
      ${picture?`<div class="picture">${picture}</div>`:''}<p>${caption}</p></article>`;
  }
  function controls(g) {
    if (tab!=='rules' && tab!=='demo') return '';
    const last = step===g[tab].length-1;
    return `<div class="pager">${btn('prev','‹ 이전',step===0?'disabled':'')}
      ${tab==='demo'?btn('auto',timer?'Ⅱ 일시 정지':last?'↻ 다시 보기':'▶ 자동 재생'):''}
      ${last ? (tab==='rules'?btn('demo','예시 보기 ›'):btn('tips','꿀팁 ›')):btn('next','다음 ›')}</div>`;
  }
  function render(target) {
    const g = games[key];
    const warning = key === 'memory' ? '시간제한이 없어요!' : ['point','magic','gugu','carrot'].includes(key) ? '남은 시간은 계속 줄어요!' : '게임은 계속 진행돼요!';
    const heading = `<header>${g && !origin?btn('list','‹ 목록'):bookIcon}<h2 id="guide-heading" tabindex="-1">${g?.name||'게임 도감'}</h2>${btn('close','×','aria-label="도감 닫기"')}</header>`;
    dialog.innerHTML = heading + (!g ? library() : `
      <div class="intro">${origin?`<b>${warning}</b> · `:''}${g.players} &nbsp; ${stars(g)}</div>
      <p class="goal">${g.goal}</p>
      <nav aria-label="설명 종류">${Object.entries(tabs).filter(([id])=>id!=='video'||g.video).map(([id,label])=>btn(id,label,`aria-pressed="${tab===id}"`)).join('')}</nav>
      ${lesson(g)}${controls(g)}
      <footer>${origin?btn('close','게임으로 돌아가기','class="gold"'):key==='magic'?'<span>비밀 석판에서 Q를 눌러 도전해요.</span>':btn('play','게임 선택창 열기','class="gold"')}</footer>`);
    if (target) focus(`[data-go="${target}"]:not(:disabled)`);
    if (!dialog.contains(document.activeElement)) focus('#guide-heading');
  }
  function run() {
    const length = games[key].demo.length;
    if (timer) { stop(); return render('auto'); }
    if (step===length-1) step=0;
    timer = setInterval(()=>{
      step++;
      if (step===length-1) stop();
      render('auto');
    },3500);
    render('auto');
  }
  dialog.onclick = event => {
    const action = event.target.closest('button')?.dataset.go;
    if (!action) return;
    if (action==='auto') return run();
    stop();
    if (action==='close') return close();
    if (action==='play') { close(); return openGames(); }
    if (action==='list') { const old=key; key=''; return render(old); }
    if (action==='prev'||action==='next') {
      step += action==='prev'?-1:1;
      return render(step===0?'next':step===games[key][tab].length-1?'prev':action);
    }
    step=0;
    if (Object.hasOwn(games,action)) { key=action; tab='rules'; }
    else tab=action;
    render(tab); dialog.scrollTop=0;
  };
  dialog.oncancel = e=>{e.preventDefault(); close();};
  document.addEventListener('click', e=>{ if (e.target.closest('[data-guide]')) open(); });
  // 기존 게임의 Esc, 숫자 입력, 탭 순환보다 먼저 처리하고, 도감 안에서는 브라우저 기본 조작을 유지한다.
  addEventListener('keydown',e=>{
    if (document.getElementById('school-dialog')?.open) return;
    const shortcut = e.code==='KeyR' && !e.metaKey && !e.ctrlKey && !e.altKey && !e.isComposing;
    if (shortcut || (dialog.open && e.key==='Escape')) {
      e.preventDefault(); e.stopImmediatePropagation();
      if (!e.repeat) open();
    } else if (dialog.open) e.stopImmediatePropagation();
  },true);
  // 상대가 대결을 끝내거나 제한 시간이 지나면 도감이 결과를 가리지 않도록 한다.
  return () => {
    if (dialog.open && (P.out || P.travel || context() !== origin)) close();
  };
}
