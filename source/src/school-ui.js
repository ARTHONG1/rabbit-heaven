import { CAM, P, clearInput } from './player.js';
import { schools, byId, searchSchools } from './schools.js';
import { school, setSchool, loadRanking } from './ranking.js';
import { schoolCSS } from './school-style.js';

const storageKey = 'ace-school-id';
const icon = paths => `<svg aria-hidden="true" viewBox="0 0 64 64" fill="none" stroke="#38254c" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${paths}</svg>`;
const campus = icon(`<path d="M32 21V4l17 4-17 5" fill="#ff9b91"/><path d="M5 30h54v27H5z" fill="#ffe7a8"/><path d="M16 57V26l16-10 16 10v31" fill="#fff9e9"/><path d="M12 28l20-14 20 14" stroke="#ff8d80" stroke-width="6"/><path d="M26 57V44h12v13M10 38h1m42 0h1M3 57h58" stroke-width="4" fill="#7ee7d0"/><circle cx="32" cy="31" r="7" fill="#bbf8ff"/><path d="M32 27v4l3 1" stroke-width="2"/>`);
const trophy = icon(`<path d="M20 12H4q0 21 20 21m20-21h16q0 21-20 21" stroke="#ffcc59" stroke-width="6"/><path fill="#ffae41" d="M28 36h8v13h-8zM18 49h28l4 9H14z"/><path fill="#ffda66" d="M12 6h40q0 35-20 35T12 6Z"/><path d="m32 12 3 7 8 1-6 6 2 7-7-4-7 4 2-7-6-6 8-1Z" fill="#fffce2" stroke="#ec962d" stroke-width="2"/>`);
const number = n => n.toLocaleString('ko-KR');
function text(tag, value) {
  const el = document.createElement(tag); el.textContent = value; return el;
}
function identity({name, region}) {
  const label = document.createElement('span');
  label.append(text('strong', name), text('small', region));
  return label;
}

function initBadge() {
  // 닉네임은 접속 번호가 도착하면 다시 쓰므로 학교 배지는 별도로 갱신한다.
  const name = document.getElementById('me-n');
  const profile = name.parentElement;
  const edit = document.createElement('button'); edit.id = 'school-btn';
  profile.replaceWith(edit); edit.append(...profile.childNodes);
  edit.insertAdjacentHTML('afterend', `<button id="ranking-btn" aria-haspopup="dialog" aria-label="학교 순위판" title="학교 순위판">${trophy}순위판</button>`);
  edit.setAttribute('aria-haspopup', 'dialog');
  function refresh() {
    const current = byId.get(school.id);
    name.dataset.school = current ? current.short : '학교 선택';
    edit.title = current ? `${current.name} · ${school.public ? '공개' : '나만 보기'} · 학교 설정` : '학교 선택';
    edit.setAttribute('aria-label', edit.title);
  }
  refresh();
  return {edit, refresh, rank: document.getElementById('ranking-btn')};
}

