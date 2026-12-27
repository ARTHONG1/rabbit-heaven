import {initialPosition, legalMoves, playMove, status, checkingPieces} from './chess-rules.js';
import {chessScene} from './chess-scene.js';
import {missions, squareName} from './chess-missions.js';
import {cue} from './game-sound.js';

const names={K:'킹',Q:'퀸',B:'비숍',N:'나이트',R:'룩',P:'폰'};
const results={mate:'체크메이트',stalemate:'스테일메이트',material:'기물 부족',repetition:'같은 위치 3회',fifty:'50수 규칙'};
const color=s=>s==='w'?'백':'흑';
const owner=c=>!c?null:c===c.toUpperCase()?'w':'b';
const label=c=>c?color(owner(c))+' '+names[c.toUpperCase()]:'빈칸';
const clock=ms=>{const t=Math.ceil(ms/1000); return Math.floor(t/60)+':'+String(t%60).padStart(2,'0');};
const css=`
#chess{position:fixed;inset:0;z-index:5000;isolation:isolate;display:flex;flex-direction:column;justify-content:space-between;background:#122432;color:#fff4d9;--gold:#ffda86;--mint:#9ff4dc;font-weight:700;letter-spacing:-.025em;user-select:none;font-size:clamp(15px,2.15vmin,21px)}
#chess *{box-sizing:border-box}
#chess [hidden]{display:none!important}
#chess canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:manipulation;outline:none;z-index:-1;cursor:pointer}
#chess :is(header,footer){position:relative;display:flex;justify-content:center;align-items:center;gap:clamp(6px,1.2vw,24px);height:clamp(56px,9dvh,96px);padding:0 max(2vw,env(safe-area-inset-left));background:linear-gradient(#061220aa,transparent);pointer-events:none}
#chess footer{background:linear-gradient(transparent,#061220a8);height:clamp(56px,9dvh,96px)}
#chess button{pointer-events:auto;display:inline-flex;align-items:center;justify-content:center;gap:.4em;border:1px solid #efdcad50;box-shadow:inset 0 1px #fff1,0 4px 8px #00121d47;color:inherit;background:#19313e;border-radius:16px;padding:.55em 1em;cursor:pointer;font:inherit;white-space:nowrap;margin:0;min-height:40px;line-height:1.25;touch-action:manipulation}
#chess button:enabled:hover,#chess button:focus-visible{color:white;border-color:var(--mint);background:#285260}
#chess button:active{transform:translateY(2px)}
#chess button:disabled{opacity:.48;cursor:default}
#chess svg{height:1.22em;width:1.22em;flex:none;color:var(--gold)}
#chess strong{display:flex;gap:.42em;align-items:center;font-weight:900;font-size:1.27em;letter-spacing:-.06em;white-space:nowrap}
#chess strong svg{width:1.48em;height:1.48em}
#chess header span,#chess footer span{display:flex;align-items:center;gap:clamp(5px,.75vw,14px);flex:1;white-space:nowrap}
#chess :is(header,footer) span:last-child{justify-content:flex-end}
#chess .turn{display:flex;align-items:center;justify-content:center;gap:.6em;font-weight:850;white-space:nowrap;line-height:1.15}
#chess .turn::before,#chess .turn::after{content:'';height:1px;width:clamp(20px,6vw,106px);background:linear-gradient(90deg,transparent,#edcb80)}
#chess .turn::after{transform:rotate(180deg)}
#chess i{width:.84em;height:.84em;display:inline-block;border-radius:50%;background:radial-gradient(at 36% 24%,white 12%,#eadaba 68%,#b39169);box-shadow:0 1px 3px #010a1c;border:1px solid #fffa}
#chess [data-side=b] i{background:radial-gradient(at 34% 24%,#718399,#141626 68%)}
#chess em{font-style:normal;font-weight:900;color:var(--gold);font-variant-numeric:tabular-nums}
#chess .urgent{color:#ffa094}
#chess .note{font-weight:700;text-align:center;line-height:1.35;word-break:keep-all;color:#edfffb;text-shadow:0 2px 3px #041923}
#chess .note b{color:var(--mint);margin-right:.6em}
#chess .side{display:flex;align-items:center;gap:.38em;font-variant-numeric:tabular-nums}
#chess .side.active{color:var(--mint)}
#chess dialog{color:#fff6e2;width:min(420px,94vw);max-height:93dvh;overflow:auto;background:linear-gradient(145deg,#274b54,#102337);box-shadow:0 18px 68px #010818ae;border:1px solid #c89d5b;border-radius:28px;padding:22px;text-align:center;font:inherit}
#chess dialog::backdrop{background:#010b1b99}
#chess dialog h2{margin:0 0 13px;font-size:1.3em;color:var(--gold)}
#chess dialog button{margin:4px}
#chess dialog button.lesson{width:100%;margin:4px 0;justify-content:start}
#chess .flat{margin:auto;display:grid;grid-template-columns:repeat(8,1fr);width:min(92vw,100dvh - 180px);aspect-ratio:1}
#chess .flat button{padding:0;font-size:clamp(10px,2.8vmin,19px);min-height:0;background:#20605b;border:0;border-radius:0}
#chess .flat .pale{background:#f4deb3;color:#0a2b38}
#chess .flat .target{box-shadow:inset 0 0 0 3px #ff9325}
@media(max-width:900px),(max-height:530px){#chess button{border-radius:12px;padding:.5em .7em;font-size:14px}#chess .turn::before,#chess .turn::after{display:none}#chess strong{font-size:1.08em}#chess strong svg{width:1.25em}#chess .note{font-size:14px}}
@media(max-width:690px){#chess header,#chess footer{padding:0 10px;gap:6px}#chess button{padding:.5em .65em}#chess button svg{display:none}#chess .note{font-size:13px}#chess strong{font-size:15px}#chess .side{gap:3px;font-size:13px}#chess .turn{gap:5px;font-size:14px}}
@media(max-width:600px) and (orientation:portrait){#chess header,#chess footer{height:86px;padding-inline:14px;align-items:flex-start;padding-top:max(9px,env(safe-area-inset-top))}#chess footer{align-items:flex-end;padding-top:0;padding-bottom:max(9px,env(safe-area-inset-bottom))}#chess .note,#chess .turn{display:flex;align-items:center;justify-content:center;position:absolute;inset:0 4px auto;height:32px;font-size:14px}#chess .turn{inset:auto 4px 0;font-size:16px}#chess .turn::before,#chess .turn::after{display:block;width:14vw}#chess strong{font-size:18px;line-height:40px}#chess button svg{display:block}#chess .side{font-size:15px;min-height:40px}#chess header span:first-child{gap:12px}#chess header span,#chess footer span{flex:auto}}
@media(max-height:460px){#chess header,#chess footer{height:44px}#chess button{min-height:34px}#chess .note{font-size:12px}#chess .turn{font-size:13px}}
@media(min-aspect-ratio:6/5) and (min-width:560px){
  #chess{--side-info:1}
  #chess .turn,#chess .note{position:absolute;left:max(2vw,env(safe-area-inset-left));max-width:calc(47vw - 32dvh);text-align:left}
  #chess .turn{top:100%;gap:.35em}
  #chess .turn::before,#chess .turn::after{display:none}
  #chess .note{bottom:100%}
}
@media(max-width:370px){#chess button svg,#chess .side i{display:none}#chess .note{font-size:12px}}
`;
const icon=d=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const crown=icon('M3 7l5 4 4-8 4 8 5-4-3 10H6Z M6 21h12 M12 12v1');
const library=icon('M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14');
const sideLabel=(s,side)=>`<div class="side" data-side="${s}"><i></i>${color(s)}${side===s?'(나)':''}</div>`;

