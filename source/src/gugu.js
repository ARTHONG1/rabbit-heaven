// 두 번째 게임: 19단 구구단 — 목숨 3개, 150초. 맞힐수록 단이 커진다 (2~9단에서 시작해 19단까지)
import { icons } from './expression-art.js';
import { mathIcon } from './game-ui.js';
import { P } from './player.js';
import { fate } from './fate.js';
import { cue, stopSounds } from './game-sound.js';
// 대결 모드: 같은 시드로 같은 문제, 끝나면 점수를 콜백으로 (승패·세계 이동은 battle 쪽에서)
let VS = null, rnd = Math.random;
const seeded = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export function guguBattle(seed, title, onEnd, {onSubmit, onResign} = {}) {
  stopGuguBattle();
  VS = { title, onEnd, onSubmit, onResign };
  rnd = seeded(seed); show(true); start();
}
export function stopGuguBattle() {
  if(!VS) return;
  close(); VS=null; rnd=Math.random;
}

const LIVES = 3, TIME = 150, HINT_MS = 30000;
const KEY = `rabbit-heaven-gugu-best-${TIME}s`; // 기존 100초 기록은 그대로 둔다.
let G = null, el = {}, clock = 0;
const best = () => { try { return Number(localStorage.getItem(KEY)) || 0; } catch { return 0; } };

