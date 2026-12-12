// 두 번째 게임: 19단 구구단 — 목숨 3개, 100초. 맞힐수록 단이 커진다 (2~9단에서 시작해 19단까지)
import { P } from './player.js';
import { fate } from './fate.js';
// 대결 모드: 같은 시드로 같은 문제, 끝나면 점수를 콜백으로 (승패·세계 이동은 battle 쪽에서)
let VS = null, rnd = Math.random;
const seeded = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export function guguBattle(seed, title, onEnd) { VS = { onEnd, title }; rnd = seeded(seed); show(true); start(); }

const LIVES = 3, TIME = 100, KEY = 'rabbit-heaven-gugu-best';
let G = null, el = {}, iv = 0;
const best = () => Number(localStorage.getItem(KEY)) || 0;

const CSS = `#gg{position:fixed;inset:0;display:none;place-items:center;background:#0006;z-index:8}
#gg .card{background:#1b1822f2;border-radius:16px;padding:18px 22px;box-shadow:0 10px 40px #0008;text-align:center;width:min(360px,92vw)}
#gg h3{margin:0 0 6px;font-size:17px;font-weight:600}
#gg .top{display:flex;justify-content:space-between;font-size:14px;margin:4px 0 10px}
#gg .bar{height:6px;border-radius:9px;background:#ffffff1a;overflow:hidden;margin-bottom:12px}
#gg .bar i{display:block;height:100%;background:linear-gradient(90deg,#f6c560,#ff7a59);transition:width .1s linear}
#gg .q{font-size:38px;font-weight:700;letter-spacing:.02em;margin:6px 0 10px}
#gg input{width:150px;font:600 26px system-ui;text-align:center;padding:6px;border-radius:10px;border:2px solid #ffffff33;background:#0005;color:inherit;outline:none}
#gg input:focus{border-color:#f6c560}
#gg .fb{height:22px;margin:8px 0 4px;font-size:14px}
#gg .pad{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:8px auto 0;width:210px}
#gg button{border:0;border-radius:10px;padding:8px 14px;font:inherit;cursor:pointer;background:#ffffff22;color:inherit}
#gg .pad button{padding:9px 0;font-size:17px}
#gg button.y{background:#f6c560;color:#2a1d05;font-weight:600}
#gg p{margin:6px 0 12px;opacity:.85;line-height:1.6}
#gg-btn{position:fixed;left:14px;bottom:52px;background:#14121acc;padding:6px 13px;border-radius:999px;font-size:13px;backdrop-filter:blur(6px);cursor:pointer;border:0;color:inherit;font-family:inherit}
#gg-btn:hover{background:#2a2433ee}`;

function ui() {
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  el.btn = document.createElement('button'); el.btn.id = 'gg-btn'; el.btn.innerHTML = '🧮 19단 게임 <b style="color:#ffd98a">M</b>';
  el.btn.onclick = (e) => { e.currentTarget.blur(); open(); };
  document.body.appendChild(el.btn);
  el.wrap = document.createElement('div'); el.wrap.id = 'gg'; el.wrap.innerHTML = '<div class="card"></div>';
  document.body.appendChild(el.wrap); el.card = el.wrap.firstChild;
}
function show(on) { el.wrap.style.display = on ? 'grid' : 'none'; P.lock2 = !!on || !!P.out; }

