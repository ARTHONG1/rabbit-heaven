import {drawBoard,pickPoint} from './baduk-board.js';
import {newBoard,attempt,score,scoreText,KOMI} from './baduk-rules.js';
import {cue} from './game-sound.js';

const css=`
#baduk{position:fixed;inset:0;z-index:5000;overflow:auto;background:radial-gradient(ellipse at 25% 15%,#255455,transparent 68%),radial-gradient(circle at 98% 90%,#393556,transparent 43%),#0b1d2c;color:#fff4d9;font:700 clamp(14px,1.6vw,18px)/1.4 system-ui,sans-serif;letter-spacing:-.03em;word-break:keep-all;--mint:#9df1d9;--gold:#ffda91;--gap:clamp(10px,2vmin,22px);--rail:clamp(295px,28vw,390px)}
#baduk *{box-sizing:border-box}
#baduk [hidden]{display:none!important}
#baduk .studio{min-height:100%;display:flex;align-items:center;justify-content:center;gap:clamp(14px,3.4vw,56px);padding:var(--gap) max(var(--gap),env(safe-area-inset-left),env(safe-area-inset-right))}
#baduk .goban{flex:none;width:min(calc(94vw - var(--rail) - 64px),94dvh,1040px);border-radius:3%;box-shadow:0 1.6vmin 2vmin #01091a80,0 3vmin 9vmin #02081875}
#baduk canvas{position:static;display:block;width:100%;height:auto;aspect-ratio:1;touch-action:manipulation;cursor:crosshair;border-radius:2%;outline-offset:3px}
#baduk .panel{width:var(--rail);display:grid;gap:var(--gap)}
#baduk .bar,#baduk .row{display:flex;align-items:center;gap:8px}
#baduk .bar{justify-content:space-between}
#baduk .row>*{flex:1;min-width:0}
#baduk strong{display:flex;align-items:center;gap:9px;font-size:1.5em;letter-spacing:-.05em}
#baduk strong:before{content:'';width:.98em;height:.98em;border-radius:100%;background:radial-gradient(circle at 70% 25%,#fffed5,#f5b655);box-shadow:0 0 22px #ffd88369}
#baduk button{font:inherit;cursor:pointer;letter-spacing:inherit;color:inherit;border:1px solid #fff3;background:#274653;border-radius:13px;padding:8px 12px;min-height:42px;box-shadow:inset 0 1px #ffffff0d,0 3px 5px #07192155;white-space:nowrap;touch-action:manipulation}
#baduk button:disabled{opacity:.48;cursor:default}
#baduk button:enabled:hover{filter:brightness(1.17)}
#baduk :focus-visible{outline:3px solid var(--gold)}
#baduk button:enabled:active{transform:translateY(2px)}
#baduk .action,#baduk [aria-pressed=true]{background:var(--mint);color:#073e41;border-color:#ccffed;font-weight:900}
#baduk .action{flex:1.4;font-size:1.1em;min-height:50px}
#baduk .player{border:1px solid #ffffff25;background:#07192488;display:grid;gap:5px;padding:13px;border-radius:16px}
#baduk .player.active{border-color:var(--gold);background:#ffe8a913}
#baduk .player b{display:flex;gap:8px;align-items:center;font-size:1.1em}
#baduk .player b:before{content:'';width:1.4em;height:1.4em;border-radius:50%;background:radial-gradient(at 32% 22%,#77828b,#192334 38%,#03060c 75%);box-shadow:0 3px 5px #0007}
#baduk .player+.player b:before{background:radial-gradient(at 32% 22%,white 13%,#fff8ef 47%,#a4978c)}
#baduk small{color:#d0dedf;font-size:.86em}
#baduk .notice{font-size:1.32em;font-weight:900;color:var(--gold)}
#baduk .clock{color:var(--mint);font-variant-numeric:tabular-nums}
#baduk .clock.urgent{color:#ffa79a}
#baduk .tip{min-height:2.8em;margin-top:.4em;color:#e0f1f3;font-weight:600}
#baduk .tools{border-top:1px solid #ffffff26;padding-top:var(--gap);display:grid;gap:10px}
#baduk .tools button{font-size:.91em;padding:6px 4px}
#baduk dialog{background:#163443;color:#fff2ce;max-width:min(92vw,440px);border:1px solid #efc98788;border-radius:20px;padding:22px;line-height:1.6}
#baduk dialog::backdrop{background:#02101ace}
#baduk dialog p{white-space:pre-line;margin:0 0 20px}
@media(max-height:570px) and (orientation:landscape){#baduk{--gap:7px;font-size:14px;--rail:clamp(265px,40vw,340px)}#baduk .player{padding:6px 10px;gap:0}#baduk button,#baduk .action{min-height:34px;padding:5px 9px}#baduk .tools{gap:6px}#baduk .tip{margin:0}#baduk .tools button{padding:3px}}
@media(orientation:portrait),(max-width:670px) and (min-height:500px){
 #baduk{--gap:clamp(7px,1.2dvh,14px);font-size:clamp(14px,3.7vw,18px)}
 #baduk .studio{flex-direction:column;gap:var(--gap);padding-block:max(var(--gap),env(safe-area-inset-top)) max(var(--gap),env(safe-area-inset-bottom))}
 #baduk .panel{display:contents}
 #baduk .panel>*{width:min(100%,680px)}
 #baduk .head{order:-2}#baduk .players{order:-1}
 #baduk .goban{width:min(100%,max(290px,calc(100dvh - 378px)),720px)}
 #baduk .player{padding:7px 10px;display:flex;align-items:center;justify-content:space-between}
 #baduk button{padding:6px 10px;min-height:38px}#baduk .action{min-height:44px}
 #baduk .tip{margin:0;min-height:2.8em}#baduk .tools{gap:6px;padding:0;border:0}
}
@media(orientation:portrait) and (max-height:650px){
 #baduk{--gap:5px;font-size:14px}
 #baduk .goban{width:min(100%,max(245px,calc(100dvh - 304px)))}
 #baduk .tools{display:flex;gap:5px}#baduk .tools .row{gap:4px;flex:2}#baduk .tools .row:first-child{flex:3}
 #baduk .tools button{font-size:13px;padding:5px 1px}
 #baduk .player{padding-block:4px}
}
`;
const color=i=>i===1?'흑':'백';
const coord=(i,n)=>'ABCDEFGHJKLMNOPQRST'[i%n]+(n-Math.floor(i/n));
export function openBaduk({solo,onExit,onMove,side,position=newBoard()}) {
  const root=document.createElement('div'); root.id='baduk';
  root.setAttribute('role','dialog'); root.setAttribute('aria-modal','true'); root.setAttribute('aria-label',solo?'바둑 연습':'바둑 대결');
  root.innerHTML=`<style>${css}</style><div class="studio">
    <div class="goban"><canvas tabindex="0" aria-describedby="baduk-tip"></canvas></div>
    <div class="panel"><div class="bar head"><strong>바둑${solo?' 연습':''}</strong><div class="bar"><button class="help">규칙</button><button class="exit">${solo?'나가기':'기권'}</button></div></div>
    <div class="row players">${[1,2].map(i=>`<div class="player"><b>${color(i)}${side===i?' · 나':''}</b><small></small></div>`).join('')}</div>
    <div><div class="bar"><small class="info"></small><span class="clock"></span></div><div aria-live="polite"><div class="notice"></div><div class="tip" id="baduk-tip"></div></div></div>
    <div class="row actions"><button class="action"></button><button class="pass"></button></div>
    <div class="tools" ${solo?'':'hidden'}><div class="row">${[9,13,19].map(n=>`<button data-size="${n}">${n}줄</button>`).join('')}</div>
    <div class="row"><button class="undo">무르기</button><button class="reset">새 판</button></div></div>
    </div></div><dialog><p></p><div class="row"><button class="back">돌아가기</button><button class="ok action">확인</button></div></dialog>`;
  document.body.append(root);
  const get=s=>root.querySelector(s), canvas=get('canvas'),dialog=get('dialog'),timer=get('.clock');
  const action=get('.actions .action'),pass=get('.pass'),tip=get('.tip'),undo=get('.undo');
  const stack=[],sizes=[...root.querySelectorAll('[data-size]')];
  let selected=-1,cursor=-1,totals,settling=false;
  const active=()=>!position.result && !settling && (solo || position.turn===side);
  const review=()=>position.passes===2 && position.result!=='empty';
  const focus=()=>canvas.focus({preventScroll:true});
  function paint() {
    const {size,board,last,dead,turn}=position;
    const point=cursor<0?'':`, ${coord(cursor,size)} ${board[cursor]?color(board[cursor])+'돌':'빈 점'}`;
    canvas.setAttribute('aria-label',`${size}줄 바둑판${point}. 방향키로 이동, 엔터로 선택하고 다시 엔터로 착수`);
    drawBoard(canvas,{size,board,last:review()?-1:last,dead,turn,cursor,selected,owners:totals?.owners});
  }
  function refresh(message='') {
    const {size,turn,stones,captures,result,approved,passes,last}=position;
    const counting=review();
    totals=counting?score(position):null;
    root.querySelectorAll('.player').forEach((box,i)=>{
      box.classList.toggle('active',!result && turn===i+1);
      box.querySelector('small').textContent=totals?`${i?totals.white:totals.black}점`:`잡은 돌 ${captures[i+1]}`;
    });
    get('.info').textContent=`${size}줄 · ${stones}수 · 백 덤 ${KOMI}점`;
    if (solo) timer.textContent='번갈아 두기';
    get('.notice').textContent=result?(result==='empty'?'무효 대국':`${color(totals.winner)} ${totals.margin}점 승`):
      `${color(turn)} 차례${solo?'':active()?' · 내 차례':' · 상대 차례'}${counting?' · 계가':''}`;
    tip.textContent=message || (result==='empty'?'두 색 모두 한 번 이상 돌을 놓아야 해요.':
      result?scoreText(position):counting?(approved?'한 명이 확정했어요. ':'')+'죽은 돌을 표시하거나 점수를 확정해요.':
      selected>=0?`${coord(selected,size)} 선택 · 착수를 누르면 돌을 놓아요.`:
      passes?'한 수 쉬었어요. 한 번 더 쉬면 점수를 세요.':
      !active()?'상대가 둘 곳을 생각하고 있어요.':`${last>=0?'마지막 수 '+coord(last,size)+' · ':''}점을 고르고 착수를 눌러요.`);
    action.textContent=counting?'점수 확정':selected<0?'착수':`${coord(selected,size)} 착수`;
    pass.textContent=counting?'대국 재개':'한 수 쉬기';
    action.disabled=!active() || (!counting && selected<0); pass.disabled=!active();
    get('.actions').hidden=!!result; undo.disabled=!stack.length;
    for (const b of sizes) b.setAttribute('aria-pressed',String(+b.dataset.size===size));
    paint();
  }
  function replace(next,finished=false) {
    if (dialog.open) dialog.close();
    if (next.ply>position.ply && !finished && !next.result) {
      if (!solo && next.turn===side) cue('turn');
      else cue(next.stones>position.stones?'move':'select');
    }
    const gained=next.captures[position.turn]-position.captures[position.turn];
    position=next; cursor=selected=-1;
    refresh(gained>0?`${color(3-next.turn)}이 돌 ${gained}개를 잡았어요!`:'');
  }
  function submit(move) {
    if (!active()) return;
    const next=attempt(position,move);
    if (next.error) return refresh(next.error);
    if (solo) { stack.push(position); replace(next.position); }
    else onMove(move);
    focus();
  }
  function choose(i) {
    if (i<0 || !active()) return;
    if (review()) return submit({type:'mark',at:i});
    const {error}=attempt(position,{type:'place',at:i});
    if (!error && i!==selected) cue('select');
    selected=error?-1:i; refresh(error);
  }
  function explain(text,yes) {
    get('dialog p').textContent=text;
    get('.back').hidden=!yes;
    dialog.setAttribute('aria-label',yes?'새 판 확인':'바둑 규칙');
    get('.ok').onclick=()=>{dialog.close(); yes?.(); focus();};
    dialog.showModal();
  }
  function start(size) {
    const reset=()=>{stack.length=0;replace(newBoard(size));focus();};
    if (position.ply && !position.result) explain(`${size}줄 새 판을 시작할까요? 지금 판은 사라져요.`,reset);
    else reset();
  }
  get('.help').onclick=()=>explain(`흑부터 한 수씩 번갈아 둬요. 상하좌우로 연결된 상대 돌의 마지막 빈자리를 막으면 그 돌을 잡아요. 자충수와 이전 판 모양의 반복은 금지예요.\n\n둘 다 한 수 쉬면 계가를 시작해요. 죽은 돌을 누르면 한 덩어리씩 × 표시가 바뀌고 차례가 넘어가요. 의견이 다르면 대국을 재개해요. 두 사람이 연속으로 점수를 확정하면 끝나요.\n\n살아 있는 돌과 한 색만 둘러싼 빈 점(■)을 더해요. 잡은 돌은 따로 더하지 않아요. 백은 덤 ${KOMI}점을 받아요.${solo?'':'\n\n규칙을 보는 중에도 한 수 90초 시계가 흘러요.'}`);
  get('.back').onclick=()=>dialog.close(); get('.exit').onclick=onExit;
  action.onclick=()=>submit(review()?{type:'accept'}:{type:'place',at:selected});
  pass.onclick=()=>submit({type:review()?'resume':'pass'});
  if (solo) {
    undo.onclick=()=>{ if (stack.length) replace(stack.pop()); focus(); };
    get('.reset').onclick=()=>start(position.size);
    for (const b of sizes) b.onclick=()=>{if (+b.dataset.size!==position.size) start(+b.dataset.size);};
  }
  canvas.onclick=e=>{cursor=-1; focus(); choose(pickPoint(canvas,position.size,e.clientX,e.clientY));};
  root.onkeydown=e=>{
    e.stopPropagation();
    if (dialog.open) return;
    if (e.key==='Escape') {
      e.preventDefault(); if (selected<0) return onExit(); selected=cursor=-1;refresh();return;
    }
    if (e.key==='Tab') {
      const list=[...root.querySelectorAll('canvas,button:enabled')].filter(b=>b.offsetWidth);
      const i=list.indexOf(document.activeElement)+(e.shiftKey?-1:1);
      e.preventDefault(); list[(i+list.length)%list.length].focus(); return;
    }
    if (e.target!==canvas) return;
    const n=position.size, step={ArrowLeft:-1,ArrowRight:1,ArrowUp:-n,ArrowDown:n}[e.key];
    if (!step && !['Enter',' '].includes(e.key)) return;
    e.preventDefault();
    if (cursor<0) cursor=selected>=0?selected:Math.floor(n*n/2);
    else if (step) {
      const j=cursor+step;
      if (j>=0 && j<n*n && Math.abs(j%n-cursor%n)<=1) cursor=j;
    }
    if (step) paint(); else if (selected===cursor) action.click(); else choose(cursor);
  };
  const observer=new ResizeObserver(paint); observer.observe(canvas); refresh(); focus();
  return {
    update(view) {
      if (position!==view.position) replace(view.position,view.finished);
      if (view.finished && !settling) {settling=true;refresh('상대와 결과를 확인하고 있어요.');}
      const left=Math.ceil(view.remaining/1000);
      if (timer.textContent!==`${left}초`) {timer.textContent=`${left}초`;timer.classList.toggle('urgent',left<=10);}
    },
    close(){observer.disconnect();if(dialog.open)dialog.close();root.remove();}
  };
}
