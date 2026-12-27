// 달빛 여행길: 지도, 프로필, 조작부에 쓰는 작은 그림도 모두 벡터로 그린다.
import { indoors, CAM, P, LOOK, DEFAULT_DIST, zoom, touch, clearInput } from './player.js';
import { NICK, nickText } from './names.js';
import { icons } from './expression-art.js';
import { CUR } from './realm.js';
import { vistas } from './overlook.js';
import { bookIcon } from './guide-pages.js';
import { uiCSS } from './ui-style.js';
const $ = id => document.getElementById(id);
const svg = shapes => `<svg viewBox="0 0 64 64" aria-hidden="true" stroke="#37294a" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round" fill="none">${shapes}</svg>`;
const fur = ['#f6e5ca','#fffaf5','#b7b4ad','#c58b60','#695957','#e9ae6c','#e6baa3','#a6acc3'][LOOK&7];
const portrait = svg(`<path fill="hsl(${(LOOK>>3&7)*45+7} 80% 64%)" d="M15 46Q2 56 17 56L9 61L26 60L27 55Q60 60 49 43Z"/><path fill="${fur}" d="M18 23C-2 0 22 -9 28 20L36 20C42 -9 66 0 46 23C68 39 50 52 32 51C14 52 -4 39 18 23Z"/><path d="M17 10l5 9m25 -9 -5 9" stroke="#ff969f" stroke-width="4"/><path d="M22 32v3m20 -3v3m-15 4q2 4 5 0q3 4 5 0"/><path d="M15 39h4m26 0h4" stroke="#fc8999" stroke-width="4"/>`);
export const lambPortrait = `<svg aria-hidden="true" viewBox="0 0 40 40">
<path fill="#ac2139" d="M7 18Q2 9 12 8Q17 -1 24 6Q35 4 34 17Q40 25 31 30Q28 39 20 35Q10 39 8 30Q0 27 7 18"/>
<path fill="#fff5df" stroke="#bd643f" d="M13 18Q1 14 1 26Q8 27 13 18M27 18Q39 14 39 26Q32 27 27 18"/>
<path fill="none" stroke="#ecac45" stroke-width="3" d="M11 8C0 4 0 20 8 15Q10 11 6 12M29 8C40 4 40 20 32 15Q30 11 34 12"/>
<ellipse cx="20" cy="23" rx="11" ry="10" fill="#fff3dc"/><g fill="#e03847"><circle cx="14" cy="13" r="5"/><circle cx="26" cy="13" r="5"/><circle cx="20" cy="11" r="6"/></g>
<g fill="#43211e"><circle cx="15" cy="22" r="1.8"/><circle cx="25" cy="22" r="1.8"/><path d="M17.5 26Q20 30 22.5 26Z"/></g></svg>`;
const worlds = {
  exile:['유배지','게임에서 이기거나 비밀 석판을 찾아보세요!',svg('<path fill="#afa5fe" d="M7 56V20L32 5l25 15v36z"/><path fill="#443780" d="M16 56V33a16 16 0 0132 0v23Z"/><path stroke="#e9dcff" stroke-width="5" d="M24 26v28m15-28v28M16 39h32"/><path d="M4 56h56" stroke-width="6"/>')],
  hell:['지옥도','한 번 더 이기면 천국도에 도착해요!',svg('<path fill="#ff7446" d="M29 3C52 10 39 31 53 21C76 65 7 74 7 36Q7 27 17 17Q16 31 24 30Q35 19 29 3Z"/><path fill="#ffe378" d="M35 30C14 48 25 58 33 58C45 58 45 46 35 30Z"/>')],
  heaven:['천국도','구름 위 정원을 자유롭게 둘러보세요.',svg('<ellipse cx="32" cy="12" rx="21" ry="7" stroke="#ffdc67" stroke-width="6"/><path d="M15 55C0 55 -2 33 15 32C20 14 46 16 49 35C65 34 64 55 50 55Z" fill="#eeffff"/><path stroke="#8cd4ff" d="M13 47q5 3 10 1m16 0h7"/>')],
};
export const mathIcon = svg('<g transform="rotate(-11 32 32)"><rect x="10" y="4" width="44" height="56" rx="9" fill="#87ebce"/><rect x="16" y="10" width="32" height="14" rx="4" fill="#fff8d6"/><path d="M18 35h10m-5-5v10m14-5h9m-27 18 8-8m-8 0 8 8m10-6h9m-9 5h9" stroke-width="3.5"/></g>');
const padIcon = svg('<path fill="#fff9ee" d="M5 43L10 23Q13 12 25 16Q32 19 39 16Q51 12 54 23L59 43Q61 57 50 53L39 43H25L14 53Q3 57 5 43Z"/><path d="M15 30h12m-6-6v12" stroke-width="5"/><circle cx="41" cy="33" r="4" fill="#69dfc6"/><circle cx="49" cy="26" r="4" fill="#ff8498"/>');
const line = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const full = 'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5', small = 'M9 4v5H4m11-5v5h5m0 6h-5v5m-6 0v-5H4';
const tool = (id, title, d) => `<button id="${id}" title="${title}" aria-label="${title}">${line(d)}</button>`;
export function bootUI() {
  const style = document.createElement('style'); style.textContent=uiCSS; document.head.append(style);
  $('load').firstElementChild.insertAdjacentHTML('afterbegin',portrait);
}
export function notify(t) {
  const note=$('toast'); clearTimeout(note._h); note.textContent=t; note.style.opacity=1;
  note._h=setTimeout(()=>note.style.opacity=0,2600);
}
const guide = `<dialog id="help" aria-label="모험 안내서"><form method="dialog">
  <h2>ACE 플랜 모험 안내서</h2><p>천국도에서 모험을 시작해요!<br>지면 지옥도, 유배지 순서로 내려가요.<br>이기면 한 단계 올라가거나 천국도에 남아요.<br>유배지에서 지면 게임 아웃!</p>
  <p>게임하기(E)에서 함께 하기나 혼자 하기를 골라요.<br>같은 방에서 같은 게임을 고른 친구와 거리 상관없이 자동으로 매칭돼요!<br>가까운 친구에게 직접 대결을 신청할 수도 있어요. 초대는 기본으로 받아요. 게임하기에서 ‘초대 받기’를 끌 수 있어요.</p>
  <p class="touch-guide">왼쪽 원을 살짝 밀면 걷고, 끝까지 밀면 달려요.<br>달리면서 오른쪽 깡충을 눌러 뛰어보세요!<br>배경을 쓸어 둘러보고 두 손가락으로 확대해요.<br>가운데 조준점 버튼으로 시점을 되돌려요.<br>아래 책 버튼에서 게임 규칙을 배워요.</p>
  <dl>${[['WASD · 방향키','이동'],['Shift · Space','달리기 · 깡충'],['드래그 · 휠','시점 · 거리'],['E','게임하기'],['R','게임 도감'],['Esc','닫기 · 모험 안내서'],['Q','비밀 석판 살펴보기'],['Z · X','이모티콘 · 동작'],['V','아래 세계 내려다보기'],['1~6 · F','명소 보기 · 비행'],['0','<span id="help-return"></span>'],['T · H','화질 변경 · 성능 표시']].map(([key,label])=>`<div><dt>${key}</dt><dd>${label}</dd></div>`).join('')}</dl>
  <button class="y" autofocus>돌아가기</button></form></dialog>`;
