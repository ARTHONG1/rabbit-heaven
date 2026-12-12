// 유배지 히든 게임: 마방진 — 운동장 구석의 빛나는 석판을 찾아 5분 안에 3×3 마방진을 풀면 바로 천국도로!
// 1~9를 한 번씩 써서 가로·세로·대각선의 합이 모두 15가 되게 한다 (초등학생 수준: 4칸은 미리 채워 줌)
import { P } from './player.js';
import { CUR } from './realm.js';
import { TABLET } from './prison-world.js';

const TIME = 300, GIVEN = 4;
const LO = [2, 7, 6, 9, 5, 1, 4, 3, 8]; // 낙서(洛書) 마방진
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
let M = null, el = {}, iv = 0, near = false;

const CSS = `#ms{position:fixed;inset:0;display:none;place-items:center;background:#0007;z-index:8}
#ms .card{background:#191826f4;border-radius:16px;padding:18px 22px;box-shadow:0 10px 40px #0008;text-align:center;width:min(380px,94vw)}
#ms h3{margin:0 0 6px;font-size:18px}
#ms p{margin:6px 0 10px;opacity:.88;line-height:1.6;font-size:14px}
#ms .bar{height:6px;border-radius:9px;background:#ffffff1a;overflow:hidden;margin:6px 0 12px}
#ms .bar i{display:block;height:100%;background:linear-gradient(90deg,#b58cff,#ffd98a);transition:width .2s linear}
#ms .g{display:grid;grid-template-columns:repeat(3,58px) 40px;grid-auto-rows:58px;gap:6px;justify-content:center;align-items:center;margin:0 auto}
#ms .c{width:58px;height:58px;border-radius:10px;display:grid;place-items:center;font:700 28px system-ui;background:#ffffff14}
#ms .c.fix{background:#b58cff33;color:#e8dcff}
#ms input.c{border:2px solid #ffffff33;color:inherit;text-align:center;outline:none;padding:0}
#ms input.c:focus{border-color:#ffd98a}
#ms .s{font-size:14px;opacity:.75}
#ms .s.ok{color:#8fe38f;opacity:1;font-weight:700}
#ms .s.bad{color:#ff8a7a;opacity:1}
#ms .fb{min-height:22px;margin:10px 0 6px;font-size:14px}
#ms button{border:0;border-radius:10px;padding:8px 16px;font:inherit;cursor:pointer;background:#ffffff22;color:inherit}
#ms button.y{background:#ffd98a;color:#2a1d05;font-weight:600}
#ms-near{position:fixed;left:50%;bottom:120px;transform:translateX(-50%);display:none;background:#2a1f44ee;border:1px solid #b58cff88;padding:8px 16px;border-radius:999px;font-size:14px;cursor:pointer;color:inherit;font-family:inherit;z-index:6;box-shadow:0 0 18px #b58cff66}`;

function ui() {
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  el.near = document.createElement('button'); el.near.id = 'ms-near';
  el.near.innerHTML = '🔮 수상한 석판이 빛나요… <b style="color:#ffd98a">Q</b> 살펴보기';
  el.near.onclick = (e) => { e.currentTarget.blur(); open(); };
  document.body.appendChild(el.near);
  el.wrap = document.createElement('div'); el.wrap.id = 'ms'; el.wrap.innerHTML = '<div class="card"></div>';
  document.body.appendChild(el.wrap); el.card = el.wrap.firstChild;
}
function show(on) { el.wrap.style.display = on ? 'grid' : 'none'; P.lock2 = !!on || !!P.out; }

// 낙서 마방진을 돌리고 뒤집은 8가지 중 하나에서 4칸만 보여 준다 (가운데 5는 항상 비워 생각하게)
function puzzle() {
  let a = LO.slice();
  const rot = (b) => [b[6], b[3], b[0], b[7], b[4], b[1], b[8], b[5], b[2]];
  for (let k = (Math.random() * 4) | 0; k > 0; k--) a = rot(a);
  if (Math.random() < 0.5) a = [a[2], a[1], a[0], a[5], a[4], a[3], a[8], a[7], a[6]];
  const idx = [0, 1, 2, 3, 5, 6, 7, 8].sort(() => Math.random() - 0.5).slice(0, GIVEN);
  return { a, q: a.map((v, i) => (idx.includes(i) ? v : 0)) };
}

function intro() {
  show(true); clearInterval(iv); M = null;
  el.card.innerHTML = `<h3>🔮 히든 게임: 마방진</h3>
    <p>유배지 구석에서 비밀 석판을 찾았어요!<br>빈칸에 <b>1부터 9까지</b> 숫자를 한 번씩 넣어서<br><b>가로·세로·대각선의 합이 모두 15</b>가 되게 하세요.<br>⏱ 제한 시간 <b>5분</b> · 풀면 <b>☁️ 천국도로 바로 올라가요!</b><br><small>못 풀어도 벌은 없어요. 다시 도전할 수 있어요.</small></p>
    <button class="y" id="ms-go">도전!</button> <button id="ms-x">닫기</button>`;
  el.card.querySelector('#ms-go').onclick = start; el.card.querySelector('#ms-x').onclick = close;
  el.card.querySelector('#ms-go').focus();
}

