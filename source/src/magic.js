// 유배지 히든 게임: 마방진 — 실내 중앙이나 운동장 구석의 석판을 찾아 8분 안에 3×3 마방진을 풀면 바로 천국도로!
// 1~9를 한 번씩 써서 가로·세로·대각선의 합이 모두 15가 되게 한다 (초등학생 수준: 4칸은 미리 채워 줌)
import { P, CAM } from './player.js';
import { CUR } from './realm.js';
import { discoverTablet } from './guide.js';
import { LO, atSeal } from './exile-hall.js';
import { TABLET } from './prison-world.js';
import { cue, stopSounds } from './game-sound.js';

const TIME = 8 * 60, GIVEN = 4;
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const DIGITS = LO.slice().sort();
const LINE_NAMES = ['첫째 가로줄', '둘째 가로줄', '셋째 가로줄', '첫째 세로줄', '둘째 세로줄', '셋째 세로줄', '오른쪽 아래 대각선', '왼쪽 아래 대각선'];
const el = {};
let M = null, iv = 0, near = false, selected, previousFocus;

// 낙서 마방진을 돌리고 뒤집은 8가지 중 하나에서 4칸만 보여 준다 (가운데 5는 항상 비워 생각하게)
function puzzle() {
  let a = LO.slice();
  const rot = (b) => [b[6], b[3], b[0], b[7], b[4], b[1], b[8], b[5], b[2]];
  for (let k = (Math.random() * 4) | 0; k > 0; k--) a = rot(a);
  if (Math.random() < 0.5) a = [a[2], a[1], a[0], a[5], a[4], a[3], a[8], a[7], a[6]];
  const idx = [0, 1, 2, 3, 5, 6, 7, 8].sort(() => Math.random() - 0.5).slice(0, GIVEN);
  return { a, q: a.map((v, i) => (idx.includes(i) ? v : 0)) };
}

