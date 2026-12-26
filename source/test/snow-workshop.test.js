import test from 'node:test';
import assert from 'node:assert/strict';

// Exercise the actual event loop and dialog handlers, without a browser or network.
globalThis.location=new URL('http://localhost/?solo&season=winter');
const noop=()=>{};
globalThis.matchMedia=()=>({matches:false,addEventListener:noop,removeEventListener:noop});
const {snowEvent}=await import('../src/snow-event.js');
const {P,LOOK}=await import('../src/player.js');
const {waiting}=await import('../src/snow-store.js');

for(const action of ['cancel','Escape','sprint']) test(`workshop ${action} ends the roll and releases movement`,t=>{
  const nodes=new Map(), dialogs=[];
  function node(id){
    if(!nodes.has(id))nodes.set(id,{style:{},setAttribute:noop,insertAdjacentHTML:noop,querySelector:node});
    return nodes.get(id);
  }
  Object.assign(globalThis,{
    addEventListener:noop,devicePixelRatio:1,requestAnimationFrame:noop,cancelAnimationFrame:noop,
    ResizeObserver:class { observe(){} disconnect(){} },
    document:{hidden:true,getElementById:node,body:{append:d=>dialogs.push(d)},
      createElement:()=>({setAttribute:noop,querySelector:node,showModal:noop,close:noop,remove:noop})}
  });
  node('canvas').getContext=()=>new Proxy({createRadialGradient:()=>({addColorStop:noop})},
    {get:(obj,key)=>obj[key]??noop});
  t.after(()=>clearTimeout(node('toast')._h));
  const R={gl:true,addDynamic:(_,n)=>({arr:new Float32Array(8*n),count:0})};
  const sprint=action==='sprint';
  Object.assign(P,{x:0,z:68,lock2:false,level:sprint?10:0});
  const event=snowEvent({groundY:()=>0},()=>!P.lock2);
  node('snow-build').onclick();
  P.speed=sprint?45:7.5;
  for(let i=1;i<=(sprint?18:40);i++){P.z-=sprint?2.25:1;event.update(R,i,true);}
  if(sprint)assert(dialogs[0].innerHTML.includes(`눈사람 ${[5.4,6,6.6][LOOK>>6]}배`));
  assert.equal(event.modal,'workshop');
  if(action==='Escape')dialogs[0].oncancel({preventDefault:noop});
  else node('.sk-cancel').onclick();
  for(let i=41;i<=45;i++){P.z--;event.update(R,i,true);}
  assert.equal(dialogs.length,1,'continued movement must not reopen the workshop');
  assert.equal(event.modal,'');assert.equal(P.lock2,false);
  assert.equal(node('snow-roll').hidden,true);assert.equal(node('snow-menu').hidden,false);
  assert.equal(waiting(),0);
  node('snow-build').onclick();event.update(R,46,true);
  assert.equal(node('progress').value,0);assert.equal(dialogs.length,1);
});