const CSS = `
#gg .card{width:min(740px,95vw);font-size:clamp(16px,2.55vmin,23px);padding:clamp(17px,4vmin,44px)}
#gg .badge,#out .badge{display:flex;align-items:center;justify-content:center;height:clamp(84px,17vmin,170px);margin-bottom:.55em;background:radial-gradient(ellipse closest-side,#ffde8352,transparent)}
#gg .badge svg,#out .badge svg{height:100%;animation:bob 1.4s ease-in-out infinite alternate}
#gg .badge:before,#gg .badge:after{content:'✦';color:var(--gold);font-size:1.5em;rotate:12deg;text-shadow:-30px -24px #ffefff,20px 35px #8ff6db}
#gg .badge:after{rotate:160deg}
#gg h2{font-size:clamp(28px,5.3vmin,58px);font-weight:950;letter-spacing:-.045em;line-height:1.22;margin:.15em 0 .5em}
#gg p{margin:.8em auto 1.2em;line-height:1.6;color:#e1dcff}#gg p b{color:var(--mint)}
#gg .stats{display:grid;grid-template-columns:repeat(3,1fr);gap:.5em;margin:1em auto;max-width:26em}
#gg .stats span{padding:.6em .15em;background:#170f336e;border-radius:18px;font-size:.87em;font-weight:650;color:#dedafd}
#gg .stats b{display:block;font-size:1.55em;color:var(--gold);font-weight:900}
#gg-go{min-width:45%;margin-right:.4em}
#gg .card.play{width:min(1080px,94vw);padding:clamp(20px,4vmin,46px)}
#gg header,#gg .top{display:flex;align-items:center;justify-content:space-between;font-weight:800}
#gg header{color:#e0dcff;font-size:1.04em}#gg header button{font-size:.78em;padding:.45em 1.1em;border-radius:30px}
#gg .top{font-size:1.3em;margin:.6em 0 .3em;display:grid;grid-template-columns:1fr 1fr 1fr}
#gg-l{display:flex;color:#ff7897;gap:.18em}#gg-l svg{width:1.22em;stroke:#ffbbcf;stroke-width:1.6;fill:currentColor}#gg-l .lost{color:#2a234e;stroke:#9083b7}
#gg-s{color:var(--gold);font-size:1.25em;font-weight:950}#gg-t{justify-self:end;color:var(--mint)}
#gg .bar{height:.55em;border-radius:12px;background:#191431;overflow:hidden}
#gg-bar{display:block;height:100%;border-radius:inherit;background:linear-gradient(90deg,#62dfe5,var(--mint),var(--gold));transform-origin:left;transition:transform .11s linear}
#gg .urgent #gg-bar{background:#ff7793}#gg .urgent #gg-t{color:#ff9eb3}
#gg-clock,#gg-reminder{font-size:.9em;font-weight:750;color:var(--mint)}
#gg-clock:not(:empty){margin-top:.35em}
#gg #gg-clock.warn,#gg #gg-reminder.warn{color:#ff9eb3;font-weight:950}
#gg #gg-confirm{width:min(520px,94vw);margin:auto}
#gg-confirm::backdrop{background:#10092fc9}
#gg-confirm button{margin:.4em .2em}
#gg main{display:grid;grid-template-columns:1.4fr 1fr;align-items:center;gap:3%;margin:clamp(20px,4vmin,42px) 0 6px}
#gg main section{background:#16103266;box-shadow:inset 0 3px 14px #17103055;border:1px solid #ecdfff33;border-radius:26px;height:100%;display:grid;justify-items:center;align-content:center;gap:clamp(8px,2.1vmin,28px)}
#gg-num{color:#c8bffc;font-weight:750;font-size:.95em}#gg-q{font:900 min(5.6vw,10dvh,76px)/1.1 system-ui;letter-spacing:-.04em;white-space:nowrap}
#gg-in{width:4.6em;max-width:80%;font:900 min(4.7vw,8.6dvh,62px) system-ui;text-align:center;padding:.08em .2em;border-radius:.42em;border:3px solid #baa7f7;color:#292042;background:#fff9e7;box-shadow:0 4px #ad90ed;caret-color:#7553cc}
#gg-in:focus{outline:0;border-color:var(--gold);box-shadow:0 4px #d69b4e,0 0 24px #ffcd6733}
#gg-fb{font-size:clamp(15px,2.7vmin,27px);height:1.6em;color:#dbd4f7;font-weight:700}#gg-fb b{display:block;color:var(--mint);animation:pop .24s ease-out}#gg-fb b.miss{color:#ffa5b8}
#gg .pad{display:grid;grid-template-columns:repeat(3,1fr);gap:clamp(10px,1.9vmin,20px)}
#gg .pad button{padding:0;font-size:clamp(24px,4.4vmin,50px);font-weight:880;height:clamp(54px,10.8dvh,108px);border-radius:clamp(14px,2.7vmin,26px)}
#gg .pad button.y{font-size:clamp(18px,3.25vmin,35px)}
@media(max-width:700px) and (min-height:541px){
 #gg .card.play{width:min(490px,96vw);padding:14px 14px 20px}#gg main{grid-template-columns:1fr;gap:14px;margin:12px auto 0}#gg main section{padding:10px 0;gap:7px;border-radius:18px}
 #gg-q{font-size:min(11vw,7.7dvh)}#gg-in{font-size:min(9vw,6.6dvh)}#gg .pad button{height:clamp(40px,8.4dvh,80px)}#gg .top{margin:.4em 0 .25em;font-size:1.05em}#gg .pad{gap:10px}#gg-num{font-size:14px}
}
@media(max-height:540px){
 #gg .badge{display:none}#gg h2{font-size:26px;margin:0}#gg p{margin:.6em 0}#gg .stats{margin:.6em auto}#gg .stats span{padding:4px 0}
 #gg .card.play{padding:10px 14px 14px;width:min(900px,97vw)}#gg header{font-size:15px}#gg .top{font-size:16px;margin:0 0 3px}#gg .bar{height:6px}
 #gg main{margin:10px 0 2px;gap:2%}#gg main section{gap:7px}#gg .pad{gap:9px}#gg .pad button{height:clamp(34px,calc(25dvh - 37px - (var(--top,0px) + var(--bottom,0px)) / 4),75px);font-size:22px}#gg .pad button.y{font-size:16px}
}
@media(max-width:450px) and (max-height:540px){#gg-num{display:none}#gg-fb{font-size:12px}#gg .pad button.y{font-size:13px}#gg .card.play{padding:9px}#gg .pad{gap:7px}}
`;
function show(on) { el.wrap.style.display=on?'grid':'none'; P.lock2=on||!!P.out; }
function stats(rows) {
  return `<div class="stats">${rows.map(([name,val])=>`<span>${name}<b>${val}</b></span>`).join('')}</div>`;
}
function summary(icon,title,rows,text,action) {
  el.card.className='card';
  el.card.innerHTML=`<div class="badge">${icon}</div><h2>${title}</h2>${stats(rows)}<p>${text}</p>
    ${action?`<button class="y" id="gg-go">${action}</button>`:''}<button id="gg-x">닫기</button>`;
  const go=el.card.querySelector('#gg-go'), exit=el.card.querySelector('#gg-x');
  if(go) go.onclick=start;
  exit.onclick=close; (go||exit).focus({preventScroll:true});
}
function open() {
  show(true);
  summary(mathIcon,'19단 곱셈 도전',[['제한 시간',TIME+'초'],['목숨',LIVES+'개'],['최고 기록',best()+'점']],
    `2단부터 19단까지, 맞힐수록 큰 수가 나와요.<br><b>정답을 1개 이상 맞히고 ${TIME}초를 버티면 성공! 성공하면 한 단계 위로, 천국도라면 그대로!</b><br>목숨을 다 쓰면 한 단계 내려가요.<br><small>유배지에서 지면 처음부터 다시 시작해요.</small>`,'도전 시작');
}
function start() {
  el.card.className='card play';
  el.card.innerHTML=`<header><span></span><button data-guide>규칙</button><button id="gg-x">${VS?'기권':'그만하기'}</button></header>
    <div class="top"><span id="gg-l"></span><span id="gg-s"></span><span id="gg-t"></span></div>
    <div class="bar"><i id="gg-bar"></i></div><div id="gg-clock" role="timer"></div><main>
    <section><div id="gg-num"></div><div id="gg-q"></div>
    <input aria-label="곱셈 정답" id="gg-in" inputmode="none" autocomplete="off" maxlength="3" placeholder="?">
    <div id="gg-fb" role="status">숫자를 누르고 확인!</div></section>
    <div class="pad">${[1,2,3,4,5,6,7,8,9,'del',0,'ok'].map(k=>`<button data-k="${k}" ${k==='ok'?'class="y"':k==='del'?'aria-label="한 글자 지우기"':''}>${k==='ok'?'확인':k==='del'?'⌫':k}</button>`).join('')}</div></main>`;
  el.card.querySelector('header span').textContent=VS?.title||'19단 곱셈 도전';
  for(const id of ['l','s','t','bar','q','in','num','fb','x','clock']) el[id]=document.getElementById('gg-'+id);
  el.in.onkeydown=e=>{
    if(e.key==='Enter'){e.preventDefault(); submit();}
    else if(el.in.readOnly && G && !G.wait && !e.ctrlKey && !e.metaKey) {
      if(e.key==='Backspace') el.in.value=el.in.value.slice(0,-1);
      else if(/^\d$/.test(e.key) && el.in.value.length<3) el.in.value+=e.key;
    }
  };
  el.in.oninput=()=>{el.in.value=el.in.value.replace(/\D/g,'').slice(0,3);};
  el.card.querySelector('.pad').onclick=e=>{
    const k=e.target.dataset.k; if(!k||!G||G.wait) return;
    if(k==='ok') submit(); else if(k==='del') el.in.value=el.in.value.slice(0,-1); else if(el.in.value.length<3) el.in.value+=k;
    if(G) el.in.focus({preventScroll:true});
  };
  el.x.onclick=()=>{
    if(VS) askResign();
    else if(playing()){ stopSounds(); finish('이번 도전 기록'); }
  };
  const t0=performance.now();
  G={t0, deadline:t0+TIME*1000, hintAt:t0+HINT_MS, lives:LIVES, score:0, ok:0, streak:0, peak:0, a:0, b:0, wait:false};
  next(); hud(); tick();
  if(!VS) cue('start');
}
function next() {
  const top=Math.min(19,9+Math.floor(G.ok/2));
  let a,b;
  do { a=2+((rnd()*(top-1))|0); b=2+((rnd()*(top-1))|0); } while(a===G.a&&b===G.b);
  if(top>9&&rnd()<.6&&a<11) a=11+((rnd()*(top-10))|0);
  G.a=a; G.b=b; G.wait=false;
  el.num.textContent=`${G.ok+(LIVES-G.lives)+1}번째 문제 · ${G.streak}연속 정답`;
  el.q.textContent=`${a} × ${b} =`;
  el.in.readOnly=matchMedia('(pointer:coarse)').matches; el.in.value='';
  if(!el.confirm.open) el.in.focus({preventScroll:true});
}
function submit() {
  const now=performance.now();
  if(!playing(now)||G.wait||el.confirm.open||el.in.value==='') return;
  const round=G, ans=G.a*G.b, correct=Number(el.in.value)===ans;
  if(correct) {
    G.ok++; G.streak++; G.peak=Math.max(G.streak,G.peak);
    const pts=10+(G.a>9||G.b>9?5:0)+Math.min(G.streak-1,5)*2;
    G.score+=pts;
    el.fb.innerHTML=`<b>✦ 정답! +${pts}점</b>`;
  } else {
    G.lives--; G.streak=0; G.wait=true; el.in.readOnly=true;
    el.fb.innerHTML=`<b class="miss">정답은 ${ans}이에요!</b>`;
  }
  hud();
  G.hintAt=now+HINT_MS;
  if(VS) {
    VS.onSubmit?.(G.score);
    if(G!==round) return; // 제출 직후 상대의 확정 점수를 앞서서 대결이 끝날 수 있다.
    if(!G.lives) return finish('목숨을 다 썼어요',false);
  }
  cue(correct?'hit':'miss');
  tick(now);
  if(correct) return next();
  if(!G.lives) el.x.disabled=true;
  round.feedback=setTimeout(()=>{
    if(G!==round) return;
    if(!G.lives) finish('목숨을 다 썼어요',false);
    else if(playing()) next();
  },900);
}
function hud() {
  el.l.setAttribute('aria-label',`목숨 ${G.lives}개`);
  el.l.innerHTML=Array.from({length:LIVES},(_,i)=>`<svg aria-hidden="true" viewBox="0 0 32 32" class="${i<G.lives?'':'lost'}"><path d="M16 29C11 25 2 18 2 11C2 3 11 1 16 8C21 1 30 3 30 11C30 18 21 25 16 29Z"/></svg>`).join('');
  el.s.textContent=G.score+'점';
}
// 탭 복귀 등으로 시계 갱신이 늦어져도 제출·기권보다 전체 시간 마감을 먼저 판정한다.
function playing(now=performance.now()) {
  if(!G||!G.lives) return false;
  if(now<G.deadline) return true;
  if(!VS&&!G.ok){ cue('lose'); finish('정답이 없어요. 다시 도전해요!'); }
  else finish(`${TIME}초 도전 성공!`,true);
  return false;
}
function hint(a,b) {
  if(b<=3) return `힌트: ${Array(b).fill(a).join(' + ')}처럼 더해 봐요!`;
  const part=b>10?10:b>5?5:2;
  return `힌트: ${a}×${part} + ${a}×${b-part}로 풀어 봐요!`;
}
function tick(now=performance.now()) {
  if(!playing(now)) return;
  const s=(G.deadline-now)/1000, warning=s<=10;
  el.t.textContent=`${Math.ceil(s)}초`; el.bar.style.transform=`scaleX(${s/TIME})`;
  el.card.classList.toggle('urgent',warning);
  const text=warning ? '곧 끝나요! 답을 쓰고 확인을 눌러요.'
    : now>=G.hintAt ? hint(G.a,G.b) : VS ? '시간이 끝나면 점수를 비교해요' : '';
  if(el.clock.textContent!==text) el.clock.textContent=text;
  el.clock.classList.toggle('warn',warning);
  if(VS) {
    const remaining=`남은 시간 ${Math.ceil(s)}초`;
    if(el.reminder.textContent!==remaining) el.reminder.textContent=remaining;
    el.reminder.classList.toggle('warn',warning);
  }
  clearTimeout(clock);
  clock=setTimeout(tick,Math.min(100,G.deadline-now,G.hintAt>now?G.hintAt-now:Infinity));
}
function askResign() {
  if(!VS||!playing()) return;
  if(el.confirm.open) {
    el.confirm.close(); el.in.focus({preventScroll:true});
  } else el.confirm.showModal();
}
function finish(why,win) {
  if(!G) return;
  const g=G;
  if(VS){ const end=VS.onEnd; stopGuguBattle(); end(g.score); return; }
  reset();
  if(typeof win==='boolean') cue(win?'win':'lose');
  const message=typeof win==='boolean'?fate(win):'';
  const rec=g.score>best(); if(rec) try{ localStorage.setItem(KEY,g.score); } catch{}
  summary(icons[win===false?6:8],why,[['점수',g.score+'점'],['정답',g.ok+'개'],['최장 연속',g.peak+'개']],
    `<b>${rec?'✦ 새 최고 기록!':'최고 기록 '+best()+'점'}</b><br>${message}`,P.travel?'':'다시 하기');
}
function reset(){ clearTimeout(clock); clearTimeout(G?.feedback); G=null; }
function close(){
  if(!VS) stopSounds();
  reset();
  if(el.confirm.open) el.confirm.close();
  show(false);
}
export const guguActive = () => !!G;
export function initGugu(busy) {
  const st=document.createElement('style'); st.textContent=CSS; document.head.append(st);
  document.body.insertAdjacentHTML('beforeend',`<div id="gg"><div class="card"></div>
    <dialog class="card" id="gg-confirm" aria-labelledby="gg-warning">
      <h2 id="gg-warning">기권하면 패배해요</h2>
      <p>유배지에서는 게임 아웃이에요.<br>고르는 동안에도 시간은 계속 흘러요.</p>
      <div id="gg-reminder" role="timer"></div>
      <button id="gg-continue" class="y" autofocus>계속하기</button><button id="gg-resign">기권 확정</button>
    </dialog></div>`);
  el.wrap=document.getElementById('gg'); el.card=el.wrap.firstChild;
  el.confirm=document.getElementById('gg-confirm'); el.reminder=document.getElementById('gg-reminder');
  el.confirm.oncancel=e=>{ e.preventDefault(); askResign(); };
  document.getElementById('gg-continue').onclick=askResign;
  document.getElementById('gg-resign').onclick=()=>{
    if(!el.confirm.open||!playing()) return;
    const resign=VS.onResign;
    stopGuguBattle(); resign?.();
  };
  const launch=()=>{ if(!busy()&&!VS) open(); };
  addEventListener('keydown',e=>{
    if(e.code!=='Escape'||el.wrap.style.display!=='grid') return;
    e.preventDefault(); e.stopImmediatePropagation();
    if(e.repeat) return;
    if(VS) askResign();
    else if(!G||playing()) close();
  });
  window.__gugu={open:launch,get:()=>G};
  return launch;
}
