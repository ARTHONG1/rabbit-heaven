import { nickText } from './names.js';
import { drawSnowCard } from './snow-figures.js';

// The order of each row is also the saved style format.
const parts = [
  ['모자', ['산타', '실크햇', '비니', '토끼 귀']],
  ['목도리', ['빨강', '초록', '노랑', '하늘', '보라']],
  ['표정', ['미소', '윙크', '활짝', '졸림']],
  ['코', ['당근', '빨간 공', '하얀 공']],
  ['팔', ['나뭇가지', '벙어리장갑', '하트']],
];
const wool = ['#ff5668', '#39d69c', '#ffce47', '#63ccff', '#ba95ff'];
const wishes = [
  ['매일 행복하게 해 주세요', '#ffa6be', 'M12 21 3 12C-3 4 8 0 12 7 16 0 27 4 21 12Z'],
  ['공부가 술술 풀리게 해 주세요', '#97dfff', 'M12 7Q7 4 2 5V18Q7 17 12 20Q17 17 22 18V5Q17 4 12 7V20'],
  ['행운이 찾아오게 해 주세요', '#81f1c2', 'M12 12C0 6 11 -1 12 5C13 -1 24 6 12 12C18 0 25 11 19 12C25 13 18 24 12 12C24 18 13 25 12 19C11 25 0 18 12 12C6 24 -1 13 5 12C-1 11 6 0 12 12Z'],
  ['게임에서 이기게 해 주세요', '#ffdd7c', 'M6 3H18V10A6 6 0 0 1 6 10ZM6 6H2Q2 13 7 13M18 6H22Q22 13 17 13M12 16V21M7 21H17'],
  ['친구들과 더 친해지게 해 주세요', '#cdb8ff', 'M11 8A4 4 0 1 1 3 8A4 4 0 1 1 11 8M21 8A4 4 0 1 1 13 8A4 4 0 1 1 21 8M1 20C1 12 13 12 13 20M12 16Q22 11 23 20'],
];

