import {area,move,N} from './prism-rules.js';
import {scene} from './prism-scene.js';
import {kingdomText} from './kingdom-game.js';
import {cue} from './game-sound.js';

const css=`
#kingdom{position:fixed;inset:0;z-index:5000;height:100vh;height:100dvh;display:grid;grid-template-rows:auto minmax(0,1fr) auto;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);box-sizing:border-box;color:#f4f4ee;background:#0e1c27;font:500 15px system-ui,sans-serif;letter-spacing:-.025em;word-break:keep-all}
#kingdom *{box-sizing:border-box}
#kingdom :is(header,footer,nav,.scores,h1,output,.score,.turn){display:flex;align-items:center;gap:10px;white-space:nowrap}
#kingdom :is(header,footer){padding:12px clamp(16px,3vw,54px);justify-content:space-between;border-bottom:1px solid #efcf9d4a;background:#10212d}
#kingdom h1{margin:0;font:700 23px serif;letter-spacing:.05em;color:#ffe3ad}
#kingdom h1:before{content:'';width:1em;height:1em;background:currentColor;clip-path:polygon(0 0,25% 0,25% 22%,39% 22%,39% 0,61% 0,61% 22%,75% 22%,75% 0,100% 0,100% 40%,90% 45%,96% 100%,61% 100%,61% 69%,39% 69%,39% 100%,4% 100%,10% 45%,0 40%)}
#kingdom button{cursor:pointer;background:#1b3343;color:#f4f6f7;font:600 14px system-ui,sans-serif;min-height:42px;border:1px solid #ffffff29;border-radius:10px;padding:0 15px;touch-action:manipulation}
#kingdom button:enabled:hover{border-color:#ffdd94}
#kingdom button:disabled{opacity:.45;cursor:default}
#kingdom button:focus-visible{outline:3px solid #ffd285;outline-offset:2px}
#kingdom button[aria-pressed=true],#kingdom .pass{background:#efd4a3;color:#2e261b}
#kingdom .score{font-size:14px;gap:7px;color:#bcd4e3}
#kingdom .score b{font-size:18px;color:white;font-variant-numeric:tabular-nums}
#kingdom .score:before,#kingdom output:before{content:'';display:inline-block;width:14px;height:14px;background:linear-gradient(145deg,#92e6ff,#196ddd 60%,#083477);border:1px solid #a1ddff;transform:rotate(45deg);border-radius:3px}
#kingdom .score:last-child:before,#kingdom output.orange:before{background:linear-gradient(145deg,#ffe5a6,#ff821d 60%,#ad3911);border-color:#ffc477;border-radius:50%}
#kingdom .count{padding:0 15px;color:#f1d6a1;font-size:13px}
#kingdom section{position:relative;overflow:hidden}
#kingdom canvas{width:100%;height:100%;display:block}
#kingdom .cells{display:grid;position:absolute;grid-template:repeat(9,1fr)/repeat(9,1fr);left:50%;top:50%;transform:translate(-50%,-50%)}
#kingdom .cells button{background:transparent;border:none;min-width:0;min-height:0;padding:0;border-radius:8%;opacity:1}
#kingdom .cells button:focus-visible{outline:3px solid #126d88;outline-offset:-3px}
@media(hover:hover){#kingdom .cells button:enabled:hover{box-shadow:inset 0 0 0 2px #11557e7a;background:#2179cb1a}}
#kingdom .cells button.enemy:enabled{cursor:not-allowed}
#kingdom .cells button.enemy:enabled:hover{background:#9e28221c;box-shadow:inset 0 0 0 2px #9e282269}
#kingdom .flat{background:#ede8dd;box-shadow:0 0 0 4px #a79b88}
#kingdom .flat button{border:1px solid #a79b88;display:grid;place-items:center;position:relative}
#kingdom .flat button:before{content:'';position:absolute;inset:15%;border-radius:18%}
#kingdom .flat [data-piece="1"]:before{background:#2867be}
#kingdom .flat [data-piece="2"]:before{background:#ee7110}
#kingdom .flat [data-piece="3"]:before{background:white;border:1px solid #8d98a2}
#kingdom .flat .last:before{outline:2px solid white;outline-offset:-4px}
#kingdom .flat .captured:before{border:3px solid #bb4242;border-radius:50%}
#kingdom .flat [data-owner="1"]:after,#kingdom .flat [data-owner="2"]:after{content:'';position:absolute;inset:39%;border-radius:50%;background:#2867be}
#kingdom .flat [data-owner="2"]:after{background:#ee7110}
#kingdom footer{border-top:1px solid #efcf9d4a;border-bottom:0}
#kingdom output{font-weight:700;font-size:17px}
#kingdom .clock{font-variant-numeric:tabular-nums;color:#ffdb9e}
#kingdom .urgent{color:#ff9d91}
#kingdom .message{font-size:14px;color:#cee0e6;text-align:center;white-space:normal}
#kingdom dialog{background:#142c3b;color:#f3f5f6;border:1px solid #ebca95a6;border-radius:18px;padding:22px;max-width:min(420px,94vw);line-height:1.65}
#kingdom dialog::backdrop{background:#08101aba;backdrop-filter:blur(5px)}
#kingdom h2{margin:0;color:#ffe2ac;font-size:21px}
#kingdom dialog nav{justify-content:flex-end}
@media(max-width:850px),(max-height:500px){
 #kingdom :is(header,footer){padding:8px 12px}#kingdom h1{font-size:18px}#kingdom nav{gap:6px}#kingdom button{font-size:13px;padding:0 10px}#kingdom .scores{gap:8px}#kingdom .score{font-size:13px;gap:5px}#kingdom .count{padding:0 4px}#kingdom .message{font-size:13px}#kingdom output{font-size:14px}
}
@media(max-width:720px) and (orientation:portrait),(max-width:540px){
 #kingdom :is(header,footer){flex-wrap:wrap;gap:8px}#kingdom .scores,#kingdom .message{order:3;width:100%;justify-content:center}#kingdom .scores{gap:18px}#kingdom .message{min-height:20px}#kingdom .score b{font-size:16px}
}
@media(max-width:370px),(max-height:500px){
 #kingdom button{font-size:12px;padding:0 7px;min-height:34px}#kingdom .scores{gap:10px}#kingdom output{font-size:13px;gap:7px}#kingdom h1{font-size:15px;gap:5px}#kingdom :is(header,footer){padding:4px 8px;gap:6px}#kingdom .message{font-size:12px}#kingdom .count{padding:0}#kingdom .score b{font-size:14px}
}
@media(max-width:720px) and (orientation:landscape){
 #kingdom .score:before,#kingdom h1:before{display:none}#kingdom .score{font-size:11px}#kingdom :is(header,footer){padding-inline:5px}#kingdom .scores{gap:4px}
}`;
const names=['빈칸','파랑','주황','중립 성'];
export function openKingdom({onExit,looks,lambs,onMove,side,position}){
  const root=document.createElement('div');root.id='kingdom';
  root.innerHTML=`<style>${css}</style>
    <header><h1>그레이트 킹덤</h1>
      <div class="scores">${[1,2].map(i=>`<span class="score">${names[i]}${side===i?'(나)':''} 영토 <b></b></span>`).join('<span class="count"></span>')}</div>
      <nav><button class="angle" aria-pressed="false">위에서 보기</button><button class="help">규칙</button></nav></header>
    <section aria-label="그레이트 킹덤 대국판"><canvas aria-hidden="true"></canvas><div class="cells" role="group" aria-label="9×9 대국판"></div></section>
    <footer><div class="turn"><output></output><b class="clock">90초</b></div><span class="message" role="status"></span>
      <nav><button class="exit">기권</button><button class="pass">패스</button></nav></footer>
    <dialog aria-labelledby="kingdom-title"><h2 id="kingdom-title">그레이트 킹덤</h2>
      <p>파랑부터 한 수에 90초씩, 빈칸에 성 하나를 놓거나 패스해요. 각자 성 40개로 시작해요. 흰 고리는 마지막 수예요.</p>
      <p>상하좌우로 이어진 같은 색 성은 한 무리예요. 상대 성이나 무리 옆의 마지막 빈칸을 막으면 즉시 이겨요. 동시에 갇히면 방금 놓은 쪽이 이겨요. 내 성만 갇히는 수는 둘 수 없어요.</p>
      <p>한 색이 상하좌우로 둘러싼 빈 땅에는 색 점이 찍혀요. 흰 중립 성과 판 가장자리도 벽이 되지만 네 변을 모두 쓰거나 상대 성이 안에 있으면 영토가 아니에요. 중립 성 자체도 둘러싸면 한 칸이에요. 완성된 상대 영토에는 놓을 수 없어요.</p>
      <p>연달아 패스하면 일반 성을 빼고 영토만 세요. 파랑이 3칸 이상 앞서면 파랑 승리, 아니면 주황 승리예요. 어느 한쪽이라도 성을 놓지 않았다면 승패 없이 끝나요.</p>
      <nav><button>닫기</button></nav></dialog>`;
  document.body.append(root);
  const get=s=>root.querySelector(s),cells=get('.cells'),dialog=get('dialog'),timer=get('.clock');
  const pass=get('.pass'),angle=get('.angle'),out=get('output'),message=get('.message');
  const scores=root.querySelectorAll('.score b');
  let overhead=false,finished=false,owners;
  const active=()=>!finished&&!position.result&&position.turn===side;
  const buttons=position.board.map((_,i)=>{
    const b=document.createElement('button');
    b.onclick=()=>{
      if(!active())return;
      const {error}=move(position,i);
      if(error){message.textContent=error;return;}
      onMove({type:'place',at:i});
    };
    cells.append(b);return b;
  });
  const board=scene(get('canvas'),cells,looks,draw,lambs);
  function draw(){
    board.paint(position,overhead,owners);
    angle.disabled=cells.classList.contains('flat');
  }
  function refresh(){
    const p=position,turn=p.winner||p.turn,mine=active();
    const points=area(p);
    owners=p.result==='capture'?null:points.owners;
    out.textContent=finished||p.result?'대국 종료':names[turn]+(mine?' · 내 차례':' · 상대 차례');
    out.classList.toggle('orange',turn===2);
    get('.count').textContent=p.ply+'수';
    scores.forEach((b,i)=>{b.textContent=owners?points.total[i+1]+'칸':'—';});
    message.textContent=p.result?kingdomText(p):finished?'상대와 결과를 확인하고 있어요.':
      p.passes?`${names[3-p.turn]} 패스 · 다시 패스하면 ${p.stock.includes(40)?'승패 없이 끝나요.':'영토를 세요.'}`:
      !p.ply?'상대 성 하나만 포위해도 승리해요.':`남은 성 · 파랑 ${p.stock[1]}개 / 주황 ${p.stock[2]}개`;
    pass.disabled=!mine;get('.exit').disabled=finished||!!p.result;
    buttons.forEach((b,i)=>{
      const v=p.board[i],owner=owners?.[i]||0,captured=p.captured.includes(i);
      b.disabled=!mine||!!v;
      b.dataset.piece=v;b.dataset.owner=owner;
      b.classList.toggle('enemy',!v&&owner===3-side);
      b.classList.toggle('last',i===p.last);b.classList.toggle('captured',captured);
      const label=captured?'파괴된 성':names[v];
      b.setAttribute('aria-label',`${Math.floor(i/N)+1}행 ${i%N+1}열 ${label}`+(owner?' · '+names[owner]+' 영토':''));
    });
    draw();
  }
  pass.onclick=()=>{if(active())onMove({type:'pass'});};
  get('.exit').onclick=onExit;
  angle.onclick=()=>{overhead=!overhead;angle.setAttribute('aria-pressed',overhead);draw();};
  get('.help').onclick=()=>dialog.showModal();
  get('dialog button').onclick=()=>dialog.close();
  root.onkeydown=e=>{
    e.stopPropagation();
    if(dialog.open)return;
    if(e.key==='Escape'){e.preventDefault();if(!finished)onExit();}
    if(e.key==='Tab'){
      const list=[...root.querySelectorAll('button:enabled')].filter(b=>b.offsetWidth);
      const index=list.indexOf(document.activeElement)+(e.shiftKey?-1:1);
      e.preventDefault();list[(index+list.length)%list.length].focus();
    }
  };
  refresh();get('.help').focus();
  return {
    update(view){
      if(position!==view.position||finished!==!!view.finished){
        const advanced=view.position.ply>position.ply;
        position=view.position;finished=!!view.finished;
        if(advanced&&!finished&&!position.result){
          if(active())cue('turn');
          else cue(position.passes?'select':'move');
        }
        if(finished&&dialog.open)dialog.close();
        refresh();
      }
      const left=Math.ceil(view.remaining/1000);
      if(timer.textContent!==`${left}초`){timer.textContent=`${left}초`;timer.classList.toggle('urgent',left<=10);}
    },
    close(){board.close();if(dialog.open)dialog.close();root.remove();}
  };
}