const CSS = `
#ms{--gold:#ffda75;--mint:#80f4d1;--ink:#201b3e;--rose:#ffabab;--lilac:#c4afff;
  position:fixed;inset:0;display:none;place-items:safe center;overflow:auto;overscroll-behavior:contain;z-index:8;
  background:radial-gradient(ellipse,#28255f88,#0e0924cc);color:#fff9e8;word-break:keep-all;font-variant-numeric:tabular-nums}
#ms *{box-sizing:border-box}
#ms .card.tablet{width:min(620px,96vw);padding:clamp(14px,3vmin,32px);text-align:center;border:2px solid var(--lilac);border-radius:30px;
  background:radial-gradient(ellipse at 50% 0%,#715bcdaa,transparent 65%),linear-gradient(160deg,#493795,#221c51 80%);
  box-shadow:0 12px 50px #0b082590,inset 0 3px #ffffff30,inset 0 -5px #130e3c66;color:#fff9e8;font-size:clamp(16px,2.4vmin,20px);line-height:1.4}
#ms .tablet h3,#ms .tablet p{margin:0;color:inherit;font-size:inherit;line-height:inherit}
#ms .tablet h3{font-size:clamp(28px,5vmin,42px);line-height:1.2;letter-spacing:-.04em;font-weight:900;text-shadow:0 3px #221745}
#ms .tablet b,#ms .eyebrow{color:var(--gold);font-weight:900}
#ms .tablet strong{color:var(--mint)}
#ms .eyebrow{display:flex;align-items:center;justify-content:center;gap:10px;font-size:.9em;letter-spacing:.07em}
#ms .eyebrow:before,#ms .eyebrow:after{content:'';width:12%;height:2px;background:linear-gradient(90deg,transparent,var(--gold))}
#ms .eyebrow:after{transform:rotate(180deg)}
#ms .story{display:grid;justify-items:center;align-items:center;gap:clamp(8px,1.5vmin,14px)}
#ms .art{display:block;height:clamp(116px,24dvh,204px);max-width:100%;margin:auto;filter:drop-shadow(0 4px 10px #170d4c77)}
#ms .lesson{display:grid;justify-items:center;gap:10px}
#ms .example{display:flex;align-items:center;justify-content:center;gap:8px;font-weight:800;color:#dfdaff}
#ms .example span{display:grid;place-items:center;width:2em;aspect-ratio:1;color:var(--ink);background:#fff6db;font-size:1.12em;border-radius:10px;box-shadow:0 3px #c5a5df}
#ms .example span:last-child{background:var(--mint);box-shadow:0 3px #3eb6b3}
#ms .tablet .sub{font-size:.88em;color:#e6deff}
#ms .actions{display:flex;justify-content:center;gap:12px;margin:4px 0 6px}
#ms .tablet button{cursor:pointer;font:inherit;font-weight:800;touch-action:manipulation;min-height:46px;border:2px solid var(--lilac);border-radius:99px;
  padding:8px 20px;color:#fff9e8;background:linear-gradient(#6853b3,#483a8e);box-shadow:0 4px #15103c,inset 0 2px #fff3}
#ms .tablet button.y{background:linear-gradient(#ffe896,var(--gold));color:var(--ink);border-color:#fff2b2;box-shadow:0 5px #c4833c,inset 0 2px #fff8;padding-inline:clamp(20px,5vmin,42px)}
#ms .tablet button:focus-visible{outline:3px solid white;outline-offset:3px}
#ms .card.play{width:min(814px,96vw);--gap:clamp(10px,2vmin,20px);--size:min(410px,52dvh,49vw);--key:clamp(46px,7.7dvh,68px)}
#ms .top{display:flex;align-items:center;gap:14px}
#ms .top h3{font-size:1.55em}
#ms .top .goal{font-weight:800}
#ms .goal b{font-size:1.32em}
#ms-t{display:flex;align-items:center;gap:6px;margin-left:auto;color:var(--mint);font-size:1.35em;font-weight:900}
#ms-t:before{content:'';display:inline-block;width:.68em;height:.68em;border:2px solid;border-radius:50%;background:linear-gradient(currentColor 0 0) center 25% / 2px 34% no-repeat,linear-gradient(currentColor 0 0) 74% center / 32% 2px no-repeat}
#ms .top button{padding:6px 16px;font-size:.9em;min-height:40px}
#ms .bar{height:8px;border-radius:9px;background:#171538;overflow:hidden;margin:var(--gap) 0}
#ms-bar{display:block;height:100%;background:linear-gradient(90deg,#ae8fff,var(--mint));border-radius:inherit;transition:width .2s linear}
#ms-t.urgent{color:var(--rose)}
#ms .play:has(.urgent) #ms-bar{background:var(--rose)}
#ms .work{display:grid;grid-template-columns:var(--size) minmax(0,1fr);grid-template-areas:'board feedback' 'board keys';grid-template-rows:auto 1fr;gap:var(--gap);align-items:center}
#ms .g{grid-area:board;width:var(--size);height:var(--size);justify-self:center;display:grid;grid-template-columns:repeat(3,1fr) .77fr;grid-template-rows:repeat(3,1fr) .77fr;
  gap:2%;padding:2.5%;border-radius:7%;border:2px solid #ab96f5;background:linear-gradient(135deg,#19133a,#362568);box-shadow:inset 0 3px 12px #09061a80,0 4px #17103b;container-type:inline-size}
#ms .c{display:grid;place-items:center;width:100%;height:100%;min-width:0;min-height:0;padding:0;text-align:center;font:900 11cqw/1 system-ui;border-radius:20%;border:2px solid #fff8e5;
  background:linear-gradient(#fffceb,#f6e3c5);color:var(--ink);box-shadow:inset 0 -1cqw #ceacd1;appearance:none}
#ms .fix{background:linear-gradient(#6753ab,#493688);color:#f5ecff;border-color:#9f8adc;box-shadow:inset 0 -1cqw #372871;position:relative}
#ms .fix:before{content:'';width:1.7cqw;aspect-ratio:1;background:#cfbcff;position:absolute;top:12%;left:12%;transform:rotate(45deg)}
#ms input.c{cursor:pointer;caret-color:transparent;touch-action:manipulation;outline:none;user-select:none}
#ms .c::placeholder{color:#8d7296;font-size:.76em}
#ms .c.chosen{background:linear-gradient(#fff2ab,var(--gold));border-color:#fff9cd;box-shadow:inset 0 -1cqw #e3a354,0 0 13px #ffd25b9c;outline:2px solid var(--gold);outline-offset:1px}
#ms .c[aria-invalid=true]{color:#9d1744;text-decoration:underline wavy;font-size:10cqw;text-underline-offset:2px}
#ms .s{white-space:nowrap;font:800 5.1cqw/1.15 system-ui;color:#ebe5ff;display:flex;align-items:center;justify-content:center;background:#151038aa;border-radius:2.6cqw;align-self:center;min-height:13cqw}
#ms .g>.s:nth-child(4n){min-height:17cqw}
#ms-d{display:grid;gap:1cqw;align-content:center}
#ms-d .s{min-height:9cqw;font-size:4.6cqw}
#ms .s.ok{background:#124554;color:var(--mint)}
#ms .s.bad{background:#591f4d;color:#ffbbba}
#ms .fb{grid-area:feedback;display:grid;align-content:center;gap:3px;background:#1a153f99;border-radius:18px;padding:10px 6px;font-weight:750;line-height:1.3}
#ms .fb strong{font-size:.9em}
#ms-fb{font-size:.94em;min-height:2.6em;display:grid;place-items:center;text-wrap:balance}
#ms-fb.bad{color:#ffbcbc}
#ms .keys{grid-area:keys;display:grid;gap:10px;align-self:center}
#ms .remaining{display:flex;align-items:center;justify-content:space-between;font-weight:800;font-size:.9em}
#ms-pad{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
#ms-pad button[data-k]{position:relative;min-width:0;min-height:0;padding:0;height:var(--key);border-radius:16px;border:2px solid #cefff4;background:linear-gradient(#beffed,var(--mint));color:var(--ink);font:900 1.55em/1 system-ui;box-shadow:0 4px #319c9b,inset 0 2px #fff7}
#ms-pad button.used{background:#352969;color:#c3b8e4;box-shadow:inset 0 3px #1b154480;border-color:#6a579a}
#ms-pad button.used:after{content:'✓';position:absolute;top:6%;right:8%;font-size:.52em}
#ms-pad button[data-k=del]{grid-column:1/-1;height:44px;background:#63519d;color:#fffae9;border-color:var(--lilac);box-shadow:0 4px #161139;font-family:inherit;font-size:.95em}
@media(hover:hover){#ms .tablet button:hover,#ms input.c:hover{filter:brightness(1.1)}}
#ms .tablet button:active{transform:translateY(3px);box-shadow:none}
@media(prefers-reduced-motion:no-preference){
 #ms .art .spark{animation:ms-glow 1.8s ease-in-out infinite alternate}
 #ms .art .stone{animation:ms-rise 2.8s ease-in-out infinite alternate}
 #ms .s.ok{animation:ms-pop .26s ease-out}
 @keyframes ms-glow{from{opacity:.45}to{opacity:1}}
 @keyframes ms-rise{to{transform:translateY(-5px)}}
 @keyframes ms-pop{50%{transform:scale(1.08)}}
}
@media(max-width:680px),(max-height:590px){
 #ms .card.play{--gap:10px;--key:clamp(44px,7.5dvh,54px);padding:12px;font-size:16px}
 #ms .top{gap:8px}
 #ms .top button{font-size:14px;padding:4px 12px}
 #ms .bar{height:6px}
 #ms-pad{grid-template-columns:repeat(5,minmax(0,1fr));gap:8px}
 #ms-pad button[data-k]{border-radius:12px;font-size:22px}
 #ms-pad button[data-k=del]{grid-column:auto;height:var(--key);font-size:14px}
 #ms-pad button.used:after{font-size:10px;right:4%}
 #ms .fb{font-size:15px;padding:6px 4px}
 #ms .keys{gap:6px}
}
@media(max-width:539px){
 #ms .top h3{position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden}
 #ms .card.play{width:min(444px,96vw);--size:clamp(204px,min(100%,100dvh - 312px),47dvh);--gap:8px}
 #ms .work{grid-template-areas:'board' 'feedback' 'keys';grid-template-columns:100%;grid-template-rows:auto}
 #ms .g{height:auto;aspect-ratio:1}
 #ms .fb{gap:0}
 #ms .remaining{font-size:14px}
 #ms .tablet .lesson{font-size:15px}
 #ms .art{height:min(23dvh,42vw)}
}
@media(min-width:540px) and (max-height:590px), (min-width:540px) and (max-width:680px){
 #ms .card.play{--size:clamp(206px,min(43vw,100dvh - 110px),340px);width:min(700px,96vw)}
 #ms .work{grid-template-rows:auto auto;align-content:center}
 #ms .card.tablet:not(.play){padding:12px}
 #ms .story{grid-template-columns:35% 1fr;gap:6px 10px}
 #ms .art{grid-column:1;grid-row:1/6;height:auto;width:100%}
 #ms .lesson{gap:6px;font-size:15px}
 #ms .tablet h3{font-size:24px}
 #ms .tablet .actions button{min-height:40px;padding:5px 18px}
}
@media(min-width:540px) and (max-height:340px){
 #ms .card.tablet{padding:8px 12px 12px}
 #ms .card.play{--gap:6px}
 #ms .story{gap:4px 8px;grid-template-columns:31% 1fr}
 #ms .lesson{font-size:14px;gap:5px}
 #ms .fb{font-size:14px}
}
`;