function initEntry(panel, close, refresh) {
  panel.innerHTML = `
    <p>학교를 선택하면 내 토끼 이름 옆에 학교가 표시돼요.</p>
    <div class="finder">
      <label for="school-search">우리 학교 찾기 <small>전국 초등학교 ${number(schools.length)}곳</small></label>
      <input id="school-search" type="search" maxlength="60" autocomplete="off" spellcheck="false" placeholder="학교명 또는 초성 · 예: 청주 서경초, ㅅㄱㅊ" aria-controls="school-results">
      <div class="matches" role="status"></div>
      <div id="school-results"></div>
    </div>
    <button class="picked" hidden></button>
    <div class="privacy">
      <label><input type="checkbox" id="school-public" aria-describedby="school-notice">학교 공개 및 순위 참여</label>
      <small id="school-notice">기본은 나만 보기예요. 켜면 공개 중계 서버를 통해 다른 사람도 내 토끼 번호와 학교를 볼 수 있고, 승리가 학교 순위에 더해져요.</small>
    </div>
    <label><input type="checkbox" id="school-remember">이 기기에 학교 기억하기</label>
    <footer><button class="guest">학교 없이 입장</button><button class="join" disabled>입장하기</button></footer>`;
  const find = selector => panel.querySelector(selector);
  const search = find('#school-search'), results = find('#school-results'), picked = find('.picked');
  const share = find('#school-public'), remember = find('#school-remember'), join = find('.join');
  let choice, saved;
  try { saved = byId.get(Number(localStorage.getItem(storageKey))); } catch {}

  function choose(item) {
    choice = item;
    find('.finder').hidden = !!item;
    picked.hidden = !item;
    join.disabled = share.disabled = remember.disabled = !item;
    share.checked = false;
    search.value = ''; results.replaceChildren(); find('.matches').textContent = '';
    if (item) picked.replaceChildren(identity(item), text('b', '다시 찾기'));
  }
  picked.onclick = () => { choose(null); search.focus(); };
  search.oninput = () => {
    const query = search.value.trim();
    const list = searchSchools(query, 31);
    find('.matches').textContent = !query ? '' : !list.length ? '검색 결과가 없어요. 학교 이름을 다시 확인해 보세요.' :
      list.length > 30 ? '30곳만 표시해요. 지역을 함께 입력해 보세요.' : `${list.length}곳 · 지역을 확인하고 선택하세요.`;
    results.replaceChildren(...list.slice(0, 30).map((item, i) => {
      const btn = document.createElement('button'); btn.tabIndex = i ? -1 : 0;
      btn.append(identity(item), text('b', '선택'));
      btn.onclick = () => { choose(item); picked.focus(); };
      return btn;
    }));
    results.scrollTop = 0;
  };
  find('.finder').onkeydown = e => {
    if (e.isComposing || e.keyCode === 229) return;
    const input = e.target === search;
    if (input && e.key === 'Enter') { e.preventDefault(); results.firstElementChild?.click(); return; }
    if (e.key === 'ArrowDown') (input ? results.firstElementChild : e.target.nextElementSibling)?.focus();
    else if (!input && e.key === 'ArrowUp') (e.target.previousElementSibling || search).focus();
    else return;
    e.preventDefault();
  };
  function apply(item) {
    setSchool(item?.id || 0, !!item && share.checked);
    // 공용 기기에서 공개 동의를 다음 접속까지 이어 가지 않는다.
    saved = remember.checked && item ? item : null;
    try {
      if (saved) localStorage.setItem(storageKey, String(saved.id));
      else localStorage.removeItem(storageKey);
    } catch { saved = null; }
    refresh(); close();
  }
  join.onclick = () => apply(choice);
  find('.guest').onclick = () => apply(null);
  function reset() {
    choose(byId.get(school.id) || saved);
    share.checked = !!school.public;
    remember.checked = !!saved;
    join.textContent = school.id ? '변경 저장' : '입장하기';
    find('.guest').textContent = school.id ? '학교 선택 해제' : '학교 없이 입장';
  }
  return {reset, selected: () => choice};
}