// ── 화면 ──
function intro() {
  show(true); clearInterval(iv); G = null;
  el.card.innerHTML = `<h3>🧮 19단 구구단</h3><p>2단부터 19단까지 곱셈 문제가 나와요.<br>❤️ 목숨 3개 · ⏱ 100초<br>맞힐수록 점점 큰 단이 나와요!<br>100초를 버티면 한 단계 위로 ⬆️, 목숨을 다 쓰면 한 단계 아래로 ⬇️<br><small>☁️천국 ↔ 🔥지옥 ↔ ⛓️유배지 → 🚫게임 아웃</small><br>최고 기록: <b>${best()}점</b></p>
    <button class="y" id="gg-go">시작</button> <button id="gg-x">닫기</button>`;
  el.card.querySelector('#gg-go').onclick = start; el.card.querySelector('#gg-x').onclick = close;
  el.card.querySelector('#gg-go').focus();
}
function start() {
  G = { t0: performance.now(), lives: LIVES, score: 0, ok: 0, streak: 0, a: 0, b: 0, wait: false };
  el.card.innerHTML = `<h3>${VS ? VS.title : '🧮 19단 구구단'}</h3><div class="top"><span id="gg-l"></span><span id="gg-s"></span><span id="gg-t"></span></div>
    <div class="bar"><i id="gg-bar"></i></div><div class="q" id="gg-q"></div>
    <input id="gg-in" inputmode="numeric" autocomplete="off" maxlength="3"><div class="fb" id="gg-fb"></div>
    <div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button data-k="${n}">${n}</button>`).join('')}<button data-k="del">⌫</button><button data-k="0">0</button><button data-k="ok" class="y">확인</button></div>
    <div style="margin-top:12px"><button id="gg-x">그만하기</button></div>`;
  for (const id of ['l', 's', 't', 'bar', 'q', 'in', 'fb']) el[id] = el.card.querySelector('#gg-' + id);
  el.in.addEventListener('keydown', (e) => {
    e.stopPropagation(); // 숫자 키가 명소 보기·이동으로 새지 않게
    if (e.key === 'Enter') submit();
    if (e.key === 'Escape') { if (VS) finish('기권했어요.', 'quit'); else close(); }
  });
  el.in.addEventListener('input', () => { el.in.value = el.in.value.replace(/\D/g, '').slice(0, 3); });
  el.card.querySelector('.pad').onclick = (e) => {
    const k = e.target.dataset && e.target.dataset.k; if (!k) return;
    if (k === 'ok') submit(); else if (k === 'del') el.in.value = el.in.value.slice(0, -1); else if (el.in.value.length < 3) el.in.value += k;
    el.in.focus();
  };
  el.card.querySelector('#gg-x').onclick = () => finish(VS ? '기권했어요.' : '그만했어요.', VS ? 'quit' : undefined);
  next(); hud(); iv = setInterval(tick, 100);
}
// 문제: 맞힌 개수에 따라 최대 단이 9 → 19로 커지고, 어려운 단(11~19)이 섞여 나온다
function next() {
  const top = Math.min(19, 9 + Math.floor(G.ok / 2));
  let a, b;
  do { a = 2 + ((rnd() * (top - 1)) | 0); b = 2 + ((rnd() * (top - 1)) | 0); } while (a === G.a && b === G.b);
  if (top > 9 && rnd() < 0.6 && a < 11) a = 11 + ((rnd() * (top - 10)) | 0); // 큰 단 비중 높이기
  G.a = a; G.b = b; G.wait = false;
  el.q.textContent = `${a} × ${b} = ?`; el.in.value = ''; el.in.focus();
}
function submit() {
  if (!G || G.wait || el.in.value === '') return;
  const v = Number(el.in.value), ans = G.a * G.b;
  if (v === ans) {
    G.ok++; G.streak++;
    const pts = 10 + (G.a > 9 || G.b > 9 ? 5 : 0) + Math.min(G.streak - 1, 5) * 2; // 큰 단 +5, 연속 정답 보너스
    G.score += pts;
    el.fb.innerHTML = `<span style="color:#8fe38f">⭕ 정답! +${pts}${G.streak > 1 ? ` (${G.streak}연속)` : ''}</span>`;
    hud(); next();
  } else {
    G.lives--; G.streak = 0; G.wait = true;
    el.fb.innerHTML = `<span style="color:#ff8a7a">❌ ${G.a} × ${G.b} = <b>${ans}</b></span>`;
    hud();
    if (G.lives <= 0) { setTimeout(() => finish('목숨을 다 썼어요!', false), 900); return; }
    setTimeout(() => { if (G) next(); }, 900);
  }
}
function left() { return Math.max(0, TIME - (performance.now() - G.t0) / 1000); }
function hud() {
  el.l.textContent = '❤️'.repeat(G.lives) + '🤍'.repeat(LIVES - G.lives);
  el.s.textContent = `${G.score}점`;
}
function tick() {
  if (!G) return;
  const s = left();
  el.t.textContent = `⏱ ${Math.ceil(s)}초`; el.bar.style.width = (s / TIME) * 100 + '%';
  if (s <= 0) finish('시간이 다 됐어요!', true);
}
// 혼자 할 때: 100초를 목숨 남기고 버티면 승리 → 천국, 목숨을 다 쓰면 패배 → 지옥
function finish(why, win) {
  if (!G) return; clearInterval(iv);
  const g = G; G = null;
  if (VS) { const v = VS; VS = null; rnd = Math.random; show(false); v.onEnd(win === 'quit' ? -1 : g.score); return; }
  if (typeof win === 'boolean') why += '<br><small>' + fate(win) + '</small>';
  const rec = g.score > best(); if (rec) try { localStorage.setItem(KEY, g.score); } catch {}
  el.card.innerHTML = `<h3>${why}</h3><p style="font-size:15px">점수 <b style="font-size:26px;color:#ffd98a">${g.score}</b>점<br>맞힌 문제 ${g.ok}개${rec ? '<br>🏆 새 최고 기록!' : `<br>최고 기록 ${best()}점`}</p>
    <button class="y" id="gg-go">다시 하기</button> <button id="gg-x">닫기</button>`;
  el.card.querySelector('#gg-go').onclick = start; el.card.querySelector('#gg-x').onclick = close;
  el.card.querySelector('#gg-go').focus();
}
function close() { clearInterval(iv); G = null; show(false); }

export function initGugu(busy) {
  busyFn = busy || busyFn;
  ui();
  addEventListener('keydown', (e) => {
    if (e.code === 'KeyM' && !e.repeat && el.wrap.style.display !== 'grid' && !VS) open();
    else if (e.code === 'Escape' && el.wrap.style.display === 'grid' && !VS) close();
  });
  window.__gugu = { open, get: () => G };
}
let busyFn = () => false;
function open() { if (busyFn()) return; intro(); }