const css = `
.snow-kit{--pad:clamp(10px,2.6vmin,22px);--gap:clamp(8px,1.7vmin,15px);--rim:#a1d9ff52;
  box-sizing:border-box;width:780px;max-width:calc(100% - 16px - env(safe-area-inset-left) - env(safe-area-inset-right));
  max-height:calc(100% - 16px - env(safe-area-inset-top) - env(safe-area-inset-bottom));padding:var(--pad);gap:var(--gap);
  font:inherit;font-weight:750;color:#f2faff;word-break:keep-all;user-select:none;overscroll-behavior:contain;
  background:radial-gradient(ellipse at top left,#30648b,transparent 65%),linear-gradient(#183d67,#172348);
  border:2px solid #bceaffad;border-radius:25px;box-shadow:inset 0 2px #ffffff26,0 6px #111c3c,0 24px 70px #080e2d94}
.snow-kit[open]{display:flex;flex-direction:column;animation:pop .23s ease-out}
.snow-kit::backdrop{background:#08122aa8}
.snow-kit header,.snow-kit footer,.snow-kit button,.snow-kit h2,.snow-kit label span{display:flex;align-items:center;justify-content:center;gap:6px}
.snow-kit h2{margin:0 auto 0 0;font-size:clamp(18px,3.5vmin,26px);letter-spacing:-.04em;font-weight:950}
.snow-kit h2 svg{color:#93f5ff;width:1.2em;height:1.2em}
.snow-kit svg{width:1.3em;height:1.3em;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.snow-kit button,.snow-kit label span{box-sizing:border-box;background:#112547ab;border:1px solid var(--rim);border-radius:13px;min-height:42px;padding:5px 9px;cursor:pointer}
.snow-kit button{box-shadow:0 3px #091837;white-space:nowrap}
.snow-kit header button{color:#d3faff;font-size:13px;min-height:38px}
.snow-kit p{margin:0;text-align:center;background:#101d40a8;border-radius:12px;padding:8px;font-size:clamp(13px,2.2vmin,17px);color:#e0eeff}
.snow-kit p b{color:#ffdf82;font-weight:950}.snow-kit p strong{color:#90ffe2}
.snow-kit section{display:grid;grid-template-columns:38% minmax(0,1fr);gap:var(--gap);min-height:118px;flex:1 1 auto}
.snow-kit canvas{contain:size;box-sizing:border-box;width:100%;height:100%;min-height:0;min-width:0;border-radius:18px;border:1px solid var(--rim);
  background:radial-gradient(ellipse at 60% 62%,#a6ecf999,transparent 59%),linear-gradient(165deg,#132859,#3b72a7 56%,#b5dcfe)}
.snow-kit .sk-options{display:grid;gap:9px;overflow:auto;overscroll-behavior:contain;padding:3px;scrollbar-width:thin;min-height:0}
.snow-kit .sk-row{display:grid;align-items:center;gap:5px;grid-template-columns:3.1em repeat(var(--count),minmax(0,1fr))}
.snow-kit .sk-row b{color:#cae7ff;font-size:.93em}
.snow-kit label{position:relative;touch-action:manipulation}
.snow-kit input{position:absolute;opacity:0;inset:0;width:100%;height:100%;margin:0;cursor:pointer;z-index:1}
.snow-kit label span{padding:4px 1px;gap:4px;text-align:center;letter-spacing:-.04em;transition:background .14s}
.snow-kit label:hover span{border-color:#d4faff}
.snow-kit input:checked+span{color:#102f48;background:linear-gradient(#ccfff8,#7fe6de);border:2px solid white;font-weight:950;box-shadow:0 2px #3993ac}
.snow-kit input:focus-visible+span,.snow-kit button:focus-visible{outline:3px solid #ffdc7c;outline-offset:0}
.snow-kit i{box-sizing:border-box;flex:none;width:19px;height:19px;border:1px solid #fff9;border-radius:50%;box-shadow:inset 0 -3px #0002,0 0 0 1px #15234b55}
.snow-kit footer{gap:10px}.snow-kit footer button{flex:1;font-size:16px;min-height:46px}
.snow-kit footer .sk-done{flex:2;color:#372342;font-weight:950;background:linear-gradient(#fff1a5,#ffc653);border:2px solid #fff4bc;box-shadow:0 3px #c07135}
.snow-kit.sk-wish{width:420px}.snow-kit.sk-wish h2{margin:auto;color:#fff3c2}.snow-kit.sk-wish h2 svg{color:#ffdb79}
.snow-kit.sk-wish label span{justify-content:start;gap:12px;padding:7px 12px;min-height:50px;font-size:clamp(14px,2vmin,17px)}
.snow-kit.sk-wish label svg{flex:none;color:var(--tone);width:24px;height:24px}
.snow-kit.sk-wish input:checked+span svg{color:#12556d}
.snow-kit.sk-wish input:checked+span:after{content:'✓';margin-left:auto}
@media(max-width:735px),(max-height:500px){
  .snow-kit{font-size:13px;--pad:10px;--gap:8px;border-radius:18px}
  .snow-kit .sk-options{gap:6px}.snow-kit .sk-row{gap:4px}
  .snow-kit label span{min-height:39px}.snow-kit footer button{min-height:40px;font-size:15px}
  .snow-kit i{width:16px;height:16px}.snow-kit header button{padding:4px 7px}
}
@media(max-width:655px) and (orientation:portrait), (max-width:500px){
  .snow-kit section{grid-template-columns:100%;grid-template-rows:clamp(108px,27dvh,230px) minmax(62px,1fr);min-height:180px}
  .snow-kit p{padding:6px}.snow-kit header button svg{display:none}
}
@media(max-width:380px),(max-width:690px) and (orientation:landscape){
  .snow-kit .sk-row{grid-template-columns:2.8em repeat(var(--count),minmax(0,1fr));gap:3px;font-size:12px}
  .snow-kit .sk-row i{width:11px;height:11px}.snow-kit .sk-row span{gap:1px}
  .snow-kit .sk-row:nth-child(2) span{flex-direction:column;padding:2px 0}
  .snow-kit header button{padding:4px;font-size:12px}
}
@media(max-height:500px){
  .snow-kit{--gap:5px;--pad:8px}.snow-kit p{padding:4px}
  .snow-kit header button,.snow-kit footer button{min-height:35px}
  .snow-kit .sk-options{gap:4px}.snow-kit label span{min-height:35px}
  .snow-kit.sk-wish label span{min-height:40px;padding:4px 10px}
}
`;

function icon(path) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${path}"/></svg>`;
}

function modal({ finish, close }, wish, content, read) {
  const dialog = document.createElement('dialog');
  dialog.className = 'snow-kit' + (wish ? ' sk-wish' : '');
  dialog.setAttribute('aria-labelledby', 'sk-title');
  dialog.setAttribute('aria-describedby', 'sk-note');
  dialog.innerHTML = `<style>${css}</style>${content}<footer>
    <button type="button" class="sk-cancel">취소</button>
    <button type="button" class="sk-done">${icon('M4 12l5 5L20 6')}${wish ? '소원 빌기' : '눈사람 완성'}</button></footer>`;
  let settled = false;
  function end(save) {
    if (settled) return;
    settled = true;
    if (save) finish(read());
    else close();
  }
  dialog.querySelector('.sk-cancel').onclick = () => end(false);
  dialog.querySelector('.sk-done').onclick = () => end(true);
  dialog.oncancel = e => { e.preventDefault(); end(false); };
  dialog.onkeydown = e => e.stopPropagation();
  document.body.append(dialog);
  dialog.showModal();
  return { dialog, cleanup() {
    settled = true;
    dialog.close();
    dialog.remove();
  } };
}

