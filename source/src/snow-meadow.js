import { drawSnowCard } from './snow-figures.js';

const tau = Math.PI * 2;
const clamp = (v, low, high) => Math.max(low, Math.min(high, v));
const date = new Intl.DateTimeFormat('ko-KR', {timeZone:'Asia/Seoul', dateStyle:'long'});
const owner = item => `${item.n}번 토끼`;

const markup = `
<style>
.snow-meadow,.snow-meadow dialog{box-sizing:border-box;position:fixed;inset:0;margin:auto;border:0;padding:0;color:#fff;user-select:none;font:800 clamp(14px,1.9vmin,18px)/1.4 system-ui,sans-serif;word-break:keep-all;text-align:center}
.snow-meadow{width:100%;height:100%;max-width:none;max-height:none;overflow:hidden;background:#a8deff;--pad:clamp(10px,2.4vmin,26px);--blue:linear-gradient(#275787,#183258);--rim:inset 0 1px #ffffff66,0 3px #162a50,0 6px 14px #15336e40}
.snow-meadow [hidden]{display:none!important}
.snow-meadow canvas{display:block;outline:none}
.snow-meadow .field{width:100%;height:100%;touch-action:none;cursor:grab}
.snow-meadow .field:active{cursor:grabbing}
.snow-meadow header,.snow-meadow footer,.snow-meadow nav{display:flex;align-items:center;justify-content:center;gap:8px}
.snow-meadow header,.snow-meadow footer{position:absolute;left:max(var(--pad),env(safe-area-inset-left));right:max(var(--pad),env(safe-area-inset-right));pointer-events:none}
.snow-meadow header{top:max(var(--pad),env(safe-area-inset-top));justify-content:space-between}
.snow-meadow footer{bottom:max(var(--pad),env(safe-area-inset-bottom));flex-direction:column;gap:10px}
.snow-meadow .name,.snow-meadow button,.snow-meadow .notice{border-radius:18px;background:var(--blue);border:1px solid #bfeaff;box-shadow:var(--rim);padding:8px 15px}
.snow-meadow .name{font-size:1.12em;letter-spacing:-.04em}
.snow-meadow .name b{color:#a0f5ff;margin-right:7px}
.snow-meadow small{display:block;color:#bdebff;font-size:12px}
.snow-meadow button{font:inherit;color:inherit;pointer-events:auto;min-width:44px;min-height:44px;cursor:pointer;white-space:nowrap}
.snow-meadow button:focus-visible{outline:3px solid #e33b66;outline-offset:3px}
.snow-meadow button:disabled{cursor:default;filter:saturate(.35);opacity:.65}
.snow-meadow .gold{color:#43283a;background:linear-gradient(#fff5a6,#ffbe4d);border-color:#fff5af;box-shadow:inset 0 2px #fff9,0 3px #b46538,0 7px 14px #28367538}
.snow-meadow .hint{color:#24476e;text-shadow:0 1px 3px white;font-size:.88em}
.snow-meadow .notice{display:flex;align-items:center;justify-content:center;gap:10px;margin:10px auto;background:#19375aee}
.snow-meadow footer .notice{position:absolute;bottom:100%;width:max-content;max-width:90%}
.snow-meadow .notice button{padding:5px 10px}
.snow-meadow dialog{background:radial-gradient(ellipse at 50% 40%,#eefeff,#95d3fa 54%,#6397ce);max-height:95%;width:min(94%,460px);border:3px solid #f5fdff;border-radius:28px;box-shadow:0 10px 50px #08163966;overflow:auto}
.snow-meadow dialog::backdrop{background:#0d254db8}
.snow-meadow .portrait{margin:auto;width:min(100%,50vh);aspect-ratio:1}
.snow-meadow section{background:var(--blue);padding:14px 10px 20px}
.snow-meadow section strong{display:block;font-size:1.35em;color:#ffe48e}
.snow-meadow section nav{margin-top:14px}
@media(max-width:520px),(max-height:510px){.snow-meadow button,.snow-meadow .name{padding:6px 10px;border-radius:15px}.snow-meadow footer{gap:6px}.snow-meadow .hint{font-size:12px}.snow-meadow nav{gap:5px}}
@media(max-height:510px) and (orientation:landscape){.snow-meadow dialog[open]{display:flex;align-items:center;width:min(94%,650px)}.snow-meadow .portrait{width:min(44%,76vh)}.snow-meadow section{flex:1;align-self:stretch;display:grid;align-content:center}.snow-meadow .hint{display:none}}
</style>
<canvas class="field" tabindex="0" aria-label="눈사람 광장. 방향키나 WASD로 이동, Enter로 가까운 작품 보기, Page Up과 Page Down으로 구역 이동"></canvas>
<header><div class="name"><b>❄</b>눈사람 광장<small role="status"></small></div><button class="exit">↩ 돌아가기</button></header>
<footer>
  <div class="hint">방향키 · WASD · 드래그로 산책 / 눈사람을 눌러 보세요</div>
  <nav aria-label="설원 구역"><button class="prev" aria-label="이전 구역">◀</button><button class="gold look">가까이 보기</button><button class="next" aria-label="다음 구역">▶</button></nav>
</footer>
<dialog aria-label="눈사람 자세히 보기">
  <canvas class="portrait" aria-hidden="true"></canvas>
  <section><div aria-live="polite"><small></small><strong></strong><span></span></div>
  <nav aria-label="작품 감상"><button class="before">◀ 이전</button><button class="gold back">산책하기</button><button class="after">다음 ▶</button></nav></section>
</dialog>
<div class="notice" hidden><span role="status"></span><button class="gold retry">다시 시도</button></div>`;

