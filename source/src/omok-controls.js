import { SIZE, free, lines } from './point-game.js';
import { coord } from './omok-view.js';
import { omokScene } from './omok-scene.js';

export const canPick=(s,i)=>s.phase==='play'&&!s.resigning && (s.point
  ? s.point.picking && s.point.canSelect(i)
  : s.clock.player===s.me && free(s.clock.board,i));
export const phaseKey=s=>s.phase+':'+(s.point?`${s.point.round}:${s.point.picking}:${s.point.bidding}:${s.point.draft.join()}`:s.clock.turn);

// 포인터 미리보기는 확정·시간 초과 후보와 분리한다. 배분과 잔액은 렌더러에 넘기지 않는다.
export function tableState(s,target=-1) {
  const {point:p,clock,me}=s, playing=s.phase==='play'&&!s.resigning;
  const board=(p||clock).board, valid=canPick(s,target);
  const active=playing&&(p?p.picking:clock.player===me);
  // 상대의 선택 중에는 후보를 읽지도 않는다. 세 곳을 다 고르면 새 A 미리보기만 별도로 표시한다.
  const markers=p&&playing&&(p.picking||p.bidding)?[...p.markers]:[];
  const confirmed=markers.length;
  let restart=-1;
  if(p&&valid&&!markers.includes(target)) {
    if(confirmed<3)markers.push(target);
    else restart=target;
  }
  return {board,me,active,valid,markers,confirmed,restart,
    last:p?[...p.last]:clock.stones.slice(-1),ghost:!p&&valid?target:-1,
    lines:p?p.lines:clock.winner?lines(board):[]};
}
export function openTable(el,s,looks,place,allowed,button,lambs) {
  const N=s.point?SIZE:15;
  const c=el.c,angle=el.stage.querySelector('.ok-angle'),scene=omokScene(c,looks,N,lambs);
  const events=new AbortController(), listen=(type,fn)=>c.addEventListener(type,fn,{signal:events.signal});
  const touch=navigator.maxTouchPoints>0 || matchMedia('(pointer: coarse)').matches;
  let key,steep=false,quick=false,confirm,toggle,tip,keyboard=false,drag,flash;
  let cursor=(N*N-1)/2,pending=-1,hover=-1,highlight=-1;
  function reset(){drag=null;pending=hover=highlight=-1;clearTimeout(flash);}
  function draw(){
    const target=hover>=0?hover:keyboard?cursor:pending;
    const view=tableState(s,target),i=drag?hover:cursor,k=view.markers.indexOf(i);
    const label=['빈자리','흑돌','백돌'][view.board[i]];
    const position=i<0?'판 밖':`${coord(i,N)}, ${view.restart===i?'새 A 자리':k<0?label:'ABC'[k]+' 자리'}`;
    c.dataset.active=String(view.active);c.setAttribute('aria-disabled',String(!view.active));
    c.setAttribute('aria-label',`오목판 ${N}×${N}. ${position}. 방향키로 이동, 엔터로 ${s.point?'후보 선택':'돌 놓기'}`);
    scene.show({...view,steep,highlight,cursor:keyboard?cursor:-1,lens:drag?.touch?hover:-1});
    if(confirm) {
      confirm.disabled=!canPick(s,pending);confirm.hidden=quick;
      toggle.setAttribute('aria-pressed',String(quick));
      el.p.textContent=pending>=0?`${coord(pending)} · 여기에 둘까요?`:tip;
    }
  }
  angle.onclick=()=>{
    steep=!steep;angle.textContent=steep?'입체로 보기':'바로 위에서 보기';
    angle.setAttribute('aria-pressed',String(steep));drag=null;hover=-1;draw();
  };
  angle.textContent='바로 위에서 보기';angle.setAttribute('aria-pressed','false');
  function choose(i,preview=false) {
    if(!allowed()||key!==phaseKey(s)||!canPick(s,i))return draw();
    cursor=i;
    if(preview&&!s.point&&!quick) {pending=i;draw();}
    else place(i);
  }
  listen('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0||!allowed()||drag)return;
    const i=scene.pick(e);
    if(i<0||c.dataset.active!=='true')return;
    e.preventDefault();c.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,touch:e.pointerType!=='mouse'};keyboard=false;hover=i;pending=-1;draw();
  });
  listen('pointermove',e=>{
    if(c.dataset.active!=='true'||!allowed()||!e.isPrimary||(drag?drag.id!==e.pointerId:e.pointerType!=='mouse'))return;
    const i=scene.pick(e);if(i===hover)return;
    keyboard=false;hover=i;draw();
  });
  listen('pointerup',e=>{
    if(drag?.id!==e.pointerId)return;
    const {touch}=drag;drag=null;hover=-1;choose(scene.pick(e),touch);
  });
  for(const type of ['lostpointercapture','pointercancel'])listen(type,e=>{
    if(drag?.id===e.pointerId){drag=null;hover=-1;draw();}
  });
  listen('pointerleave',()=>{if(!drag&&hover>=0){hover=-1;draw();}});
  listen('focus',()=>{keyboard=c.matches(':focus-visible');draw();});
  listen('blur',()=>{keyboard=false;draw();});
  listen('click',e=>{if(e.detail===0&&!e.pointerType)choose(cursor);});
  listen('keydown',e=>{
    const x=cursor%N,y=Math.floor(cursor/N);
    const delta={ArrowLeft:x?-1:0,ArrowRight:x<N-1?1:0,ArrowUp:y?-N:0,ArrowDown:y<N-1?N:0}[e.key];
    if(delta==null&&e.key!=='Enter'&&e.key!==' ')return;
    e.preventDefault();keyboard=true;hover=pending=-1;
    if(delta!=null){cursor+=delta;draw();}else if(!e.repeat)choose(cursor);
  });
  return {session:s,
    sync(){
      if(key!==phaseKey(s)){reset();key=phaseKey(s);}
      confirm=toggle=null;
      if(touch&&!s.point&&s.phase==='play') {
        tip=el.p.textContent;
        confirm=button('여기에 두기',()=>choose(pending),'y');
        toggle=button('바로 두기',()=>{pending=-1;quick=!quick;draw();},'quick');
        el.b.prepend(confirm,toggle);
      }
    },
    draw,
    highlight(k){highlight=k;draw();clearTimeout(flash);flash=setTimeout(()=>{highlight=-1;draw();},320);},
    close(){reset();events.abort();angle.onclick=null;scene.close();}
  };
}