// 달토끼가 지키는 석판. 같은 그림을 완성 화면에서는 실제로 푼 숫자로 밝혀 준다.
function tablet(values = []) {
  const tiles = DIGITS.map((n, i) => `<g transform="translate(${85 + i % 3 * 31} ${50 + Math.floor(i / 3) * 31})">
    <rect width="27" height="27" rx="6" fill="${values[i] ? '#80f4d1' : '#9675ec'}" stroke="#e5d6ff"/>
    ${values[i] ? `<text x="13.5" y="21" font-size="20" font-weight="900" text-anchor="middle" fill="#201b3e">${values[i]}</text>` : '<path d="M14 6l2 6 6 2-6 2-2 6-2-6-6-2 6-2Z" fill="#ffedb7"/>'}</g>`).join('');
  return `<svg class="art" viewBox="0 0 260 166" aria-hidden="true">
    <defs><path id="ms-star" d="M0-11Q2-2 9 0Q2 2 0 11Q-2 2-9 0Q-2-2 0-11Z"/></defs>
    <circle cx="130" cy="83" r="80" fill="#9a81ff" opacity=".24"/>
    <ellipse cx="130" cy="93" rx="116" ry="39" fill="none" stroke="#ccbaff" stroke-width="1.5" transform="rotate(-14 130 93)"/>
    <ellipse cx="130" cy="155" rx="79" ry="7" fill="#241a58" opacity=".7"/>
    <g class="stone"><path d="M70 145V46Q130-24 190 46V145Q190 153 180 153H80Q70 153 70 145Z" fill="#221943" stroke="#bda8f7" stroke-width="4"/>
      <path d="M77 143V49Q130-12 183 49V143Z" fill="#49338b" stroke="#ffda75" stroke-width="2"/>
      <path d="M126 24a10 10 0 1 0 14 13 12 12 0 1 1-14-13" fill="#ffda75"/>${tiles}</g>
    <g transform="translate(201 111) rotate(10)">
      <g fill="#fff8e9" stroke="#39245c" stroke-width="3"><ellipse cx="-11" cy="-24" rx="9" ry="21" transform="rotate(-7)"/><ellipse cx="10" cy="-26" rx="9" ry="23" transform="rotate(11)"/>
      <ellipse cy="5" rx="29" ry="24"/><ellipse cx="-16" cy="26" rx="9" ry="7"/><ellipse cx="13" cy="26" rx="9" ry="7"/></g>
      <path stroke="#ffb1b7" stroke-width="6" stroke-linecap="round" d="M-14-34l1 12M17-36l-3 13M-19 9h4M15 9h4"/>
      <path stroke="#39245c" stroke-width="4" stroke-linecap="round" d="M-10 3v3M10 3v3"/><path fill="none" stroke="#39245c" stroke-width="2" d="M-6 10q3 5 6 0q3 5 6 0"/>
    </g>
    <g class="spark" fill="#ffda75"><use href="#ms-star" x="40" y="61"/><use href="#ms-star" x="212" y="36"/><use href="#ms-star" x="50" y="128"/><use href="#ms-star" x="246" y="101"/></g>
    <g fill="#80f4d1"><circle cx="53" cy="39" r="3"/><circle cx="26" cy="113" r="3"/><circle cx="232" cy="55" r="3"/></g>
  </svg>`;
}

