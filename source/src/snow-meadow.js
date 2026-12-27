import {clamp,lookAt,mul,perspectiveRZ} from './math.js';
import {LOOK,P} from './player.js';
import {Q} from './quality.js';
import {createGLMeadow} from './meadow-gl.js';
import {createCPUMeadow} from './meadow-cpu.js';
import {meadowControls} from './meadow-controls.js';
import {meadowWorld,ground,walk} from './meadow-world.js';
import {nickText} from './names.js';
import {snowLamb} from './snow-store.js';
import {archive,SPAN} from './meadow-archive.js';

const maker = item => nickText(item.n,snowLamb(item.id));
const date=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',dateStyle:'long'});
const {sin,cos,hypot,abs}=Math;
const markup=`<style>
.snow-meadow{position:fixed;inset:0;border:none;padding:0;margin:0;max-width:none;max-height:none;width:100%;height:100%;overflow:hidden;background:#bce4fc;color:white;font:750 clamp(14px,1.85vmin,17px)/1.4 system-ui,sans-serif;letter-spacing:-.025em;user-select:none;touch-action:none;--gap:clamp(12px,2.3vmin,26px);--left:max(var(--gap),env(safe-area-inset-left));--right:max(var(--gap),env(safe-area-inset-right));--bottom:max(var(--gap),env(safe-area-inset-bottom));--navy:linear-gradient(145deg,#204b73f5,#0d2746ec);--edge:inset 0 1px #fff4,0 3px 0 #152f4b,0 5px 14px #102e5340}
.snow-meadow [hidden]{display:none!important}.snow-meadow .field{width:100%;height:100%;display:block;outline:none;cursor:grab;touch-action:none}.snow-meadow .field:active{cursor:grabbing}
.snow-meadow header,.snow-meadow footer,.snow-meadow nav,.snow-meadow .badge,.snow-meadow section,.snow-meadow .notice{display:flex;align-items:center;gap:8px}
.snow-meadow header,.snow-meadow footer,.snow-meadow section,.snow-meadow .notice,.snow-meadow .pad{position:absolute;pointer-events:none}
.snow-meadow header{left:var(--left);right:var(--right);top:max(var(--gap),env(safe-area-inset-top));justify-content:space-between;align-items:flex-start}
.snow-meadow button,.snow-meadow .badge,.snow-meadow section,.snow-meadow .notice,.snow-meadow .hint{background:var(--navy);border:1px solid #d4f7ffcc;border-radius:18px;box-shadow:var(--edge);padding:9px 16px}
.snow-meadow button{min-height:43px;min-width:44px;font:inherit;letter-spacing:inherit;white-space:nowrap;color:inherit;pointer-events:auto;cursor:pointer;touch-action:none}
.snow-meadow button:disabled{opacity:.6;cursor:default}.snow-meadow button:enabled:hover{filter:brightness(1.15)}.snow-meadow button:focus-visible{outline:3px solid #ffbd30}.snow-meadow button:active,.snow-meadow button[aria-pressed=true]{transform:translateY(2px);box-shadow:inset 0 2px 4px #10244566}
.snow-meadow .gold{color:#472c32;background:linear-gradient(#ffefa6,#ffbc49);border-color:#fff3c7;box-shadow:inset 0 2px #fff9,0 3px #a55a28,0 7px 14px #28367538}
.snow-meadow .badge{gap:12px;font-size:1.12em;line-height:1.3}.snow-meadow .badge b{font-size:1.86em;color:#a3ecff}.snow-meadow small,.snow-meadow .coord{display:block;color:#bcecff;font-size:12px;font-variant-numeric:tabular-nums}.snow-meadow .coord{padding:5px 11px;border-radius:15px;background:#113256b8;margin-top:7px;width:max-content}
.snow-meadow footer,.snow-meadow section,.snow-meadow .notice{left:50%;transform:translateX(-50%);bottom:var(--bottom);flex-direction:column;text-align:center;width:max-content;max-width:94vw;box-sizing:border-box;gap:10px}
.snow-meadow .hint{font-size:.86em;font-weight:650;padding:5px 14px;background:#143353bd;box-shadow:none}
.snow-meadow .notice{top:16%;bottom:auto;flex-direction:row;justify-content:center;font-size:.93em}.snow-meadow .notice button{padding:5px 10px}
.snow-meadow section{padding:11px 15px 14px;gap:6px}.snow-meadow section strong{color:#ffe797;font-size:1.16em}.snow-meadow section span{font-size:.85em;margin-left:9px}
.snow-meadow .pad{display:none;bottom:var(--bottom);left:var(--left);right:var(--right);justify-content:space-between;align-items:flex-end}
.snow-meadow .pad button,.snow-meadow .stick{border-radius:50%;background:#184270a8;border:2px solid #fffe;box-shadow:0 2px 8px #10234742;pointer-events:auto;touch-action:none}
.snow-meadow .stick{display:grid;place-items:center;width:108px;height:108px;background:#14376457}.snow-meadow .stick i{background:#f5ffffde;border-radius:50%;width:44%;height:44%;pointer-events:none;box-shadow:0 3px 7px #1a467f66}
.snow-meadow .pad button{width:62px;height:62px;padding:0}.snow-meadow .pad .run{margin-bottom:48px}.snow-meadow .pad .jump{background:#bc4762e8}
@media(pointer:coarse),(any-pointer:coarse){.snow-meadow .pad{display:flex}.snow-meadow .hint{display:none}.snow-meadow footer{bottom:calc(var(--bottom) + 127px)}}
@media(max-width:560px),(max-height:510px){.snow-meadow button,.snow-meadow .badge{padding:6px 10px;border-radius:15px}.snow-meadow .badge{gap:6px;font-size:14px}.snow-meadow .badge b{font-size:1.4em}.snow-meadow nav{gap:5px}.snow-meadow .hint{display:none}.snow-meadow .notice{top:24%;padding:6px 10px}.snow-meadow .coord{font-size:11px}.snow-meadow section{padding:6px 10px 9px}}
@media(max-width:365px){.snow-meadow .badge b{display:none}.snow-meadow button{padding:5px 7px;font-size:13px}.snow-meadow small{font-size:11px}}
@media(max-height:510px) and (orientation:landscape){.snow-meadow footer{bottom:var(--bottom)}.snow-meadow .stick{width:88px;height:88px}.snow-meadow .pad button{width:50px;height:50px;font-size:12px}.snow-meadow .pad .run{margin-bottom:54px}.snow-meadow .notice{top:10px;max-width:38vw}}
</style>
<canvas class="field" tabindex="0" aria-label="눈사람 광장 3D 설원. WASD 또는 방향키로 이동, 드래그로 시점, 스페이스로 점프, E로 작품 보기"></canvas>
<header><div><div class="badge"><b>❄</b><div>눈사람 광장<small role="status">설원 준비 중…</small></div></div><div class="coord"></div></div>
<nav><button class="home" title="첫 광장으로 (Home)">첫 광장</button><button class="exit">↩ 돌아가기</button></nav></header>
<div class="notice" role="status" hidden><span></span><button class="retry" hidden>다시 시도</button></div>
<div class="pad"><div class="stick" aria-label="이동 스틱"><i></i></div><nav><button class="run">달리기</button><button class="jump">깡충</button></nav></div>
<footer><div class="hint">WASD 이동　 Shift 달리기　 Space 깡충　 드래그 시점　 휠 확대</div>
<nav><button class="prev">이전 구역</button><button class="look gold" disabled>가까이 보기</button><button class="next">다음 구역</button></nav></footer>
<section hidden><small></small><div><strong></strong><span></span></div><nav><button class="before">◀ 이전</button><button class="back gold">산책하기</button><button class="after">다음 ▶</button></nav></section>`;