function preview(canvas, style, n) {
  const ctx = canvas.getContext('2d');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let w, h, frame, last = -Infinity;
  function paint(t) {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#fff9';
    for (let i = 0; i < 34; i++) {
      const x = ((i * .618 + .03 * Math.sin(t + i) + 1) % 1) * w;
      const y = (i * .391 + t * (.04 + i % 3 * .02)) % 1 * h;
      ctx.beginPath();
      ctx.arc(x, y, .8 + i % 3 * .55, 0, 2 * Math.PI);
      ctx.fill();
    }
    const size = Math.min(w * .86, h * .86);
    for (const side of [-1, 1]) {
      const x = w * (.5 + side * .41);
      ctx.fillStyle = '#224f7a77';
      for (let i = 0; i < 3; i++) {
        const y = h * (.48 + side * .06 + .11 * i);
        const radius = size * (.085 + .025 * i);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - radius, y + h * .23);
        ctx.lineTo(x + radius, y + h * .23);
        ctx.fill();
      }
    }
    ctx.fillStyle = '#dff6ff';
    ctx.beginPath();
    ctx.ellipse(w / 2, h, w * .83, h * .15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    drawSnowCard(ctx, style, w / 2, h * .92, size, t, n);
    ctx.restore();
  }
  function refresh() {
    paint(motion.matches ? 0 : performance.now() / 1000);
  }
  function resize() {
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    const scale = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    refresh();
  }
  function tick(now) {
    if (now - last >= 50) { paint(now / 1000); last = now; }
    frame = requestAnimationFrame(tick);
  }
  function animate() {
    cancelAnimationFrame(frame);
    if (motion.matches) refresh();
    else frame = requestAnimationFrame(tick);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  motion.addEventListener('change', animate);
  resize();
  animate();
  return { refresh, stop() {
    observer.disconnect();
    motion.removeEventListener('change', animate);
    cancelAnimationFrame(frame);
  } };
}

export function openWorkshop({ finish, close, scale=1, n, lamb=false }) {
  const style = parts.map(() => 0);
  const rows = parts.map(([title, choices], row) => `
    <div class="sk-row" role="radiogroup" aria-label="${title}" style="--count:${choices.length}">
      <b aria-hidden="true">${title}</b>${choices.map((name, i) => `
      <label><input type="radio" name="sk-${row}" data-row="${row}" value="${i}" ${i ? '' : 'checked'}>
      <span>${row === 1 ? `<i style="background:${wool[i]}"></i>` : ''}${name}</span></label>`).join('')}
    </div>`).join('');
  const { dialog, cleanup } = modal({ finish, close }, false, `
    <header><h2 id="sk-title">${icon('M12 2V22M3 7L21 17M3 17L21 7M9 4L12 7L15 4M9 20L12 17L15 20M3 11L7 9L6 5M18 19L17 15L21 13M3 13L7 15L6 19M18 5L17 9L21 11')}눈사람 공방</h2>
      <button type="button" class="sk-reset">${icon('M4 5V11H10M4 11A8 8 0 1 1 5 17')}초기화</button>
      <button type="button" class="sk-random">${icon('M3 6H6C12 6 12 18 18 18H21M18 15L21 18L18 21M3 18H6Q8 18 10 15M14 9Q16 6 18 6H21M18 3L21 6L18 9')}랜덤</button></header>
    <p id="sk-note"><b>${n ? nickText(n,lamb)+' · ' : ''}눈사람 ${scale}배</b><br>천국도에 접속 번호당 <b>최신 1개 · 10분</b> 공개 · <strong>눈사람 광장에 모두 보관</strong></p>
    <section><canvas role="img" aria-label="내 눈사람 미리보기"></canvas><div class="sk-options">${rows}</div></section>`, () => style.slice());
  const card = preview(dialog.querySelector('canvas'), style, n);
  function update() {
    dialog.querySelector('canvas').setAttribute('aria-label', (n ? `${nickText(n,lamb)}의 ${scale}배 눈사람: ` : '내 눈사람: ') +
      parts.map(([name, values], i) => `${name} ${values[style[i]]}`).join(', '));
    card.refresh();
  }
  function chooseAll(random) {
    parts.forEach(([, values], i) => {
      style[i] = random ? Math.floor(Math.random() * values.length) : 0;
      dialog.querySelector(`input[data-row="${i}"][value="${style[i]}"]`).checked = true;
    });
    update();
  }
  dialog.onchange = ({ target }) => { style[target.dataset.row] = Number(target.value); update(); };
  dialog.querySelector('.sk-reset').onclick = () => chooseAll(false);
  dialog.querySelector('.sk-random').onclick = () => chooseAll(true);
  update();
  return () => { card.stop(); cleanup(); };
}

export function openWish({ finish, close }) {
  const { dialog, cleanup } = modal({ finish, close }, true, `
    <header><h2 id="sk-title">${icon('M12 2L15 9L22 12L15 15L12 22L9 15L2 12L9 9Z')}겨울 소원</h2></header>
    <p id="sk-note">눈사람에게 전할 소원을 하나 골라요.</p>
    <div class="sk-options" role="radiogroup" aria-label="소원">
      ${wishes.map(([text, color, path], i) => `<label><input type="radio" name="sk-wish" value="${i}" ${i ? '' : 'checked'}>
        <span style="--tone:${color}">${icon(path)}${text}</span></label>`).join('')}
    </div>`, () => Number(dialog.querySelector('input:checked').value));
  return cleanup;
}