function oval(c, color, x, y, rx, ry, tilt=0) {
  c.fillStyle=color; c.beginPath(); c.ellipse(x,y,rx,ry,tilt,0,tau); c.fill();
}
function poly(c, color, ...points) {
  c.fillStyle=color; c.beginPath();
  for (let i=0;i<points.length;i+=2) c.lineTo(points[i],points[i+1]);
  c.closePath(); c.fill();
}
function wash(c,x,y,r,color) {
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color); g.addColorStop(1,'#ffffff00');
  oval(c,g,x,y,r,r);
}
function pine(c,x,y,h) {
  c.save(); c.translate(x,y); c.scale(h,h);
  oval(c,'#4978bc33',-.1,0,.39,.056);
  c.fillStyle='#635372'; c.fillRect(-.045,-.27,.09,.27);
  for (let i=0;i<3;i++) {
    const w=.31-.055*i, b=-.1-.21*i;
    poly(c,'#205679',0,b-.48,-w,b-.06,-w*.38,b-.065,0,b,w,b-.055);
    poly(c,'#318791',0,b-.48,0,b-.04,w,b-.055);
    poly(c,'#b7dbf7',0,b-.49,-w,b-.105,-w*.45,b-.12,-w*.2,b-.065,w*.27,b-.13,w,b-.105);
    poly(c,'#fffefa',0,b-.49,-.27*w,b-.21,.21*w,b-.24,.52*w,b-.165,w,b-.105);
  }
  c.restore();
}