function ui() {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  el.near = document.createElement('button');
  el.near.id = 'ms-near';
  el.near.style.display = 'none';
  el.near.textContent = matchMedia('(any-pointer:coarse)').matches ? '비밀 석판' : 'Q · 비밀 석판';
  el.near.setAttribute('aria-keyshortcuts', 'Q');
  el.near.onclick = open;
  el.wrap = document.createElement('div');
  el.wrap.id = 'ms';
  el.wrap.innerHTML = '<div class="card tablet" role="dialog" aria-modal="true" aria-labelledby="ms-title" aria-describedby="ms-guide"></div>';
  document.body.append(el.near, el.wrap);
  el.card = el.wrap.firstChild;
}

const byId = id => document.getElementById('ms-' + id);
const blocked = () => P.lock || P.out || P.help || P.travel || P.choosing || CAM.free || CUR.W.NAME !== 'exile';
function proximity() {
  near = !blocked() && !P.lock2 && (atSeal(P.x,P.z) || Math.hypot(P.x - TABLET.x, P.z - TABLET.z) < 3.5);
  el.near.style.display = near ? 'block' : 'none';
}
function open() {
  if (blocked() || P.lock2) return;
  discoverTablet();
  previousFocus = document.activeElement;
  P.lock2 = true;
  el.near.style.display = 'none';
  el.wrap.style.display = 'grid';
  story('비밀 석판 발견!', '달토끼의 마방진', `
    <p>빈칸을 누르고 <b>1부터 9까지</b> 한 번씩 넣어요.<br>가로·세로·대각선, 모두 더해서 <strong>15</strong>!</p>
    <div class="example" aria-label="예를 들어 2 더하기 7 더하기 6은 15"><span>2</span> + <span>7</span> + <span>6</span> = <span>15</span></div>
    <p><b>${TIME / 60}분 안에</b> 풀면 <strong>천국도로 바로 가요!</strong><br><span class="sub">시간이 다 돼도 다시 도전할 수 있어요.</span></p>`, '도전하기');
}
function close() {
  stopSounds();
  clearInterval(iv);
  M = selected = null;
  el.wrap.style.display = 'none';
  P.lock2 = !!P.out;
  proximity();
  previousFocus?.focus({ preventScroll: true });
}
function story(label, title, guide, action, values) {
  el.card.classList.remove('play');
  el.card.innerHTML = `<div class="story">
    ${tablet(values)}<div class="eyebrow">${label}</div>
    <h3 id="ms-title" tabindex="-1">${title}</h3>
    <div class="lesson" id="ms-guide">${guide}</div>
    ${action ? `<div class="actions"><button class="y" id="ms-go">${action}</button><button id="ms-x">닫기</button></div>` : ''}
  </div>`;
  if (action) {
    byId('go').onclick = start;
    byId('x').onclick = close;
  }
  el.wrap.scrollTop = 0;
  byId(action ? 'go' : 'title').focus({ preventScroll: true });
}

