import { icons, titles } from './expression-art.js';
import { playExpression, EXPRESS_MS, PAUSE_MS, preferences } from './signals.js';

const css = `
#ex-dock,#ex-menu{position:fixed;font:600 14px system-ui,sans-serif;color:#fff8ea}
#ex-dock{left:14px;top:55px;display:flex;gap:6px;z-index:3}
#ex-dock[hidden],#ex-menu[hidden]{display:none}
#ex-dock button,#ex-menu button{font:inherit;display:flex;align-items:center;justify-content:center;gap:5px;color:inherit;cursor:pointer;touch-action:manipulation;border:1px solid #ffffff38;border-radius:30px;padding:7px 11px;background:#1e1b32eb;box-shadow:0 3px 8px #11092138}
#ex-dock svg{width:27px;height:27px}
#ex-dock kbd,#ex-menu kbd{font:700 13px system-ui;color:#ffdf96}
#ex-menu{inset:0;display:grid;place-items:center;background:#0d0a1d7a;z-index:7;overflow:auto}
#ex-menu section{display:grid;justify-items:center;gap:10px;padding:14px 8px;--ring:min(418px,94vw,calc(100dvh - 155px));--accent:#ffda88}
#ex-menu[data-page="1"] section{--accent:#91efda}
#ex-menu header{display:flex;gap:6px}
#ex-menu [aria-pressed=true],#ex-menu button:hover,#ex-dock button:hover{background:var(--accent,#ffda88);color:#262037;border-color:white}
#ex-menu button:focus-visible,#ex-dock button:focus-visible{outline:3px solid white;outline-offset:2px}
#ex-ring{position:relative;width:var(--ring);height:var(--ring);border-radius:50%;background:radial-gradient(circle,#1b1831ed 0 29%,#433766ed 30%,#221d39f7 60%,#171628e6 70%);box-shadow:inset 0 0 0 2px #fff3,0 12px 50px #0a051c66}
#ex-ring .ex-pick{position:absolute;transform:translate(-50%,-50%);width:29%;aspect-ratio:1;flex-direction:column;background:#ffffff0d;gap:2px;padding:0;border-radius:50%;font-size:clamp(11px,3.7vw,14px);transition:background .15s,scale .15s}
#ex-ring .ex-pick:is(:hover,:focus-visible){background:var(--accent);color:#1c152a}
#ex-ring svg{width:54%;height:54%;filter:drop-shadow(0 3px 1px #0002)}
#ex-ring kbd{position:absolute;left:1%;top:5%;background:#211b32;border:1px solid #ffffff40;border-radius:50%;width:21px;line-height:21px}
#ex-center{position:absolute;inset:31%;display:grid;place-content:center;justify-items:center;gap:5px;text-align:center;font-size:clamp(11px,3vw,14px)}
#ex-center b{color:var(--accent);font-size:1.2em}
#ex-center button{font-size:12px;padding:4px 10px}
#ex-menu label,#ex-note{border-radius:24px;background:#18162def;padding:8px 14px;display:flex;align-items:center;gap:6px;cursor:pointer}
#ex-menu input{width:18px;height:18px;accent-color:#71dece}
#ex-note{position:fixed;left:50%;transform:translateX(-50%);top:16%;z-index:7;pointer-events:none;white-space:nowrap;color:#ffe1a4}
#ex-note:empty{display:none}
.ex-bubble{position:absolute;bottom:calc(100% + 7px);left:50%;margin-left:-26px;width:52px;height:52px;box-sizing:border-box;padding:4px;border:2px solid #665276;border-radius:46% 46% 46% 12%;background:#fff9ed;box-shadow:0 4px 9px #120e2a55;animation:ex-pop .22s ease-out}
.ex-bubble svg{width:100%;height:100%}
@keyframes ex-pop{0%{transform:scale(.5) translateY(20px)}75%{transform:scale(1.1)}}
@media(prefers-reduced-motion:reduce){.ex-bubble{animation:none}}
@media(max-width:600px){#ex-dock{left:6px;gap:3px;top:48px}#ex-dock button{font-size:12px;padding:4px 7px}#ex-dock svg{width:23px;height:23px}}
@media(max-height:480px),(max-width:345px){#ex-menu section{--ring:min(95vw,400px);padding:6px 0;gap:6px}#ex-ring{display:grid;grid-template-columns:repeat(3,1fr);border-radius:24px;height:auto;gap:4px;padding:4px;box-sizing:border-box}#ex-ring .ex-pick{position:relative;inset:auto!important;transform:none;width:100%;aspect-ratio:1.45;border-radius:18px;font-size:11px}#ex-ring svg{height:36px}#ex-center{position:static;grid-column:1/-1;display:flex;align-items:center;justify-content:center;gap:10px}#ex-center b{display:none}}
`;