// Cache the distant range and the forest line; only nearby scenery needs parallax.
function landscape(c,w,h) {
  const sky=c.createLinearGradient(0,0,0,h);
  for (const [p,col] of [[0,'#489bec'],[.24,'#baf4ff'],[.34,'#fffae2'],[.36,'#b9d8f2'],[.6,'#f6fdff'],[1,'#bfddfa']]) sky.addColorStop(p,col);
  c.fillStyle=sky; c.fillRect(0,0,w,h);
  const r=Math.min(w,h)*.055;
  wash(c,.7*w,.15*h,r*4,'#fff3a2'); oval(c,'#ffffed',.7*w,.15*h,r,r);
  for(let i=0;i<6;i++) {
    const x=w*((i*.37)%1), y=h*(.11+i*.023);
    oval(c,'#ffffff70',x,y,.1*w,.012*h); oval(c,'#ffffff70',x+r*.6,y-r*.2,r,r*.35);
  }
  for(let i=0;i<8;i++) {
    const x=w*[.42,.81,.13,.59,.28,.94,.01,.51][i], y=h*[.185,.12,.14,.235,.09,.185,.17,.24][i];
    const s=w*(.18+i%3*.045), d=h*.365-y;
    poly(c,i<4?'#93b9df':'#6d99cd',x-s,y+d,x,y,x+s,y+d);
    poly(c,'#c5e2f6',x,y,x+.12*s,y+.43*d,x-.12*s,y+.64*d,x+.03*s,y+d,x+s,y+d);
    poly(c,'#edfaff',x,y,x-.67*s,y+.67*d,x-.35*s,y+.48*d,x-.23*s,y+.54*d,x+.05*s,y+.24*d,x+.32*s,y+.49*d,x+.38*s,y+.45*d,x+.68*s,y+.68*d);
    poly(c,'#fffdf2',x,y,x+.1*s,y+.26*d,x+.35*s,y+.44*d,x+.68*s,y+.68*d);
  }
  oval(c,'#dcedfb',w*.2,h*.39,w*.83,h*.087);
  oval(c,'#fffefa',w*.9,h*.41,w*.65,h*.095);
  c.globalAlpha=.62;
  for(let i=0;i<84;i++) {
    const u=i/83;
    pine(c,w*u,h*(.357+.014*Math.sin(u*11)),h*(.035+.052*Math.sin(i*11)**2+.07*(2*u-1)**2));
  }
  c.globalAlpha=1;
  oval(c,'#e5f4ff',.43*w,.41*h,.85*w,.061*h);
  oval(c,'#f7fcff',.54*w,.452*h,.65*w,.08*h);
}

function bunny(c,x,y,h,hop,face) {
  c.save(); c.translate(x,y); c.scale(h,h);
  oval(c,'#30568b40',-.04,0,.29,.068);
  c.translate(0,-hop*.08);
  for(const i of [-1,1]) {
    oval(c,'#81a3cd',.12*i,-.044,.09,.06);
    oval(c,'#fff',.12*i,-.064,.09,.06);
    oval(c,'#759ecb',.133*i,-.785,.083,.234,i*.16);
    oval(c,'white',.133*i,-.782,.07,.22,i*.16);
    oval(c,'#ffa6ac',.133*i,-.791,.04,.17,i*.16);
  }
  oval(c,'#85abd2',0,-.24,.224,.22); oval(c,'#fff',0,-.243,.207,.2);
  poly(c,'#ce3055',-.15,-.41,-.37,-.235-hop*.07,-.236,-.19,0,-.38);
  oval(c,'#ba244c',0,-.384,.244,.085); oval(c,'#ff5c60',0,-.405,.244,.082);
  oval(c,'#82aacb',0,-.577,.288,.24); oval(c,'#fffef8',0,-.565,.272,.219);
  if(face) {
    for(const i of [-1,1]) oval(c,'#372948',.11*i,-.554,.024,.035);
    oval(c,'#ff9e9d',0,-.514,.026,.018);
  } else {
    oval(c,'#c8deef',0,-.18,.09,.092); oval(c,'white',0,-.19,.08,.079);
  }
  c.restore();
}

function gate(c,x,y,h,text,t) {
  const glow='#82fff9';
  oval(c,'#4378b84d',x,y,h*.48,h*.088);
  wash(c,x,y-h*.5,h*.74,glow);
  oval(c,'#3260a6',x,y-h*.5,h*.35,h*.54);
  oval(c,glow,x,y-h*.5,h*.325,h*.51);
  oval(c,'#546adc',x,y-h*.5,h*.28,h*.46);
  wash(c,x,y-h*.44,h*.47,'#dcffff');
  for(let i=0;i<9;i++) {
    const a=t+i*tau/9;
    oval(c,'white',x+h*.30*Math.cos(a),y-h*.5+h*.48*Math.sin(a),h*.023,h*.023);
  }
  c.font=`800 ${clamp(h*.117,12,18)}px system-ui`; c.textAlign='center';
  c.lineWidth=4; c.strokeStyle='#1b3865'; c.strokeText(text,x,y-h*.49);
  c.fillStyle='white'; c.fillText(text,x,y-h*.49);
}