function renderRanking(panel, {at, rows, stale}, mine) {
  const date = new Date(at).toLocaleString('ko-KR', {month:'long',day:'numeric',hour:'2-digit',minute:'2-digit'});
  const status = text('p', `${stale ? '이전 기록 · ' : ''}${date} 기준`);
  if (stale) status.className = 'stale';
  panel.replaceChildren(status);
  const totals = new Map();
  for (const {rank} of rows) totals.set(rank, (totals.get(rank) || 0) + 1);
  function line(item, row) {
    const el = document.createElement('div'); el.className = 'score';
    if (item === mine) el.classList.add('mine');
    const rank = row?.rank;
    const label = rank ? `${totals.get(rank) > 1 ? '공동 ' : ''}${number(rank)}위` : '순위 밖';
    el.dataset.rank = rank || 0;
    el.append(text('b', label), identity(item), text('strong', `${number(row?.wins || 0)}승`));
    return el;
  }
  if (mine) {
    const label = mine.id !== school.id ? '선택한 학교 · 미리 보기' : school.public ? '우리 학교' : '우리 학교 · 나만 보기';
    panel.append(text('h3', label), line(mine, rows.find(row => row.id === mine.id)));
  } else panel.append(text('p', '학교를 선택하면 공개하지 않아도 우리 학교 순위를 볼 수 있어요.'));
  panel.append(text('h3', '전국 TOP 100 · 누적 승리 수'));
  if (!rows.length) return panel.append(text('p', '아직 승리 기록이 없어요. 서로 다른 학교에서 순위에 참여해 대결하면 이긴 학교에 1승이 쌓여요.'));
  const list = document.createElement('div'); list.className = 'leaders'; list.tabIndex = 0;
  for (const row of rows.slice(0, 100)) {
    const item = byId.get(row.id);
    if (item) list.append(line(item, row));
  }
  panel.append(list);
}

export function initSchoolUI() {
  document.head.append(text('style', schoolCSS));
  const {edit, refresh, rank} = initBadge();
  const dialog = document.createElement('dialog'); dialog.id = 'school-dialog';
  dialog.setAttribute('aria-labelledby', 'school-title');
  dialog.innerHTML = `<header><h2 id="school-title" tabindex="-1" autofocus></h2>
    <button class="preview">${trophy}순위판</button><button class="dismiss" aria-label="닫기">×</button></header>
    <section></section><section aria-live="polite"></section>`;
  document.body.append(dialog);
  const [entry, board] = dialog.querySelectorAll('section');
  const title = dialog.querySelector('h2');
  const preview = dialog.querySelector('.preview'), dismiss = dialog.querySelector('.dismiss');
  const {reset, selected} = initEntry(entry, close, refresh);
  let request = 0, previewing = false;
  function close() {
    request++; dialog.close(); clearInput(); P.lock2 = !!P.out;
  }
  function open(ranking) {
    if (P.lock || P.lock2 || P.out || P.choosing || P.help || P.travel || CAM.free || document.querySelector('dialog[open]')) return;
    if (!ranking) reset();
    clearInput(); P.lock2 = true;
    display(ranking);
    dialog.showModal();
  }
  function display(ranking, fromEntry = false) {
    previewing = fromEntry;
    entry.hidden = preview.hidden = ranking;
    board.hidden = !ranking;
    title.innerHTML = ranking ? trophy + '학교 순위판' : campus + '우리 학교';
    dismiss.classList.toggle('back', fromEntry);
    dismiss.textContent = fromEntry ? '← 돌아가기' : '×';
    dismiss.setAttribute('aria-label', fromEntry ? '학교 선택으로 돌아가기' : '닫기');
    dialog.scrollTop = 0;
    if (ranking) showRanking(fromEntry ? selected() : byId.get(school.id));
  }
  async function showRanking(mine) {
    const ticket = ++request;
    board.replaceChildren(text('p', '학교 순위를 불러오는 중…'));
    try {
      const data = await loadRanking();
      if (ticket === request) renderRanking(board, data, mine);
    } catch {
      if (ticket === request) board.replaceChildren(text('p', '순위를 불러오지 못했어요. 잠시 후 다시 열어 주세요.'));
    }
  }
  dialog.onkeydown = dialog.onkeyup = e => e.stopPropagation();
  // 순위 미리 보기에서는 저장이나 입장 없이 작성 중이던 화면으로 돌아간다.
  preview.onclick = () => { display(true, true); title.focus(); };
  dismiss.onclick = () => {
    if (!previewing) return close();
    request++;
    display(false); preview.focus();
  };
  dialog.oncancel = e => { e.preventDefault(); dismiss.click(); };
  edit.onclick = () => open(false);
  rank.onclick = () => open(true);
  if (!new URLSearchParams(location.search).has('solo')) open(false);
}