function start(i=0){return {x:0,y:0,z:8-i*SPAN,yaw:Math.PI,speed:0,hop:0,ground:true,vy:0};}
export function openMeadow({load,close,plain=false,lite=false}){
  const root=document.createElement('dialog');root.className='snow-meadow';root.setAttribute('aria-label','눈사람 광장');root.innerHTML=markup;
  const $=s=>root.querySelector(s), store=archive(load), p=start();
  const vp=new Float32Array(16),view=new Float32Array(16),proj=new Float32Array(16);
  const works=[],aim={x:0,y:0,z:0},eye={x:0,y:0,z:0};
  let field=$('.field'),R,world,input,low,cpu,frame,disposed=false,first=true;
  let page=0,selected=null,near=null,ready=false,busy=false,revision=0;
  let yaw=0,pitch=.038,zoom=6.45,angle=0,lift=.1,distance=4.65;
  let ox=0,oz=0,previous=0,scale=1,lastHUD=0,slow=0,fast=0;
  const motion=!matchMedia('(prefers-reduced-motion: reduce)').matches;
  function message(text='',retry=null){
    $('.notice').hidden=!text;$('.notice span').textContent=text;
    $('.retry').hidden=!retry;$('.retry').onclick=retry;
  }
  function buttons(){
    const data=store.pages.get(page),last=page===store.count-1;
    $('header small').textContent=data?`${page+1}구역 · ${data.works.length}작품${data.offline?' · 오프라인':''}`:'설원을 여는 중…';
    $('.prev').disabled=busy||page===0;$('.next').disabled=busy||last;
    $('.prev').hidden=$('.next').hidden=store.count<=1;
    $('.look').hidden=ready&&!near;
    $('.look').disabled=busy||!near;
    $('.look').textContent=near?`${maker(near.item)} · 보기`:'가까이 보기';
    $('section').hidden=!selected;$('footer').hidden=$('.pad').hidden=!!selected;
    if(!selected)return;
    $('section small').textContent=`${page+1}구역 · ${selected.i+1} / ${data.works.length}　드래그로 둘러보기`;
    $('section strong').textContent=maker(selected.item);
    $('section span').textContent=date.format(selected.item.t)+' · '+selected.scale+'배';
    $('.before').disabled=busy||!page&&!selected.i;
    $('.after').disabled=busy||last&&selected.i===data.works.length-1;
  }
  function visibleWorks(){
    works.length=0;
    for(let i=page-1;i<=page+1;i++){
      const group=store.pages.get(i);if(group)works.push(...group.works);
    }
  }
  function nearby(){
    let next=null,best=36;
    for(const w of store.pages.get(page)?.works||[]){const d=hypot(p.x-w.x,p.z-w.z)-.8*w.scale;if(d<best){next=w;best=d;}}
    if(near!==next){near=next;buttons();}
  }
  function inspect(w){
    if(busy||!w)return;
    input.clear();selected=w;angle=-w.yaw;lift=.095;distance=4.65;projection();
    message();
    buttons();field.focus();
  }
  function back(){
    // A pending next/previous district must not reopen a dismissed portrait.
    ++revision;busy=false;
    input.clear();selected=null;projection();buttons();field.focus();
    archiveStatus();
  }
  function archiveStatus(){
    if(!selected&&store.pages.get(page)?.offline)message('오프라인 · 최근 전시만 표시 중',()=>travel(0,'refresh'));
    else message();
  }
  async function travel(i,mode='jump',pickIndex){
    if(disposed||i<0||i>=store.count)return;
    const rev=++revision;
    busy=true;buttons();
    if(mode!=='walk')input.clear();
    if(!store.pages.has(i)||mode==='refresh')message('눈사람을 불러오는 중…');
    try{
      const data=await store.get(i,mode==='refresh');
      if(disposed||revision!==rev)return;
      ready=true;busy=false;near=null;page=i;store.focus(i);store.pages.set(i,data);visibleWorks();
      if(mode!=='walk'){
        Object.assign(p,start(store.block(i)));yaw=0;pitch=.038;zoom=6.45;selected=null;projection();
      }
      if(mode==='first'||mode==='last')inspect(data.works.at(mode==='first'?0:-1));
      if(mode==='pick')inspect(data.works[pickIndex]);
      archiveStatus();
      nearby();buttons();
      if(mode!=='walk')field.focus();
      for(const k of [i-1,i+1])if(k>=0&&k<store.count&&!store.pages.has(k)){
        store.get(k).then(()=>{if(!disposed)visibleWorks();}).catch(()=>{});
      }
    }catch{
      if(disposed||revision!==rev)return;
      busy=false;buttons();message('전시를 불러오지 못했어요.',()=>travel(i,mode,pickIndex));
    }
  }
  function step(d){
    if(!selected||busy)return;
    const w=store.pages.get(page).works[selected.i+d];
    if(w)inspect(w);else travel(page+d,d>0?'first':'last');
  }
  function key(code){
    if(code==='Home')travel(0);
    else if(code==='PageDown'||code==='PageUp')travel(page+(code==='PageDown'?1:-1));
    else if(code==='ArrowLeft'||code==='ArrowRight')step(code==='ArrowLeft'?-1:1);
    else if(selected)back();else inspect(near);
  }
  function pick(x,y){
    if(selected||busy)return;
    const w=field.clientWidth,h=field.clientHeight;
    let best=Infinity,chosen;
    for(const a of works){
      const b=a.x-ox,c=a.z-oz,mid=.18+1.27*a.scale,r=vp[3]*b+vp[7]*mid+vp[11]*c+vp[15];
      if(r<.4||r>42)continue;
      const u=(1+(vp[0]*b+vp[4]*mid+vp[8]*c+vp[12])/r)*w*.5;
      const v=(1-(vp[1]*b+vp[5]*mid+vp[9]*c+vp[13])/r)*h*.5;
      const s=Math.max(15,h*proj[5]*.5*a.scale/r),dist=hypot((u-x)/s,(v-y)/(s*1.52));
      if(dist<1&&dist<best){best=dist;chosen=a;}
    }
    if(chosen){if(chosen.index===page)inspect(chosen);else travel(chosen.index,'pick',chosen.i);}
  }
  const actions={inspecting:()=>!!selected,key,pick,
    turn(dx,dy){if(selected){angle+=dx;lift=clamp(lift+dy,-.14,.91);}else{yaw+=dx;pitch=clamp(pitch+dy,-.09,1.15);}},
    zoom(k){if(selected)distance=clamp(distance*k,2.3,7.4);else zoom=clamp(zoom*k,2.8,13);}};
  $('.exit').onclick=close;$('.home').onclick=()=>travel(0);
  $('.prev').onclick=()=>travel(page-1);$('.next').onclick=()=>travel(page+1);
  $('.look').onclick=()=>inspect(near);$('.back').onclick=back;
  $('.before').onclick=()=>step(-1);$('.after').onclick=()=>step(1);
  root.oncancel=e=>{e.preventDefault();if(selected)back();else close();};
  function resize(){
    const w=field.clientWidth||1,h=field.clientHeight||1;
    const ratio=Math.min(cpu?1:Math.min(devicePixelRatio,1.5),Math.sqrt((cpu?152000:low?680000:1900000)/(w*h)))*scale;
    field.width=Math.max(1,Math.round(w*ratio));field.height=Math.max(1,Math.round(h*ratio));
    projection(w,h);
  }
  function projection(w=field.clientWidth,h=field.clientHeight){
    // Narrower portrait lens for closeups, keeping space for the info panel.
    const aspect=w/Math.max(1,h);
    perspectiveRZ(proj,selected?Math.max(.94,2*Math.atan(.30/aspect)):w<h?1.24:1.175,aspect,.08);
  }
  function camera(){
    const o=selected||p, a=selected?angle:yaw, b=selected?lift:pitch;
    let d=selected?distance*selected.scale:zoom;
    aim.x=o.x;aim.z=o.z;aim.y=selected ? .18+.92*selected.scale : p.y+1.47;
    // Shorten the boom before it crosses a chalet, fir or a neighboring pedestal.
    const dx=-sin(a)*cos(b),dz=cos(a)*cos(b);
    if(!selected)for(const t of world.obstacles(o,works)){
      const x=t.x-o.x,z=t.z-o.z,along=(dx*x+dz*z)/cos(b);
      if(along<=.1||along>d+t.r)continue;
      const width=t.r+.15,det=width*width-(x*x+z*z-along*along);
      if(det>0&&along>width)d=Math.max(1.6,Math.min(d,(along-Math.sqrt(det))/cos(b)));
    }
    eye.x=o.x+dx*d;eye.z=o.z+dz*d;eye.y=Math.max(ground(eye.x,eye.z)+.55,aim.y+sin(b)*d);
  }
  function tick(now){
    if(disposed)return;
    const elapsed=previous?now-previous:16;
    if(document.hidden||(previous&&elapsed<(cpu?30:13))){frame=requestAnimationFrame(tick);return;}
    previous=now;
    try{
      if(!selected){
        walk(p,input.read(),yaw,Math.min(.066,elapsed*.001),world.obstacles(p,works));
        const index=store.at(p.z);
        if(ready&&!busy&&page!==index&&$('.retry').hidden)travel(index,'walk');
        nearby();
      }
      camera();
      const time=now*.001;
      const {origin,shadows}=world.populate(p,eye,aim,motion?time:0,works,selected);
      [ox,oz]=origin;
      const from=[eye.x-ox,eye.y,eye.z-oz],to=[aim.x-ox,aim.y,aim.z-oz];
      lookAt(view,...from,...to);mul(vp,proj,view);
      R.render({vp,eye:from,target:to,origin,shadows,time:motion?time:0,low,portrait:selected?.scale||0});
      if(first){first=false;field.dataset.renderer=cpu?'cpu':low?'gl-lite':'gl';}
      if(now-lastHUD>165){
        lastHUD=now;
        const a=selected||p;
        $('.coord').textContent=`${Math.round(a.x)} , ${Math.round(-a.z)}　·　${Math.round(hypot(a.x,a.z-8))} m`;
      }
      if(elapsed>(cpu?49:39)&&elapsed<1000){slow++;fast=0;}else if(elapsed<22){slow=Math.max(0,slow-1);fast++;}
      if(slow>32&&scale>.64){scale*=.84;slow=0;resize();}
      if(fast>260&&scale<1){scale=Math.min(1,scale*1.1);fast=0;resize();}
    }catch(e){console.error(e);if(!cpu){setup(true);return;}message('설원 화면을 열 수 없어요.',close);return;}
    frame=requestAnimationFrame(tick);
  }
  function release(){
    cancelAnimationFrame(frame);input?.dispose();field.removeEventListener('webglcontextlost',lost);R?.dispose();R=null;
  }
  function lost(e){e.preventDefault();if(!disposed)setup(true);}
  function setup(software){
    release();cpu=software;
    if(!cpu){try{R=createGLMeadow(field);}catch(err){console.warn('설원 3D 호환 모드',err);}cpu=!R;}
    if(cpu){const fresh=field.cloneNode(false);field.replaceWith(fresh);field=fresh;R=createCPUMeadow(field);}
    else field.addEventListener('webglcontextlost',lost);
    low=cpu||lite||Q.tier===0||matchMedia('(pointer:coarse)').matches;
    first=true;scale=1;resize();world=meadowWorld(R,low,cpu,LOOK,P.lamb);
    input=meadowControls(root,field,actions);field.focus();frame=requestAnimationFrame(tick);
  }
  function dispose(){
    if(disposed)return;
    disposed=true;window.removeEventListener('resize',resize);release();root.close();root.remove();field.width=field.height=0;
  }
  document.body.append(root);
  try{root.showModal();setup(plain);window.addEventListener('resize',resize);travel(0,'walk');}
  catch(e){dispose();throw e;}
  return dispose;
}