export function openMeadow({load, close}) {
  const root=document.createElement('dialog');
  root.className='snow-meadow'; root.setAttribute('aria-label','눈사람 광장'); root.innerHTML=markup;
  const $=s=>root.querySelector(s);
  const field=$('.field'), ctx=field.getContext('2d'), sky=document.createElement('canvas');
  const detail=$('dialog'), portrait=$('.portrait'), notice=$('.notice');
  const motion=!window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pages=[], keys=new Set(), prints=[], hits=[];
  let page=-1, works=[], chosen=0, nearest=null, busy=false, disposed=false, frame;
  let w,h,unit,x=0,z=0,limit=0,drag=null,stride=0,face=false,previous=0;
  const stop=()=>{ keys.clear(); drag=null; };
  const hasNext=()=>pages[page]?.next!=null;
  const here=()=>detail.open?$('section'):$('footer');
  function message(text='',retry=null) {
    here().append(notice); notice.hidden=!text;
    $('.notice span').textContent=text;
    $('.retry').hidden=!retry; $('.retry').onclick=retry;
  }
  function controls() {
    $('.prev').disabled=busy||page<=0; $('.next').disabled=busy||!hasNext();
    $('.look').disabled=busy||!nearest;
    $('.before').disabled=busy||(chosen===0&&page===0);
    $('.after').disabled=busy||(chosen===works.length-1&&!hasNext());
  }
  function select(i) {
    chosen=i;
    const {item}=works[i];
    $('section small').textContent=`${page+1}구역  ·  ${i+1} / ${works.length}`;
    $('section strong').textContent=owner(item);
    $('section span').textContent=date.format(item.t);
    controls();
  }
  // A failed load never replaces the current plaza. Revisiting a page needs no new cursor.
  async function travel(to,view=false) {
    if(busy||to<0||disposed) return;
    stop(); busy=true; controls();
    const dest=to, forward=to>page;
    try {
      if(!pages[dest]) {
        message('눈사람을 불러오는 중…');
        // Skip empty batches without creating inaccessible gaps in the page history.
        let cursor=dest===0?null:pages[dest-1].next;
        for(;;) {
          const result=await load(cursor);
          if(disposed) return;
          if(result.items.length||result.next==null) {
            if(dest>0&&!result.items.length) {
              pages[dest-1].next=null;
              busy=false; controls(); message('마지막 작품이에요.'); return;
            }
            pages.push({...result}); break;
          }
          cursor=result.next;
        }
      }
    } catch {
      if(disposed) return;
      busy=false; controls(); message('불러오지 못했어요.',()=>travel(to,view&&detail.open)); return;
    }
    busy=false; message();
    const {items,offline}=pages[dest];
    page=dest; x=z=stride=0; prints.length=hits.length=0; face=false;
    works=items.map((item,i)=>{
      const row=Math.floor(i/3);
      return {item,i,x:[0,-1.95,1.95][i%3]+(row%2 ? .83 : 0),z:1.45+row*3.85+(i%3 ? .46 : 0)};
    });
    limit=Math.max(6,(works.at(-1)?.z||0)+1);
    $('header small').textContent=`${page+1}구역 · ${items.length}작품${offline?' · 오프라인':''}`;
    nearest=null; updateTarget(works[0]||null);
    if(!items.length) {
      if(detail.open) detail.close();
      message('아직 전시된 눈사람이 없어요.');
    } else if(view&&detail.open) select(forward?0:works.length-1);
    controls();
  }
  function step(d) {
    if(busy) return;
    if(works[chosen+d]) { message(); select(chosen+d); }
    else if(d<0?page>0:hasNext()) travel(page+d,true);
  }
  function updateTarget(target) {
    nearest=target;
    $('.look').textContent=target?.gate || (target ? `${owner(target.item)} · 보기` : '가까이 보기');
    controls();
  }
  function activate(target) {
    if(!target) return;
    if(target.gate) { target.go(); return; }
    if(busy) return;
    stop(); message(); select(target.i); detail.showModal(); $('.back').focus();
  }
  function resize() {
    w=Math.max(1,field.clientWidth); h=Math.max(1,field.clientHeight);
    const dpr=Math.min(devicePixelRatio||1,2,2048/Math.max(w,h));
    field.width=sky.width=Math.round(w*dpr); field.height=sky.height=Math.round(h*dpr);
    unit=Math.min(h*.24,w*.295);
    const bg=sky.getContext('2d'); bg.setTransform(dpr,0,0,dpr,0,0); landscape(bg,w,h);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    portrait.width=portrait.height=Math.min(880,Math.round(460*dpr));
  }
  function walk(dt) {
    const held=(a,b)=>Number(keys.has(a)||keys.has(b));
    let dx=held('ArrowRight','KeyD')-held('ArrowLeft','KeyA');
    let dz=held('ArrowUp','KeyW')-held('ArrowDown','KeyS');
    if(drag?.moving) { dx+=drag.dx/40; dz-=drag.dy/40; }
    const dist=dt*3.3/Math.max(1,Math.hypot(dx,dz));
    const nx=clamp(x+dx*dist,-4,4), nz=clamp(z+dz*dist,-1.5,limit);
    const delta=Math.hypot(nx-x,nz-z);
    if(delta>0) {
      if(dz) face=dz<0;
      if(Math.floor(stride/.29)!==Math.floor((stride+delta)/.29)) {
        prints.push({x:x+Math.sign(Math.sin(stride*10.83))*.075,z});
        if(prints.length>22) prints.shift();
      }
      stride+=delta; x=nx; z=nz;
    }
    return motion&&delta?Math.abs(Math.sin(stride*10.83)):0;
  }
  function project(obj) {
    const k=1/(1+(obj.z-z)*.36);
    return [w/2+(obj.x-x)*unit*k,h*(.33+.45*k),unit*k];
  }
  const gates=[
    {x:-3.55,z:2.8,gate:'돌아가기',go:close},
    {x:3.55,z:2.8,gate:'다음 구역',go:()=>travel(page+1)}
  ];
  function render(t,hop) {
    ctx.drawImage(sky,0,0,w,h);
    hits.length=0;
    for(const p of prints) {
      if(p.z<z-.95) continue;
      const [a,b,s]=project(p);
      oval(ctx,'#779ece55',a,b,s*.04,s*.019);
    }
    // Only project the visible stretch of the promenade, even with large batches.
    const objects=[];
    for(let i=Math.max(0,Math.floor((z-4)/3.85)*3);i<works.length&&works[i].z<z+20;i++) objects.push(works[i]);
    if(hasNext()) objects.push(gates[1]);
    objects.push(gates[0]);
    let target=null, best=Infinity;
    for(const obj of objects) {
      const d=Math.hypot(obj.x-x,obj.z-z);
      if(d<best&&(!obj.gate||d<1.45)) { target=obj; best=d; }
    }
    if(nearest!==target) updateTarget(target);
    for(let i=Math.floor(z/2);i<z/2+11;i++) {
      for(const side of [-1,1]) objects.push({x:side*(4.95+.57*Math.sin(i*7)),z:2*i+.3*side,tree:1.6+.55*Math.cos(i*17+side)});
    }
    objects.sort((a,b)=>b.z-a.z);
    for(const obj of objects) {
      if(obj.z<z-1.38) continue;
      const [a,b,s]=project(obj);
      if(a<-s||a>w+s) continue;
      if(obj.tree) { pine(ctx,a,b,s*obj.tree); continue; }
      if(obj.gate) { gate(ctx,a,b,s*1.35,obj.gate,t); }
      else {
        oval(ctx,'#3f74b835',a-.14*s,b+.028*s,.6*s,.125*s);
        oval(ctx,obj===nearest?'#e5a641':'#96bdde',a,b,s*.59,s*.125);
        oval(ctx,obj===nearest?'#fff3ad':'#fff',a,b-.023*s,s*.59,s*.119);
        if(obj===nearest) wash(ctx,a,b-s*.35,s*.72,'#fff2acb0');
        ctx.save(); drawSnowCard(ctx,obj.item.style,a,b-.035*s,s,t); ctx.restore();
      }
      hits.push({obj,a,b,r:Math.max(20,s*.51),height:Math.max(36,s*(obj.gate?1.4:1.14))});
    }
    bunny(ctx,w/2,h*.78,unit*.64,hop,face);
    for(let i=1;i<=Math.min(126,w/5);i++) {
      const px=(i*157.31+Math.sin(i+t*.67)*16+t*10+w)%w;
      const py=(i*83.27+t*(14+i%23))%h;
      const r=.75+i%5*.42;
      oval(ctx,'#ffffffcf',px,py,r,r);
      if(i%8===0) oval(ctx,'#ffffffc9',px,py,r*.4,r*3);
    }
    if(drag?.moving) {
      const k=Math.max(1,Math.hypot(drag.dx,drag.dy)/40);
      oval(ctx,'#143f7766',drag.x,drag.y,48,48);
      oval(ctx,'#fff',drag.x+drag.dx/k,drag.y+drag.dy/k,15,15);
    }
  }
  function tick(now) {
    if(disposed) return;
    const t=motion?now/1000:0;
    if(!detail.open) render(t,walk(Math.min(.05,(now-previous)/1000)));
    else {
      const c=portrait.getContext('2d'), s=portrait.width;
      c.clearRect(0,0,s,s); oval(c,'#eefdff',s*.5,s*.94,s*.56,s*.11);
      oval(c,'#739bcc55',s*.46,s*.91,s*.34,s*.044);
      c.save(); drawSnowCard(c,works[chosen].item.style,s*.5,s*.9,s*.76,t); c.restore();
    }
    previous=now; frame=requestAnimationFrame(tick);
  }
  field.onpointerdown=e=>{
    if(drag||e.button!==0) return;
    field.focus(); field.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,dy:0};
  };
  field.onpointermove=e=>{
    if(drag?.id!==e.pointerId) return;
    drag.dx=e.clientX-drag.x; drag.dy=e.clientY-drag.y;
    if(Math.hypot(drag.dx,drag.dy)>7) drag.moving=true;
  };
  field.onpointerup=e=>{
    if(drag?.id!==e.pointerId) return;
    const tap=!drag.moving; drag=null;
    if(tap) {
      const hit=hits.slice().reverse().find(p=>Math.abs(e.clientX-p.a)<=p.r && e.clientY>=p.b-p.height && e.clientY<=p.b+p.r*.2);
      if(hit) activate(hit.obj);
    }
  };
  field.onlostpointercapture=e=>{ if(drag?.id===e.pointerId) drag=null; };
  $('.exit').onclick=()=>close();
  $('.look').onclick=()=>activate(nearest);
  $('.prev').onclick=()=>travel(page-1); $('.next').onclick=()=>travel(page+1);
  $('.before').onclick=()=>step(-1); $('.after').onclick=()=>step(1);
  function resume() {
    detail.close(); field.focus();
    if(!notice.hidden) $('footer').append(notice);
  }
  $('.back').onclick=resume;
  root.oncancel=e=>{ e.preventDefault(); close(); };
  detail.oncancel=e=>{ e.preventDefault(); e.stopPropagation(); resume(); };
  root.onkeydown=e=>{
    e.stopPropagation();
    if(e.ctrlKey||e.altKey||e.metaKey) return;
    const code=e.code;
    if(detail.open) {
      if(code==='ArrowLeft'||code==='ArrowRight') { e.preventDefault(); if(!e.repeat) step(code==='ArrowLeft'?-1:1); }
      return;
    }
    if(['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowUp','ArrowRight','ArrowDown'].includes(code)) {
      e.preventDefault(); keys.add(code); field.focus();
    } else if(code==='PageDown'||code==='PageUp') {
      e.preventDefault(); if(!e.repeat&&(code==='PageUp'||hasNext())) travel(page+(code==='PageUp'?-1:1));
    } else if(code==='KeyE'||(e.target===field&&(code==='Enter'||code==='Space'))) {
      e.preventDefault(); if(!e.repeat) activate(nearest);
    }
  };
  root.onkeyup=e=>{ e.stopPropagation(); keys.delete(e.code); };
  document.body.append(root); root.showModal(); field.focus();
  window.addEventListener('blur',stop); window.addEventListener('resize',resize);
  resize(); travel(0); frame=requestAnimationFrame(tick);
  return ()=>{
    if(disposed) return;
    disposed=true; stop(); cancelAnimationFrame(frame);
    window.removeEventListener('blur',stop); window.removeEventListener('resize',resize);
    if(detail.open) detail.close();
    root.close(); root.remove();
    sky.width=field.width=portrait.width=0;
  };
}