function start() {
  if (blocked()) return;
  const { a, q } = puzzle();
  M = { q, a, last: q, t0: performance.now(), done: false };
  let grid = '';
  for (let i = 0; i < 9; i++) {
    const pos = `${1 + Math.floor(i / 3)}행 ${1 + i % 3}열`;
    grid += q[i] ? `<div class="c fix" role="img" aria-label="${pos}, 고정 숫자 ${q[i]}">${q[i]}</div>`
      : `<input class="c" data-i="${i}" aria-label="${pos}, 숫자 선택" placeholder="?" readonly inputmode="none" autocomplete="off">`;
    if (i % 3 === 2) grid += `<div class="s" id="ms-r${Math.floor(i / 3)}"></div>`;
  }
  for (let i = 0; i < 3; i++) grid += `<div class="s" id="ms-c${i}"></div>`;
  grid += '<div id="ms-d"><div class="s" id="ms-d0"></div><div class="s" id="ms-d1"></div></div>';
  el.card.classList.add('play');
  el.card.innerHTML = `
    <div class="top"><h3 id="ms-title">마방진</h3><span class="goal" id="ms-guide">모든 줄의 합은 <b>15</b></span>
      <span id="ms-t" role="timer" aria-label="남은 시간"></span><button data-guide>규칙</button><button id="ms-x">그만하기</button></div>
    <div class="bar"><i id="ms-bar"></i></div>
    <div class="work">
      <div class="g" role="group" aria-label="가로, 세로, 대각선의 합을 15로 맞추세요">${grid}</div>
      <div class="fb" role="status" aria-atomic="true"><strong id="ms-progress"></strong><div id="ms-fb"></div></div>
      <div class="keys"><div class="remaining">1~9 한 번씩 <strong id="ms-left"></strong></div>
        <div id="ms-pad" role="group" aria-label="숫자판">
          ${DIGITS.map(n => `<button data-k="${n}">${n}</button>`).join('')}<button data-k="del" aria-label="선택한 칸 지우기">지우기</button>
        </div>
      </div>
    </div>`;
  byId('x').onclick = quit;
  el.inputs = [...el.card.querySelectorAll('input.c')];
  el.sums = [...el.card.querySelectorAll('.s')];
  el.keys = [...byId('pad').querySelectorAll('button')];
  // 읽기 전용 칸 + 전용 숫자판으로 작은 화면에서도 키보드가 석판을 덮지 않게 한다.
  for (const cell of el.inputs) {
    cell.onfocus = () => {
      selected?.classList.remove('chosen');
      selected = cell;
      cell.classList.add('chosen');
      check();
    };
  }
  for (const key of el.keys) key.onclick = () => enter(key.dataset.k);
  el.wrap.scrollTop = 0;
  tick();
  iv = setInterval(tick, 200);
  el.inputs[0].focus({ preventScroll: true });
  cue('start');
}