export function openChess({position=initialPosition(),side='w',looks,lambs,onMove,onExit,solo=false}) {
  const root=document.createElement('section'); root.id='chess'; root.role='dialog';
  root.setAttribute('aria-modal','true'); root.setAttribute('aria-label',solo?'체스 연습':'체스 대결');
  root.innerHTML=`<style>${css}</style><header>
    <span>${solo?`<strong>${crown}체스 연습</strong>`:sideLabel('w',side)+sideLabel('b',side)}</span>
    <div class="turn"><i></i><div aria-live="polite"></div><em></em></div>
    <span><button data-guide>${library}규칙</button><button class="exit">${solo?'나가기':'기권'}</button></span></header>
    <canvas tabindex="0" role="application" aria-describedby="chess-help"></canvas>
    <footer><span><button class="angle">${icon('M2 10l10-5 10 5-10 5z M2 15l10 5 10-5')}<b>위에서 보기</b></button></span>
    <div class="note" id="chess-help" role="status"></div>
    <span>${solo?'<button class="learn">미션</button><button class="reset">새 판</button>':'<em class="last"></em>'}</span></footer>
    <dialog></dialog>`;
  document.body.append(root);
  const get=q=>root.querySelector(q), canvas=get('canvas'), dialog=get('dialog');
  const black=side==='b', turn=get('.turn'), timer=get('.turn em');
  let scene;
  try { scene=chessScene(canvas,black,looks,lambs); } catch(e) {console.warn('체스판 3D 초기화 실패',e);}
  let selected=-1,cursor=-1,last=null,moves=[],steep=false,gameStatus;
  let task=-1,until=0,finished=false,message='',tick;
  const mission=()=>missions[task];
  const interactive=()=>!finished && !gameStatus.result && (solo || side===position.turn);
  const cells=[];
  if(!scene){
    // WebGL 2를 쓸 수 없는 기기에서도 진행 중인 대국을 이어 간다.
    canvas.hidden=true;
    const flat=document.createElement('div'); flat.className='flat'; canvas.after(flat); get('.angle').hidden=true;
    for(let j=0;j<64;j++) {
      const s=black?j^7:j^56;
      const button=document.createElement('button'); flat.append(button);
      if((j%8+Math.floor(j/8))%2===0)button.className='pale';
      cells[s]=button; button.onclick=()=>choose(s);
    }
  }
  const focus=()=> (scene?canvas:cells[black?52:12]).focus({preventScroll:true});
  function say(text) { if(get('.note').textContent!==text)get('.note').textContent=text; }
  function explain() {
    if(message)return say(message);
    const {result,check,winner}=gameStatus;
    if(result)return say(results[result]+' · '+(winner?color(winner)+' 승리':'무승부'));
    if(selected>=0)return say(`${squareName(selected)} ${label(position.board[selected])} · ${moves.length?'갈 곳을 골라요.':'움직일 수 없어요.'}`);
    if(mission())return say(`${task+1}/5 · ${until-performance.now()<=90000?mission().hint:mission().task}`);
    if(check)return say('체크! 왕을 안전하게 지켜요.');
    if(!interactive())return say('상대가 생각하고 있어요.');
    if(!solo)return say('내 말을 고르고, 갈 곳을 눌러요.');
    say(last?`${squareName(last.from)} → ${squareName(last.to)}  ·  ${color(position.turn)} 차례예요.`:`${position.turn==='w'?'흰색':'검은색'} 말을 고르고, 갈 곳을 눌러요.`);
  }
  function paint() {
    const check=gameStatus.check?position.board.indexOf(position.turn==='w'?'K':'k'):-1;
    const goal=finished?-1:mission()?.goal??-1;
    const attackers=check<0?[]:checkingPieces(position);
    scene?.show({position,selected,moves,last,check,attackers,cursor,goal,steep});
    cells.forEach((b,s)=>{
      b.textContent=label(position.board[s])==='빈칸'?squareName(s):label(position.board[s]);
      b.setAttribute('aria-label',squareName(s)+' '+label(position.board[s]));
      b.classList.toggle('target',selected===s||moves.some(m=>m.to===s)||goal===s);
    });
    turn.dataset.side=position.turn;
    get('.turn div').textContent=finished?'미션 종료':gameStatus.result?'대국 종료':
      `${color(position.turn)} 차례${solo?'':interactive()?' · 내 수':' · 상대'}`;
    canvas.setAttribute('aria-label',cursor<0?'체스판 · 방향키와 Enter로 두기':`${squareName(cursor)} ${label(position.board[cursor])}${moves.some(m=>m.to===cursor)?' 이동 가능':''}`);
    explain();
  }
  function replace(next,m){
    position=next; last=m; moves=[]; selected=-1; message='';
    gameStatus=status(position); paint();
    if(!solo) {
      get('.last').textContent=m?`${squareName(m.from)} → ${squareName(m.to)}`:'';
      for(const s of ['w','b']) get(`.side[data-side=${s}]`).classList.toggle('active',s===position.turn);
    }
  }
  function ask(title,choices) {
    dialog.replaceChildren(); const h=document.createElement('h2'); h.textContent=title; dialog.append(h);
    for(const [text,fn,style] of choices) {
      const b=document.createElement('button'); b.textContent=text; b.className=style||'';
      b.onclick=()=>{dialog.close(); focus(); fn?.();}; dialog.append(b);
    }
    dialog.showModal();
  }
  function submit(move) {
    if(!interactive() || (mission() && performance.now()>=until))return;
    if(!solo){onMove(move); return;}
    const next=playMove(position,move); if(!next)return;
    if(mission() && !mission().accepts(move,next)) {
      cue('miss');
      message='다시 해 봐요. '+mission().task; selected=-1; moves=[]; paint(); return;
    }
    replace(next,move);
    if(mission()) {
      try { localStorage.setItem('chess-lesson-'+task,'1'); } catch {}
      finish(true);
    } else cue('move');
  }
  function choose(s) {
    if(!interactive() || s<0)return;
    message='';
    const possible=moves.filter(m=>m.to===s);
    if(possible.length>1)return ask('폰을 바꿀 말을 골라요',possible.map(m=>[names[m.promotion],()=>submit(m)]));
    if(possible.length)return submit(possible[0]);
    if(selected===s)selected=-1;
    else if(owner(position.board[s])===position.turn){selected=s;cue('select');}
    else message=selected<0?`${position.turn==='w'?'흰색':'검은색'} 말을 먼저 골라요.`:'그 칸으로 갈 수 없어요. 표시된 칸을 골라요.';
    moves=selected<0?[]:legalMoves(position).filter(m=>m.from===selected); paint();
  }
  function finish(success){
    finished=true; clearInterval(tick); timer.textContent='';
    cue(success?'hit':'miss');
    message=success?'성공! '+mission().name:'시간이 끝났어요. '+mission().hint;
    get('.reset').textContent=success?'다음':'다시'; paint();
  }
  function start(index) {
    task=index; cursor=-1; finished=false; timer.textContent=''; clearInterval(tick);
    get('.reset').textContent=mission()?'다시':'새 판';
    if(mission()) {
      until=performance.now()+120000; timer.textContent='2:00';
      tick=setInterval(()=>{
        const left=until-performance.now();
        if(left<=0)return finish(false);
        timer.textContent=clock(left); explain();
      },300);
    }
    replace(mission()?.start()??initialPosition(),null);
  }
  if(solo){
    get('.learn').onclick=()=>ask('한 수 미션 · 각 2분',[
      ...missions.map((m,i)=>{
        let done=false; try { done=localStorage.getItem('chess-lesson-'+i)==='1'; } catch {}
        return [`${i+1}. ${m.name}${done?' ✓':''}`,()=>start(i),'lesson'];
      }),['자유 연습',()=>start(-1)],['닫기']]);
    get('.reset').onclick=()=>{
      if(task>=0){
        const next=finished && position.ply ? task+1 : task;
        return start(next<missions.length?next:-1);
      }
      if(!position.ply||gameStatus.result)return start(-1);
      ask('새 판을 시작할까요?',[['계속하기'],['처음부터',()=>start(-1)]]);
    };
  }
  get('.angle').onclick=()=>{steep=!steep;get('.angle b').textContent=steep?'기본 시점':'위에서 보기';paint();focus();};
  get('.exit').onclick=onExit;
  canvas.onclick=e=>{cursor=-1; focus(); choose(scene.pick(e.clientX,e.clientY));};
  root.onkeydown=e=>{
    e.stopPropagation();
    if(dialog.open)return;
    if(e.key==='Escape') {
      e.preventDefault(); if(selected>=0)choose(selected); else onExit(); return;
    }
    if(e.key==='Tab') {
      const list=[...root.querySelectorAll('button,canvas')].filter(b=>b.offsetWidth && !b.disabled);
      const next=list.indexOf(document.activeElement)+(e.shiftKey?-1:1);
      e.preventDefault(); list[(next+list.length)%list.length]?.focus(); return;
    }
    if(e.target!==canvas)return;
    const step={ArrowLeft:-1,ArrowRight:1,ArrowUp:8,ArrowDown:-8}[e.key];
    if(!step && !['Enter',' '].includes(e.key))return;
    e.preventDefault();
    if(cursor<0)cursor=selected>=0?selected:black?52:12;
    else if(step){
      const to=cursor+(black?-step:step);
      if(to>=0 && to<64 && Math.abs(to%8-cursor%8)<=1)cursor=to;
    }
    if(step || !interactive())paint(); else choose(cursor);
  };
  replace(position,null); focus();
  return {
    update(view){
      if(position!==view.position) {
        const advanced=view.position.ply>position.ply;
        if(dialog.open)dialog.close();
        replace(view.position,view.last);
        if(advanced && !view.finished && !gameStatus.result)cue(interactive()?'turn':'move');
      }
      const left=Math.ceil(view.remaining/1000);
      const text=`${left}초`;
      if(timer.textContent!==text) {
        timer.textContent=text; timer.classList.toggle('urgent',left<=10);
        if(interactive() && left===30)say('30초 남았어요. 조금 더 생각해도 괜찮아요.');
        if(interactive() && left<=10)say(dialog.open?'바꿀 말을 골라요.':'곧 시간이 끝나요. 한 수를 두세요.');
      }
    },
    close(){ clearInterval(tick); if(dialog.open)dialog.close(); scene?.close(); root.remove(); }
  };
}
