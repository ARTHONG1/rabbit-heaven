import test from 'node:test';
import assert from 'node:assert/strict';

// Exercise the actual event loop and dialog handlers, without a browser or network.
globalThis.location=new URL('http://localhost/?solo&season=winter');
const noop=()=>{};
globalThis.matchMedia=()=>({matches:false,addEventListener:noop,removeEventListener:noop});
const {snowEvent}=await import('../src/snow-event.js');
const {CUR}=await import('../src/realm.js');
const {P,LOOK}=await import('../src/player.js');
const {waiting}=await import('../src/snow-store.js');

function setup(t){
  const nodes=new Map(), dialogs=[];
  function node(id){
    if(!nodes.has(id))nodes.set(id,{hidden:false,blur:noop,style:{},setAttribute:noop,insertAdjacentHTML:noop,querySelector:node});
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
  const home=CUR.W;
  t.after(()=>{CUR.W=home;P.lamb=false;});
  Object.assign(P,{x:0,z:68,lock2:false,level:0});
  const event=snowEvent(home,()=>!P.lock2);
  return {R,node,dialogs,event};
}

test('leaving heaven closes snow controls without losing costume controls',t=>{
  const {R,node,event}=setup(t);
  const menu=node('snow-menu'),lamb=node('snow-lamb'),home=CUR.W;
  event.update(R,1,true);menu.onclick();
  assert.equal(lamb.hidden,true);
  for(const NAME of ['hell','exile','block','lodge']){
    CUR.W={NAME};event.update(R,2,false);
    assert.equal(node('snow-tools').hidden,false);
    assert.equal(menu.hidden,true);assert.equal(lamb.hidden,false);
    menu.onclick();node('snow-build').onclick();
    assert.equal(node('snow-actions').hidden,true);
    assert.equal(lamb.hidden,false);
    lamb.onclick();assert.equal(P.lamb,true);
    lamb.onclick();assert.equal(P.lamb,false);
  }
  CUR.W=home;event.update(R,3,true);
  assert.equal(menu.hidden,false);node('snow-build').onclick();
  assert.equal(node('snow-roll').hidden,false);
  CUR.W={NAME:'hell'};event.update(R,4,false);
  assert.equal(node('snow-roll').hidden,true);
  assert.equal(menu.hidden,true);assert.equal(lamb.hidden,false);
});

for(const action of ['cancel','Escape','sprint']) test(`workshop ${action} ends the roll and releases movement`,t=>{
  const {R,node,dialogs,event}=setup(t);
  const sprint=action==='sprint';
  P.level=sprint?10:0;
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