function enter(key) {
  if (!M || M.done || !selected) return;
  selected.value = key === 'del' ? '' : key;
  // 잘못 놓은 숫자는 바로 바꿀 수 있도록 같은 칸에 머문다.
  const next = selected.value && cur().filter(n => n === +selected.value).length === 1 && el.inputs.find(x => !x.value);
  const target = next || selected;
  if (target === document.activeElement) check();
  else target.focus({ preventScroll: true });
}
function cur() {
  const v = M.q.slice();
  for (const cell of el.inputs) v[+cell.dataset.i] = +cell.value;
  return v;
}
function check() {
  if (!M || M.done) return;
  if (performance.now() - M.t0 >= TIME * 1000) return tick();
  const v = cur(), used = new Set(v.filter(Boolean));
  const duplicates = DIGITS.filter(n => v.indexOf(n) !== v.lastIndexOf(n));
  for (const cell of el.inputs) cell.setAttribute('aria-invalid', String(duplicates.includes(+cell.value)));
  for (const n of DIGITS) {
    const key = el.keys[n - 1];
    key.classList.toggle('used', used.has(n));
    key.setAttribute('aria-label', n + (used.has(n) ? ', 이미 썼어요' : ', 남은 숫자'));
  }
  byId('left').textContent = `남은 숫자 ${9 - used.size}개`;
  // 자동으로 다음 칸에 포커스가 옮겨져도 실제로 바뀐 숫자와 그 줄만 판정한다.
  const changed = v.findIndex((n, i) => n && n !== M.last[i]);
  M.last = v;
  let correct = 0, error = '', clue = '', sound = 'select';
  LINES.forEach((line, i) => {
    const sum = line.reduce((s, j) => s + v[j], 0), blanks = line.filter(j => !v[j]);
    const ok = !blanks.length && sum === 15, bad = !ok && (!blanks.length || sum >= 15);
    const marker = el.sums[i];
    marker.className = 's' + (ok ? ' ok' : bad ? ' bad' : '');
    const direction = i < 3 ? '→' : i < 6 ? '↓' : i === 6 ? '↘' : '↙';
    marker.textContent = direction + sum + (ok ? '✓' : bad ? '!' : '');
    marker.setAttribute('role', 'img');
    marker.setAttribute('aria-label', `${LINE_NAMES[i]} 합 ${sum}, ${ok ? '완성' : bad ? '다시 확인' : `빈칸 ${blanks.length}개`}`);
    if (ok) correct++;
    if (line.includes(changed)) {
      if (bad) sound = 'miss';
      else if (ok && sound !== 'miss') sound = 'hit';
    }
    if (bad && !error) error = `${LINE_NAMES[i]}의 합이 ${sum}이에요. ${sum < 15 ? '더 큰' : '더 작은'} 수를 넣어 봐요!`;
    if (blanks.length === 1 && blanks[0] === +selected.dataset.i && !clue) {
      clue = `${LINE_NAMES[i]}: ${line.map(j => v[j] || '□').join(' + ')} = 15`;
    }
  });
  if (correct === 8 && used.size === 9) return finish(true);
  if (changed >= 0) cue(duplicates.includes(v[changed]) ? 'miss' : sound);
  byId('progress').textContent = `✦  8줄 중 ${correct}줄 완성`;
  const fb = byId('fb');
  fb.classList.toggle('bad', !!(duplicates.length || error));
  fb.textContent = duplicates.length ? `${duplicates.join(', ')} 중복! 밑줄 친 칸에 남은 숫자를 넣어요.`
    : error || clue || '금빛 칸에 넣을 숫자를 골라요. 민트색 숫자가 남았어요!';
}

