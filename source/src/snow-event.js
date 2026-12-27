import { WINTER,LAMB_SEASON } from './season.js';
import { rabbitScale } from './growth.js';
import { CAM,P,LOOK,clearInput,changeCostume } from './player.js';
import { NICK,ensureNick } from './names.js';
import { notify } from './game-ui.js';
import { gate,drawGate } from './snow-gate.js';
import { drawFigures } from './snow-figures.js';
import { openPhoto } from './snow-photo.js';
import { openMeadow } from './snow-meadow.js';
import { openWorkshop,openWish } from './snow-workshop.js';
import { snowScale,loadSnow,queueSnow,sendSnow,waiting,lastSnow,inPlaza,snowNow,PLAZA_MS,plazaDisplay } from './snow-store.js';

const controls=`<style>
#snow-tools{left:var(--edge);top:calc(var(--edge) + 5.2em);text-align:left;pointer-events:none}
#snow-tools button,#snow-sign,#snow-owner{color:#fff;font:800 15px/1.35 system-ui,sans-serif;border-radius:21px;padding:9px 15px;background:linear-gradient(#236589,#17375d);box-shadow:inset 0 1px #fffa,0 3px #153258,0 5px 14px #11295b42;border:1px solid #ccf7ff}
#snow-tools button{display:block;margin:0 0 8px;min-height:40px}
#snow-tools #snow-menu{color:#fff9de;background:linear-gradient(#cb4455,#962443);border-color:#ffecae;box-shadow:inset 0 1px #fff7,0 3px #691937,0 6px 15px #40335b45}
#snow-tools #snow-lamb{white-space:nowrap;padding:6px 13px 6px 8px;border-color:#ffefbe;border-radius:20px;color:#872338;background:linear-gradient(#fffced,#ffe4b4);box-shadow:inset 0 1px #fff,0 3px #a34a36,0 5px 14px #4a183638;text-align:left}
#snow-lamb svg{display:inline-block;vertical-align:middle;width:2.25em;height:2.25em;margin-right:5px}
#snow-lamb span{display:inline-block;vertical-align:middle}#snow-tools #snow-lamb small{color:#994128;font-size:.77em;letter-spacing:.04em}
#snow-lamb:focus-visible{outline:3px solid #166ba3;outline-offset:3px}
#snow-tools #snow-build{background:linear-gradient(#188b84,#125964)}
#snow-tools [hidden],#play-ui.view #snow-tools,#play-ui.view #snow-sign,#play-ui.view #snow-owner{display:none}
#snow-tools small{font-size:12px;display:block;color:#b4f6ff}#snow-sign,#snow-owner{transform:translate(-50%,-100%);padding:5px 10px;font-size:13px;pointer-events:none}
#snow-owner{background:#23334be6;color:#fff1bd;border-color:#ffdb88}
#snow-tools progress{height:8px;width:100%;display:block;accent-color:#ffce65;margin-top:4px}
@media(max-width:760px),(max-height:550px){#snow-tools button{font-size:13px;padding:7px 12px;min-height:35px}#snow-tools{top:calc(var(--edge) + 74px)}}
@media(max-width:600px){#snow-tools{top:calc(var(--edge) + 124px)}}
@media(max-width:470px) and (any-pointer:fine){#snow-tools{top:158px}}
@media(max-height:490px){#snow-tools{display:flex;gap:6px;max-width:85vw;align-items:flex-start}#snow-tools div:not([hidden]){display:flex;gap:6px;flex-wrap:wrap}#snow-tools div button{margin:0}#snow-tools small,#snow-tools #snow-lamb small{display:none}#snow-tools #snow-lamb{padding:4px 9px 4px 5px}#snow-lamb svg{width:1.9em;height:1.9em}}
</style><section id="snow-tools" hidden><button id="snow-menu" aria-expanded="false" aria-controls="snow-actions">☃ 눈사람</button>
<button id="snow-lamb" hidden><svg aria-hidden="true" viewBox="0 0 40 40">
<path fill="#ac2139" d="M7 18Q2 9 12 8Q17 -1 24 6Q35 4 34 17Q40 25 31 30Q28 39 20 35Q10 39 8 30Q0 27 7 18"/>
<path fill="#fff5df" stroke="#bd643f" d="M13 18Q1 14 1 26Q8 27 13 18M27 18Q39 14 39 26Q32 27 27 18"/>
<path fill="none" stroke="#ecac45" stroke-width="3" d="M11 8C0 4 0 20 8 15Q10 11 6 12M29 8C40 4 40 20 32 15Q30 11 34 12"/>
<ellipse cx="20" cy="23" rx="11" ry="10" fill="#fff3dc"/><g fill="#e03847"><circle cx="14" cy="13" r="5"/><circle cx="26" cy="13" r="5"/><circle cx="20" cy="11" r="6"/></g>
<g fill="#43211e"><circle cx="15" cy="22" r="1.8"/><circle cx="25" cy="22" r="1.8"/><path d="M17.5 26Q20 30 22.5 26Z"/></g></svg><span><small>2027 정미년</small><b id="snow-lamb-label"></b></span></button>
<div id="snow-actions" hidden><button id="snow-build" aria-keyshortcuts="G">눈사람 만들기 · G<small>걸어서 눈덩이 굴리기</small></button>
<button id="snow-visit">❄ 눈사람 광장</button><button id="snow-wish">★ 소원 빌기</button><button id="snow-photo" hidden>기념사진 찍기</button></div>
<button id="snow-roll" hidden><span></span>　×<progress max="100"></progress><small>걸으면 커져요 · 눌러 취소</small></button></section>
<div id="snow-sign" hidden>❄ 눈사람 광장</div><div id="snow-owner" hidden></div>`;
const $=id=>document.getElementById('snow-'+id);
function label(el,m,x,y,z) {
  const w=m[3]*x+m[7]*y+m[11]*z+m[15];
  if(w<=.5) {el.hidden=true;return;}
  const u=(1+(m[0]*x+m[4]*y+m[8]*z+m[12])/w)*innerWidth/2;
  const v=(1-(m[1]*x+m[5]*y+m[9]*z+m[13])/w)*innerHeight/2;
  el.hidden=u<40||u>innerWidth-40||v<35||v>innerHeight;
  if(!el.hidden) {el.style.left=u+'px'; el.style.top=v+'px';}
}
export function snowEvent(W,available) {
  document.getElementById('play-ui').insertAdjacentHTML('beforeend',controls);
  const tools=$('tools'),menu=$('menu'),actions=$('actions'),roll=$('roll'),sign=$('sign'),owner=$('owner');
  const state={modal:'',update,labels};
  let renderMode=0,cleanup,rolling,mine=lastSnow(),wish,finish,gateLock=false,clock=0,nearest,showGate=false;
  let direct=new URLSearchParams(location.search).has('snowman');
  const plaza=plazaDisplay();
  let page=[],rotate=0,refresh=0,sync=0,reading=false,sending=false;
  const trail=[],models=[];
  const can=()=>available()&&!CAM.free&&!P.choosing&&!state.modal;
  const lamb=$('lamb');
  function costumeLabel(){
    lamb.setAttribute('aria-pressed',String(P.lamb));
    $('lamb-label').textContent=P.lamb?'토끼로 돌아가기':'붉은 양 변신';
  }
  costumeLabel();
  lamb.onclick=()=>{
    lamb.blur();
    if(!LAMB_SEASON||!can()||rolling) return;
    changeCostume(); costumeLabel();
  };
  function expand(open) {
    lamb.hidden=!LAMB_SEASON||open||!!rolling;
    menu.setAttribute('aria-expanded',String(open)); actions.hidden=!open;
    $('photo').hidden=!mine;
    menu.textContent=WINTER?(open?'☃ 닫기':waiting()?'☃ 저장 대기 중':'☃ 눈사람'):'☃ 눈사람 광장';
  }
  function close() {
    const end=cleanup; cleanup=null; state.modal=''; end?.();
    P.lock2=!!P.out; clearInput(); document.activeElement?.blur();
  }
  function show(kind,fn,opts) {
    if(!can()) return;
    clearInput(); expand(false); P.lock2=true; state.modal=kind;
    try {cleanup=fn({...opts,close});} catch(err) {close(); notify('화면을 열지 못했어요. 다시 시도해 주세요.'); console.error(err);}
  }
  function visit() {gateLock=true;show('meadow',openMeadow,{load:loadSnow,plain:renderMode===2,lite:renderMode===1});}
  menu.onclick=()=>{menu.blur();if(WINTER) expand(actions.hidden);else visit();};
  $('visit').onclick=visit;
  const size=()=>+rabbitScale(LOOK,P.level).toFixed(2);
  const photoScale=()=>snowScale(mine.id);
  const photoX=()=>size()+photoScale();
  $('photo').onclick=()=>show('photo',openPhoto,{style:mine.style,span:photoX(),size:Math.max(size(),photoScale())});
  $('wish').onclick=()=>show('wish',openWish,{finish(index){
    close(); wish={index,x:P.x,y:P.y,z:P.z,time:clock};
    notify(['행복','공부','행운','승리','우정'][index]+'의 별을 트리로 보냈어요!');
  }});
  function stop(){rolling=null;lamb.hidden=!LAMB_SEASON;menu.hidden=false;roll.hidden=true;document.activeElement?.blur();}
  function start() {
    if(!WINTER||!can()) return;
    if(rolling) {stop();return;}
    clearInput(); expand(false); document.activeElement?.blur(); menu.hidden=true;lamb.hidden=true;roll.hidden=false;
    rolling={x:P.x,z:P.z,d:0,mark:0};finish=null;
    notify('앞으로 걸어 보세요! 몸통과 머리를 차례로 굴려요.');
  }
  $('build').onclick=start;roll.onclick=stop;
  addEventListener('keydown',e=>{
    if(!can()||e.repeat||e.altKey||e.ctrlKey||e.metaKey||e.target.matches?.('input,textarea')) return;
    if(e.code==='KeyG'&&WINTER) {e.preventDefault();start();}
  });
  addEventListener('online',()=>{sync=refresh=0;});
  expand(false);
  function publish() {
    if(!waiting()||sending||navigator.onLine===false) return;
    sending=true;
    sendSnow().then(item=>{
      if(!item)return;
      if(mine?.id===item.id) mine=item;
      const now=snowNow();
      plaza.publish(item,now);page=plaza.visible(now,false,true);rotate=clock+20;
      refresh=0;sync=clock+5.2;
      if(can())notify(inPlaza(item,now)?'설원에 보관했어요! 천국도에는 최신 1개만 10분간 전시돼요.':'눈사람 광장에 보관했어요!');
    }).catch(()=>{
      sync=clock+18;
      if(can())notify('등록 대기 중이에요. 연결되면 자동으로 다시 시도해요.');
    }).finally(()=>{sending=false;expand(!actions.hidden);});
  }
  function exhibit() {
    if(document.hidden)return;
    if(clock>=rotate){page=plaza.visible(snowNow(),true,true);rotate=clock+20;}
    if(reading||clock<refresh)return;
    reading=true;
    loadSnow(plaza.cursor).then(r=>{
      const now=snowNow();
      plaza.receive(r,now);page=plaza.visible(now,false,true);
      refresh=clock+(plaza.cursor!==null?1:20);
    }).catch(()=>{plaza.restart();refresh=clock+20;}).finally(()=>{reading=false;});
  }
  function complete(style) {
    close();
    const level=P.level,scale=size(),reach=2.6*scale;
    const x=P.x+Math.sin(P.ry-.52)*reach,z=P.z+Math.cos(P.ry-.52)*reach;
    finish={x,z,y:W.groundY(x,z),time:clock,style,scale,yaw:P.ry+Math.PI,wave:true};
    const preview=finish;
    const save=n=>{
      preview.n=n;
      mine=queueSnow(n,style,LOOK,level); expand(true); publish();
      notify(n+'번 토끼 · '+scale+'배 눈사람 완성! '+(navigator.onLine?'광장에 등록 중…':'오프라인 · 등록 대기 중'));
    };
    if(NICK.code) save(NICK.code); else ensureNick().then(save);
  }
  function move() {
    const b=rolling,scale=size(),delta=Math.hypot(P.x-b.x,P.z-b.z);
    if(P.ground&&delta<Math.max(2,.06*P.speed+.1))b.d+=delta;
    b.x=P.x;b.z=P.z;
    const head=b.d>=23,ratio=head?(b.d-23)/17:b.d/23;
    if(head&&!b.body){b.body={...b.front,ball:.76*scale};notify('몸통 완성! 조금만 더 걸어 머리도 만들어요.');}
    const x=P.x+Math.sin(P.ry)*1.48*scale,z=P.z+Math.cos(P.ry)*1.48*scale;
    const y=W.groundY(x,z),ball=scale*(.24+Math.min(1,ratio)*(head?.29:.52));
    b.front={x,y,z,ball,yaw:P.ry,roll:b.d/ball};models.push(b.front);
    if(b.body) models.push(b.body);
    const percent=Math.min(100,Math.floor(ratio*100));
    if(percent!==b.percent){
      roll.querySelector('span').textContent=(head?'② 머리 ':'① 몸통 ')+percent+'%';
      roll.querySelector('progress').value=b.percent=percent;
    }
    if(b.d-b.mark>.45){b.mark=b.d;trail.push({x,y,z,r:ball*.88,time:clock}); if(trail.length>32)trail.shift();}
    if(b.d>=40){
      // 공방을 닫은 다음 프레임에 같은 40m 기록으로 다시 열리지 않게 한다.
      stop();
      show('workshop',openWorkshop,{finish:complete,scale,n:NICK.code});
    }
  }
  function update(R,time,active) {
    renderMode=R.plain?2:R.gl?1:0;
    clock=time;
    if(state.modal && (P.out||P.travel||P.lock)) close();
    const free=can();
    if(tools.hidden===free) tools.hidden=!free;
    if(free&&direct){direct=false;visit();return;}
    if(time>=sync&&waiting()&&!document.hidden)publish();
    models.length=0;nearest=null;showGate=false;
    if(!active) {
      if(rolling)stop();finish=wish=null;trail.length=0;
    } else if(state.modal==='photo') {
      models.push({x:photoX(),y:W.PLAZA.y,z:10,scale:photoScale(),n:mine.n,style:mine.style,wave:true});
    } else if(!state.modal) {
      const dist=Math.hypot(P.x-gate.x,P.z-gate.z);
      if(dist>3)gateLock=false;
      if(free&&dist<1.78&&!rolling&&!gateLock){visit();return;}
      showGate=free&&dist<34;
      if(free&&rolling)move();
      else if(rolling){rolling.x=P.x;rolling.z=P.z;}
      if(finish&&time-finish.time<7){
        const age=time-finish.time;
        models.push({...finish,y:finish.y+.56*finish.scale*Math.sin(Math.PI*Math.min(1,age/.84))});
      }else finish=null;
      if(Math.hypot(P.x,P.z)<55||Math.hypot(CAM.x,CAM.z)<48) {
        exhibit();let closest=8;
        const now=snowNow();
        for(let i=0;i<page.length;i++) {
          const spot=page[i],{row,scale}=spot;
          if(!inPlaza(row,now)||finish&&row.n===finish.n) continue;
          const d=Math.hypot(spot.x-P.x,spot.z-P.z)-.78*scale;
          const range=Math.hypot(spot.x-CAM.x,spot.z-CAM.z);
          if(range>(R.plain?19:R.quality<.7?27:40)+scale)continue;
          if(range>5 && (spot.x-CAM.x)*(CAM.tx-CAM.x)+(spot.z-CAM.z)*(CAM.tz-CAM.z)<-2) continue;
          models.push({...spot,n:row.n,style:row.style,wave:d<5,far:range/scale>(R.plain?9:18)});
          if(d<closest){closest=d;nearest=spot;}
        }
      }
    }
    drawGate(R,time,active&&!state.modal,Math.hypot(CAM.x-gate.x,CAM.z-gate.z)<(R.plain?38:65),wish,trail,finish);
    drawFigures(R,models,time);
  }
  function labels(m) {
    if(showGate)label(sign,m,9,6.95,15);else sign.hidden=true;
    if(!nearest||!can()){owner.hidden=true;return;}
    const {x,y,z,row}=nearest;
    const remaining=row.t+PLAZA_MS-snowNow();
    if(remaining<=0){owner.hidden=true;return;}
    const text=row.n+'번 토끼 · '+(remaining<60000?Math.ceil(remaining/1000)+'초':Math.min(10,Math.ceil(remaining/60000))+'분')+' 남음';
    if(owner.textContent!==text)owner.textContent=text;
    label(owner,m,x,y+3.12*nearest.scale,z);
    if(owner.hidden&&nearest.scale>1.4)label(owner,m,x,y+1.25*nearest.scale,z);
  }
  return state;
}