export function initExpressions(player, blocked, publish) {
  const style = document.createElement('style'); style.textContent = css; document.head.append(style);
  const tabs = '<button data-mode="0"><kbd>Z</kbd> 이모티콘</button><button data-mode="1"><kbd>X</kbd> 동작</button>';
  document.body.insertAdjacentHTML('beforeend', `<div id="ex-dock" hidden>${tabs}</div>
    <div id="ex-menu" role="dialog" aria-modal="true" aria-label="토끼 표현 고르기" hidden>
      <section><header>${tabs}</header><div id="ex-ring">
        <div id="ex-center"><b></b><span>클릭 또는 1~6</span><button>닫기 · Esc</button></div>
      </div><label><input type="checkbox">친구의 표현 숨기기</label></section>
    </div><div id="ex-note" role="status"></div>`);
  const $ = id => document.getElementById(id);
  const dock=$('ex-dock'), menu=$('ex-menu'), ring=$('ex-ring'), note=$('ex-note');
  const mute=menu.querySelector('input');
  const prompt=menu.querySelector('#ex-center span');
  let remaining=-1;
  const tabsUI = menu.querySelectorAll('[data-mode]');
  const picks=[];
  let page=-1, lastFocus, toastTimer;
  const key='rabbit-hide-expressions';
  try { preferences.hidden=localStorage.getItem(key)==='1'; } catch {}
  mute.checked=preferences.hidden;
  mute.onchange=()=>{
    preferences.hidden=mute.checked;
    try { localStorage.setItem(key,mute.checked?'1':'0'); } catch {}
  };
  function close() {
    if (page===-1) return;
    menu.hidden=true; page=-1; player.choosing=false; note.textContent='';
    if (lastFocus && !blocked()) lastFocus.focus({preventScroll:true});
  }
  function open(n) {
    if (blocked()) return;
    if (page===-1) lastFocus=document.activeElement;
    page=n; menu.dataset.page=n; menu.hidden=false; player.choosing=true;
    menu.querySelector('b').textContent=n?'동작':'이모티콘';
    tabsUI.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===n)));
    picks.forEach((b,i)=>{
      const idx=n*6+i;
      b.innerHTML=`<kbd>${i+1}</kbd>${icons[idx]}<span>${titles[idx]}</span>`;
    });
    picks[0].focus({preventScroll:true});
  }
  function choose(i) {
    if (page===-1 || blocked()) return close();
    const id=page*6+i+1, now=performance.now();
    if (!playExpression(player,id,now)) {
      note.textContent=`${Math.ceil((player.exAt+PAUSE_MS-now)/1000)}초 후에 다시 골라요`;
      clearTimeout(toastTimer); toastTimer=setTimeout(()=>note.textContent='',850); return;
    }
    close(); publish(id);
  }
  for(let i=0;i<6;i++) {
    const b=document.createElement('button'), a=i*Math.PI/3;
    b.className='ex-pick'; b.style.left=`${50+34*Math.sin(a)}%`; b.style.top=`${50-34*Math.cos(a)}%`;
    b.onclick=()=>choose(i); ring.append(b); picks.push(b);
  }
  dock.querySelectorAll('button').forEach((b,i)=>{b.insertAdjacentHTML('afterbegin',icons[i*6]); b.onclick=()=>open(i);});
  tabsUI.forEach((b,i)=>b.onclick=()=>open(i));
  menu.querySelector('#ex-center button').onclick=close;
  menu.onclick=e=>{if(e.target===menu) close();};
  addEventListener('blur',close);
  addEventListener('keydown',e=>{
    if (blocked() || e.isComposing || e.altKey || e.ctrlKey || e.metaKey || e.target.matches?.('textarea,input:not([type=checkbox]),[contenteditable=true]')) return;
    const n=e.code==='KeyZ'?0:e.code==='KeyX'?1:-1;
    if (page<0 && n<0) return;
    e.stopImmediatePropagation();
    if(e.code==='Tab') {
      e.preventDefault(); const focusables=[...menu.querySelectorAll('button,input')];
      focusables[(focusables.indexOf(document.activeElement)+(e.shiftKey?-1:1)+focusables.length)%focusables.length].focus(); return;
    }
    if(e.code==='Enter'||e.code==='Space') { if(e.repeat) e.preventDefault(); return; }
    e.preventDefault(); if(e.repeat) return;
    if(n>=0) return page===n ? close() : open(n);
    if(e.code==='Escape') return close();
    if(/^(Digit|Numpad)[1-6]$/.test(e.code)) return choose(Number(e.code.slice(-1))-1);
    if(e.code.startsWith('Arrow')) picks[(picks.indexOf(document.activeElement)+(['ArrowUp','ArrowLeft'].includes(e.code)?5:1))%6].focus();
  },true);
  return now=>{
    const off=!!blocked();
    if(off && page!==-1) close();
    if(dock.hidden!==off) dock.hidden=off;
    if (page!==-1) {
      const seconds=Math.max(0,Math.ceil((player.exAt+PAUSE_MS-now)/1000));
      if (seconds!==remaining) {
        remaining=seconds; prompt.textContent=seconds?`${seconds}초 뒤에 가능`:'클릭 또는 1~6';
      }
    }
    if(off || now-player.exAt>=EXPRESS_MS) player.ex=0;
  };
}