function tick() {
  if (!M || M.done) return;
  const left = Math.max(0, TIME - (performance.now() - M.t0) / 1000);
  const s = Math.ceil(left);
  byId('t').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  byId('t').classList.toggle('urgent', s <= 30);
  if (s <= 10 && !M.warned) {
    M.warned = true;
    byId('guide').textContent = '합을 15로 맞춰요!';
  }
  byId('bar').style.width = left / TIME * 100 + '%';
  if (!left) {
    cue('lose');
    finish(false, '시간이 다 됐어요!');
  }
}
function quit() { stopSounds(); finish(false, '잠깐 쉬어 갈까요?'); }
function finish(win, why) {
  if (!M || M.done) return;
  M.done = true;
  clearInterval(iv);
  const sec = Math.round((performance.now() - M.t0) / 1000);
  if (win) {
    cue('win');
    story('여덟 줄 모두 15!', '마방진 완성!', `<p><b>${Math.floor(sec / 60)}분 ${sec % 60}초</b> 만에 하늘길을 열었어요.<br><strong>천국도로 올라가요!</strong></p>`, null, cur());
    setTimeout(() => { close(); window.__warp?.('heaven'); }, 2200);
  } else {
    story('달토끼의 마방진', why, `<p>벌점은 없어요. 유배지에서 다시 해 봐요!</p>
      <p class="sub"><b>달토끼의 힌트</b><br>빈칸이 하나인 줄을 찾아요.<br>15에서 나머지 두 수를 빼면 돼요!</p>`, '다시 도전');
  }
}

function keydown(e) {
  if (el.wrap.style.display !== 'grid') {
    if (near && e.code === 'KeyQ' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) open();
    return;
  }
  e.stopPropagation(); // 숫자 키와 Esc가 명소 보기·도움말로 새지 않게
  if (e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return;
  const playing = M && !M.done;
  if (e.key === 'Escape') {
    e.preventDefault();
    if (!e.repeat && byId('x')) playing ? quit() : close();
  } else if (e.key === 'Tab') {
    const controls = [...el.card.querySelectorAll('button,input')];
    if (!controls.length) return e.preventDefault();
    const first = controls[0], last = controls.at(-1);
    if (!el.card.contains(e.target) || e.target === (e.shiftKey ? first : last)) {
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
    }
  } else if (playing && (/^[1-9]$/.test(e.key) || e.key === 'Backspace' || e.key === 'Delete')) {
    e.preventDefault();
    if (!e.repeat) enter(e.key.length === 1 ? e.key : 'del');
  } else if (playing && e.key.startsWith('Arrow')) {
    e.preventDefault();
    const cells = el.inputs, step = ['ArrowUp', 'ArrowLeft'].includes(e.key) ? -1 : 1;
    cells[(cells.indexOf(selected) + step + cells.length) % cells.length].focus();
  }
}
export const magicActive = () => M && !M.done;
export function initMagic() {
  ui();
  el.wrap.addEventListener('keydown', keydown);
  addEventListener('keydown', keydown);
  setInterval(proximity, 150);
  window.__magic = {
    open,
    get: () => M,
    fill(wrong) {
      if (!M || M.done) return;
      for (const cell of el.inputs) cell.value = wrong ? '1' : M.a[+cell.dataset.i];
      check();
    },
  };
}