function start() {
  const { a, q } = puzzle();
  M = { q, a, t0: performance.now(), done: false };
  let g = '';
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) { const i = r * 3 + c; g += q[i] ? `<div class="c fix">${q[i]}</div>` : `<input class="c" data-i="${i}" inputmode="numeric" maxlength="1" autocomplete="off">`; }
    g += `<div class="s" id="ms-r${r}">=</div>`;
  }
  for (let c = 0; c < 3; c++) g += `<div class="s" id="ms-c${c}">=</div>`;
  g += `<div class="s" id="ms-d">↘ ↙</div>`;
  el.card.innerHTML = `<h3>🔮 마방진 — 모든 줄의 합을 15로!</h3>
    <div style="display:flex;justify-content:space-between;font-size:14px"><span>1~9를 한 번씩</span><span id="ms-t">5:00</span></div>
    <div class="bar"><i id="ms-bar" style="width:100%"></i></div>
    <div class="g">${g}</div>
    <div class="fb" id="ms-fb">💡 가운데 칸부터 생각해 보세요!</div>
    <button id="ms-x">그만하기</button>`;
  el.card.querySelector('#ms-x').onclick = () => finish(false, '그만했어요.');
  for (const inp of el.card.querySelectorAll('input.c')) {
    inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') finish(false, '그만했어요.'); });
    inp.addEventListener('input', () => { inp.value = inp.value.replace(/[^1-9]/g, '').slice(-1); check(); if (inp.value) { const nx = [...el.card.querySelectorAll('input.c')].find((x) => !x.value); if (nx) nx.focus(); } });
  }
  el.card.querySelector('input.c').focus();
  iv = setInterval(tick, 200); check();
}

function cur() { const v = M.q.slice(); for (const inp of el.card.querySelectorAll('input.c')) v[+inp.dataset.i] = Number(inp.value) || 0; return v; }
function check() {
  if (!M || M.done) return;
  const v = cur(), sum = (l) => l.reduce((s, i) => s + v[i], 0), full = (l) => l.every((i) => v[i]);
  const mark = (id, l, txt) => { const e = el.card.querySelector(id); const s = sum(l); e.textContent = txt + s; e.className = 's' + (full(l) ? (s === 15 ? ' ok' : ' bad') : ''); };
  for (let r = 0; r < 3; r++) mark('#ms-r' + r, LINES[r], '=');
  for (let c = 0; c < 3; c++) mark('#ms-c' + c, LINES[3 + c], '=');
  const d1 = sum(LINES[6]), d2 = sum(LINES[7]), e = el.card.querySelector('#ms-d');
  e.textContent = `↘${d1} ↙${d2}`; e.className = 's' + (full(LINES[6]) && full(LINES[7]) ? (d1 === 15 && d2 === 15 ? ' ok' : ' bad') : '');
  const fb = el.card.querySelector('#ms-fb');
  if (v.some((x) => !x)) { fb.innerHTML = '💡 가운데 칸부터 생각해 보세요!'; return; }
  if (new Set(v).size !== 9) { fb.innerHTML = '<span style="color:#ff8a7a">같은 숫자가 두 번 쓰였어요! 1~9를 한 번씩만.</span>'; return; }
  if (LINES.every((l) => sum(l) === 15)) { finish(true); return; }
  fb.innerHTML = '<span style="color:#ff8a7a">합이 15가 아닌 줄이 있어요. 빨간 숫자를 보세요!</span>';
}
function tick() {
  if (!M) return;
  const s = Math.max(0, TIME - (performance.now() - M.t0) / 1000);
  el.card.querySelector('#ms-t').textContent = `${(s / 60) | 0}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  el.card.querySelector('#ms-bar').style.width = (s / TIME) * 100 + '%';
  if (s <= 0) finish(false, '⏰ 시간이 다 됐어요!');
}
function finish(win, why) {
  if (!M || M.done) return; M.done = true; clearInterval(iv);
  const sec = Math.round((performance.now() - M.t0) / 1000);
  if (win) {
    el.card.innerHTML = `<h3>🎉 마방진 완성! (${(sec / 60) | 0}분 ${sec % 60}초)</h3><p>석판이 빛나며 하늘 길이 열려요…<br><b>☁️ 천국도로 바로 올라가요!</b></p>`;
    setTimeout(() => { close(); window.__warp && window.__warp('heaven'); }, 2200);
  } else {
    el.card.innerHTML = `<h3>${why}</h3><p>마방진을 풀지 못했어요. 유배지에 그대로 남아요.<br>석판은 그대로 있으니 다시 도전할 수 있어요.</p>
      <button class="y" id="ms-go">다시 도전</button> <button id="ms-x">닫기</button>`;
    el.card.querySelector('#ms-go').onclick = start; el.card.querySelector('#ms-x').onclick = close;
  }
}
function close() { clearInterval(iv); M = null; show(false); }
function open() {
  if (P.out || P.lock || (P.lock2 && el.wrap.style.display !== 'grid') || CUR.W.NAME !== 'exile') return;
  intro();
}

export function initMagic() {
  ui();
  addEventListener('keydown', (e) => {
    if (e.code === 'KeyQ' && !e.repeat && near && el.wrap.style.display !== 'grid') open();
    else if (e.code === 'Escape' && el.wrap.style.display === 'grid') close();
  });
  // 석판 가까이(3.5m) 오면 안내 버튼
  setInterval(() => {
    near = CUR.W.NAME === 'exile' && !P.out && Math.hypot(P.x - TABLET.x, P.z - TABLET.z) < 3.5;
    el.near.style.display = near && el.wrap.style.display !== 'grid' ? 'block' : 'none';
  }, 150);
  window.__magic = { open: () => { near = true; open(); }, get: () => M, fill: (wrong) => { for (const inp of el.card.querySelectorAll('input.c')) inp.value = wrong ? '1' : M.a[+inp.dataset.i]; check(); } };
}
