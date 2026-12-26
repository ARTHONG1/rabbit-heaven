export function meadowControls(root,field,actions) {
  const stick=root.querySelector('.stick'), thumb=root.querySelector('.stick i');
  const jump=root.querySelector('.jump'), run=root.querySelector('.run');
  const events=new AbortController();
  const on=(el,type,fn)=>el.addEventListener(type,fn,{signal:events.signal,passive:false});
  const keys=new Set(), runners=new Set(), captures=new Map(), camera=new Map();
  let axis=null, sx=0, sz=0, jumping=false;
  run.setAttribute('aria-pressed','false');

  function hold(id,down) {
    if(down) runners.add(id); else runners.delete(id);
    run.setAttribute('aria-pressed',String(runners.size>0));
  }
  on(root,'keydown',e=>{
    e.stopPropagation();
    if(e.ctrlKey||e.metaKey||e.altKey||e.isComposing||e.defaultPrevented) return;
    const code=e.code, el=e.target;
    if(el.isContentEditable||el.closest?.('input,textarea,select')) return;
    const activate=code==='Enter'||code==='Space'||code==='NumpadEnter';
    if(activate&&(el===run||el===jump)) {
      e.preventDefault();
      if(!e.repeat) {
        if(el===run) hold(code,true); else jumping=true;
      }
      return;
    }
    if(activate&&el.closest?.('button,a,[role="button"]')) return;
    const inspect=actions.inspecting();
    if(['KeyE','Enter','PageUp','PageDown','Home'].includes(code)||
      (inspect&&(code==='ArrowLeft'||code==='ArrowRight'))) {
      e.preventDefault();
      if(!e.repeat) actions.key(code);
    } else if(!inspect&&['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight','Space'].includes(code)) {
      e.preventDefault();
      if(e.repeat) return;
      if(code==='Space'&&!keys.has(code)) jumping=true;
      keys.add(code);
    }
  });
  on(root,'keyup',e=>{
    e.stopPropagation();
    keys.delete(e.code);
    if(runners.has(e.code)) hold(e.code,false);
  });
  // Assistive activation without a physical pointer or a key to hold.
  on(jump,'click',e=>{ if(!e.detail&&!e.pointerType) jumping=true; });
  on(run,'click',e=>{ if(!e.detail&&!e.pointerType) hold('toggle',!runners.has('toggle')); });

  function steer(x,z) {
    const length=Math.hypot(x,z), scale=length>5?Math.min(1,(length-5)/axis.range)/length:0;
    sx=x*scale; sz=z*scale;
    thumb.style.translate=`${sx*axis.range}px ${-sz*axis.range}px`;
  }
  function center() {
    axis=null; sx=sz=0;
    thumb.style.translate='';
  }
  function down(e) {
    const el=e.currentTarget, id=e.pointerId, x=e.clientX, y=e.clientY;
    if(e.button!==0||captures.has(id)||(el===stick&&axis)||(el===field&&camera.size===2)) return;
    e.preventDefault();
    el.setPointerCapture(id);
    captures.set(id,el);
    if(el===stick) {
      const rect=stick.getBoundingClientRect();
      axis={x:rect.left+rect.width/2,y:rect.top+rect.height/2,range:Math.max(1,rect.width*.28)};
      steer(x-axis.x,axis.y-y);
    } else if(el===run) hold(id,true);
    else if(el===jump) jumping=true;
    else {
      field.focus({preventScroll:true});
      for(const p of camera.values()) p.tap=false;
      camera.set(id,{x,y,tap:!camera.size});
    }
  }
  function move(e) {
    const id=e.pointerId, x=e.clientX, y=e.clientY;
    if(captures.get(id)===stick) return steer(x-axis.x,axis.y-y);
    const p=camera.get(id);
    if(!p) return;
    const dx=x-p.x, dy=y-p.y;
    if(p.tap&&dx*dx+dy*dy<36) return;
    p.tap=false;
    // Only canvas contacts participate in pinching, never the movement controls.
    if(camera.size===2) {
      for(const q of camera.values()) if(q!==p) {
        const before=Math.max(12,Math.hypot(p.x-q.x,p.y-q.y));
        const after=Math.max(12,Math.hypot(x-q.x,y-q.y));
        actions.zoom(before/after);
      }
    } else actions.turn(dx*.006,dy*.005);
    p.x=x; p.y=y;
  }
  function end(e) {
    const id=e.pointerId, el=captures.get(id);
    if(el!==e.currentTarget||e.type==='lostpointercapture'&&e.target!==el) return;
    captures.delete(id);
    if(el===stick) center();
    else if(el===run) hold(id,false);
    else if(el===field) {
      const p=camera.get(id);
      camera.delete(id);
      if(e.type==='pointerup'&&p.tap&&Math.hypot(e.clientX-p.x,e.clientY-p.y)<6)
        actions.pick(e.clientX,e.clientY);
    }
  }
  for(const el of [field,stick,jump,run]) {
    on(el,'pointerdown',down);
    for(const type of ['pointerup','pointercancel','lostpointercapture']) on(el,type,end);
    on(el,'contextmenu',e=>e.preventDefault());
  }
  on(stick,'pointermove',move);
  on(field,'pointermove',move);
  on(field,'wheel',e=>{
    e.preventDefault();
    const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?field.clientHeight:1);
    actions.zoom(Math.exp(Math.max(-.5,Math.min(.5,delta*.0015))));
  });

  const held=(a,b)=>keys.has(a)||keys.has(b);
  function read() {
    const x=sx+held('KeyD','ArrowRight')-held('KeyA','ArrowLeft');
    const z=sz+held('KeyW','ArrowUp')-held('KeyS','ArrowDown');
    const length=Math.max(1,Math.hypot(x,z)), press=jumping;
    jumping=false;
    return {x:x/length,z:z/length,run:runners.size>0||held('ShiftLeft','ShiftRight'),jump:press};
  }
  function clear() {
    keys.clear(); runners.clear(); jumping=false;
    run.setAttribute('aria-pressed','false');
    for(const [id,el] of captures) if(el.hasPointerCapture(id)) el.releasePointerCapture(id);
    captures.clear(); camera.clear(); center();
  }
  on(window,'blur',clear);
  on(document,'visibilitychange',()=>{ if(document.hidden) clear(); });
  on(root,'focusout',e=>{ if(e.relatedTarget&&!root.contains(e.relatedTarget)) clear(); });
  return {read,clear,dispose(){ events.abort(); clear(); }};
}