export function initUI(returnToPlayer, openGames, toggleVista) {
  document.body.insertAdjacentHTML('beforeend',`<div id="play-ui" hidden>
    <div id="me" class="glass"><div id="me-icon"></div><section><b id="me-n"></b><div id="net">연결 중</div></section></div>
    <div id="trail"><div id="realm" class="glass">${Object.entries(worlds).map(([id,[name,,art]])=>`<span id="way-${id}">${art}${name}</span>`).join('<i></i>')}</div><div id="goal"></div><button id="vista" hidden aria-keyshortcuts="V" class="glass">${line('M3 6l9 6 9-6M3 12l9 6 9-6')}<span></span><kbd>V</kbd></button></div>
    <div id="gate-sign" hidden></div>
    <nav id="tools">${tool('hint','모험 안내서','M8 8a4 4 0 1 1 6 3.5Q12 13 12 15m0 4h.01')}${tool('full','전체 화면',full)}</nav>
    <div id="camera" class="glass">${tool('closer','가까이','M5 12h14M12 5v14')}${tool('center','시점 초기화','M20 12a8 8 0 1 1-16 0a8 8 0 1 1 16 0M12 2v5m0 10v5M2 12h5m10 0h5')}${tool('farther','멀리','M5 12h14')}</div>
    <div id="actions"><div id="context"></div><div id="dock"><button id="games-btn" aria-haspopup="dialog" aria-keyshortcuts="E">${padIcon}<kbd>E</kbd> 게임하기</button><button data-guide id="book-btn" aria-label="게임 도감" aria-haspopup="dialog" aria-keyshortcuts="R">${bookIcon}<kbd>R</kbd> <span>게임 도감</span></button></div></div>
    <button id="return"><span id="view-return"></span> <kbd>0</kbd></button>
    <div id="keys" class="glass"><span><kbd>WASD</kbd> 이동</span><span><kbd>Shift</kbd> 달리기</span><span><kbd>Space</kbd> 깡충</span></div>
    <div id="stick" aria-label="드래그하여 이동">${line('M10 4l2-2 2 2M10 20l2 2 2-2M4 10l-2 2 2 2M20 10l2 2-2 2')}<i></i></div><button id="jump">${icons[10]}깡충</button>
  </div>${guide}`);
  $('context').append($('ok-invite'),$('ok-near'),$('ms-near'));
  $('games-btn').onclick=openGames;
  $('dock').append($('ex-dock'));
  const ui=$('play-ui'), help=$('help');
  function openHelp() { P.help=true; help.showModal(); }
  $('hint').onclick=openHelp;
  help.onclose=()=>{ P.help=false; $('hint').blur(); };
  help.onclick=e=>{ if(e.target===help) help.close(); };
  $('return').onclick=returnToPlayer;
  $('vista').onclick=toggleVista;
  $('center').onclick=()=>{ CAM.dist=DEFAULT_DIST; CAM.yaw=P.ry+Math.PI; CAM.pitch=.32; };
  $('closer').onclick=()=>zoom(.8); $('farther').onclick=()=>zoom(1.25);
  ui.addEventListener('click',e=>e.target.closest('button')?.blur());
  const fs=$('full');
  if (!document.fullscreenEnabled || !document.documentElement.requestFullscreen) fs.hidden=true;
  fs.onclick=async()=>{
    try {
      if(document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch { notify('이 브라우저에서는 창을 직접 최대화해 주세요.'); }
  };
  document.addEventListener('fullscreenchange',()=>{
    const on=!!document.fullscreenElement; fs.title=on?'전체 화면 종료':'전체 화면';
    fs.setAttribute('aria-label',fs.title); fs.innerHTML=line(on?small:full);
  });
  const panels=['ok','gg','ms','out'];
  for (const [i,name] of ['게임하기','19단 도전'].entries()) {
    const el=$(panels[i]); el.setAttribute('role','dialog'); el.setAttribute('aria-modal','true'); el.setAttribute('aria-label',name);
  }
  addEventListener('keydown',e=>{
    if(P.out||P.lock||P.lock2) {
      if(e.code==='Tab') {
        const pane=panels.map($).find(p=>p?.style.display==='grid');
        if(!pane||pane.id==='ms') return;
        const list=[...pane.querySelectorAll('input,button,[tabindex="0"]')].filter(b=>!b.disabled&&b.offsetWidth&&b.tabIndex>=0);
        const i=list.indexOf(document.activeElement); e.preventDefault();
        list[(i+(e.shiftKey?-1:1)+list.length)%list.length]?.focus();
      }
      return;
    }
    if(P.help||P.travel||P.choosing||e.repeat||e.metaKey||e.altKey||e.ctrlKey) return;
    if(e.code==='Escape'&&!document.fullscreenElement) { e.stopImmediatePropagation(); CAM.free?returnToPlayer():openHelp(); }
  },true);
  const stick=$('stick'), knob=stick.querySelector('i'), jump=$('jump');
  let stickId=null, jumpId=null;
  function stopStick(){
    stickId=null; touch.x=touch.z=0; knob.style.transform=''; stick.classList.remove('run');
  }
  function reset(){ clearInput(); stopStick(); jumpId=null; }
  function move(e){
    if(stickId!==e.pointerId) return;
    const r=stick.getBoundingClientRect(), x=e.clientX-r.left-r.width/2, y=e.clientY-r.top-r.height/2;
    const radius=r.width*.34, m=Math.max(radius,Math.hypot(x,y)); touch.x=x/m; touch.z=-y/m;
    stick.classList.toggle('run',Math.hypot(touch.x,touch.z)>.83);
    knob.style.transform=`translate(${touch.x*radius}px,${-touch.z*radius}px)`;
  }
  stick.onpointerdown=e=>{
    if (stickId!==null) return;
    stick.setPointerCapture(e.pointerId); stickId=e.pointerId; move(e);
  };
  stick.onpointermove=move;
  jump.onpointerdown=e=>{
    if (jumpId!==null) return;
    jump.setPointerCapture(e.pointerId); jumpId=e.pointerId; touch.jump=touch.tap=true;
  };
  for(const type of ['pointerup','pointercancel','lostpointercapture']) {
    stick.addEventListener(type,e=>{ if(stickId===e.pointerId) stopStick(); });
    jump.addEventListener(type,e=>{
      if(jumpId!==e.pointerId) return;
      jumpId=null; touch.jump=false;
      if(type==='pointercancel') touch.tap=false;
    });
  }
  addEventListener('blur',reset);
  addEventListener('pagehide',reset);
  addEventListener('orientationchange',reset);
  screen.orientation?.addEventListener('change',reset);
  document.addEventListener('visibilitychange',()=>{ if(document.hidden) reset(); });
  let last='', hall=false, lastCode, lastLamb;
  function updateIdentity() {
    if (lastLamb !== P.lamb) {
      $('me-icon').innerHTML = P.lamb ? lambPortrait : portrait;
      const toMe = P.lamb ? '내 양으로' : '내 토끼로';
      $('view-return').textContent = toMe + ' 돌아가기';
      $('help-return').textContent = toMe + ' 돌아오기';
    }
    if (lastLamb !== P.lamb || lastCode !== NICK.code) {
      $('me-n').textContent = nickText(NICK.code, P.lamb) || (P.lamb ? '붉은 양' : '달토끼');
      lastLamb = P.lamb; lastCode = NICK.code;
    }
  }
  updateIdentity();
  return ()=>{
    updateIdentity();
    const inHall=CUR.W.NAME==='exile' && indoors();
    if(hall!==inHall){
      hall=inHall;
      $('way-exile').lastChild.textContent=hall?'유배지 · 유배동':'유배지';
      if(CUR.W.NAME==='exile') $('goal').textContent=hall?'가운데 다섯 점 위에 서 보세요. 양옆 문은 운동장으로 이어져요.':worlds.exile[1];
    }
    const mode=P.out||P.lock||P.lock2||P.choosing||P.travel||P.help?'hidden':CAM.free?'view':'play';
    if(last!==mode){ last=mode; ui.hidden=mode==='hidden'; ui.classList.toggle('view',mode==='view'); if(mode!=='play') reset(); }
  };
}
export function arrival(id) {
  document.body.dataset.realm=id;
  const lodge=id==='lodge', block=id==='block', rank=lodge?'heaven':block?'hell':id;
  $('gate-sign').hidden=true;
  $('way-heaven').lastChild.textContent=lodge?'천국도 · 생활동':'천국도';
  $('way-hell').lastChild.textContent=block?'지옥도 · 감옥동':'지옥도';
  for(const key in worlds) $('way-'+key).setAttribute('aria-current',key===rank?'step':'false');
  $('goal').textContent=block?'붉은 불빛을 따라 복도 끝 데스룸까지 가 보세요.':lodge?'유리 바닥 너머를 살펴보세요. 입구로 돌아가면 정원이에요.':worlds[id][1];
  const v=vistas[id];
  $('vista').hidden=!v && !block;
  if(v || block) $('vista').querySelector('span').textContent=block?'생활동 올려다보기':v.label+' 내려다보기';
}
// 실내에서 원래 섬으로 돌아가는 문을 안내한다.
export function updateExit(m, gate) {
  const sign=$('gate-sign'), {x,z}=gate;
  const y=CUR.W.groundY(x,z)+4.9, w=m[3]*x+m[7]*y+m[11]*z+m[15];
  const distance=Math.hypot(P.x-x,P.z-z);
  sign.hidden=CAM.free || w<1 || distance>40 || CAM.z>=z;
  if(sign.hidden) return;
  const u=(1+(m[0]*x+m[4]*y+m[8]*z+m[12])/w)*innerWidth/2;
  const v=(1-(m[1]*x+m[5]*y+m[9]*z+m[13])/w)*innerHeight/2;
  const left=Math.max(62,Math.min(innerWidth-62,u));
  const text=(u<left?'← ':'')+(CUR.W.NAME==='block'?'지옥도로':'정원으로')+(u>left?' →':'');
  if(sign.textContent!==text) sign.textContent=text;
  sign.style.left=left+'px';
  sign.style.top=Math.min(innerHeight*.76, Math.max(innerHeight*.23, v-16))+'px';
}
export function connection(net) {
  const online=net.state==='온라인', el=$('net');
  const text=online?(net.room?`${net.room}번 방 · 친구 ${net.count}명`:'빈자리 찾는 중…'):net.state;
  if(el.textContent!==text){ el.classList.toggle('online',!!(online&&net.room)); el.textContent=text; }
}
