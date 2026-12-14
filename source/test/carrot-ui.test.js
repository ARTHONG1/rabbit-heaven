import test from 'node:test';
import assert from 'node:assert/strict';
import {createCarrotUI} from '../src/carrot-ui.js';
import {newGame,autoMove,resolveRound} from '../src/carrot-game.js';

// Only the DOM surface used by the game controls. No browser or timers needed.
function node() {
  const children=new Map(),classes=new Set();
  return {
    style:{}, firstElementChild:{}, setAttribute(){}, replaceChildren(){},
    querySelector(key) {
      if (!children.has(key)) children.set(key,node());
      return children.get(key);
    },
    querySelectorAll(key) { return Array.from({length:key==='[data-card]'?6:3},(_,i)=>this.querySelector(key+i)); },
    classList:{toggle:(name,on)=>on?classes.add(name):classes.delete(name), contains:name=>classes.has(name)},
    showModal(){this.open=true;}, close(){this.open=false;}
  };
}

test('25-second clock prompts only unfinished players for the remaining action at 10 seconds', t=>{
  const old=globalThis.document;
  globalThis.document={};
  t.after(()=>{ if (old===undefined) delete globalThis.document; else globalThis.document=old; });
  const root=node(), get=key=>root.querySelector(key), clock=get('.cg-clock'), tip=get('.cg-tip');
  const state=newGame([0,1,2]);
  const view=createCarrotUI({root,me:0,players:state.players,submit:()=>true});
  const update=(seconds,locked=false)=>view.update({phase:'pick',state,seconds,count:0,locked,gone:new Set(),quits:new Set()});
  update(25);
  assert.equal(clock.firstElementChild.textContent,'25초');
  assert.equal(clock.querySelector('i').style.width,'100%');
  update(10.01);
  assert.equal(clock.firstElementChild.textContent,'11초');
  assert.ok(!clock.classList.contains('cg-low'));
  update(10);
  assert.equal(clock.firstElementChild.textContent,'서둘러요! 10초');
  assert.ok(clock.classList.contains('cg-low'));
  assert.equal(clock.querySelector('i').style.width,'40%');
  assert.match(tip.textContent,/바구니와 카드.*자동 선택/);
  get('[data-card]0').onclick();
  assert.match(tip.textContent,/바구니를 골라요/);
  get('[data-basket]0').onclick();
  assert.match(tip.textContent,/넣기 버튼/);
  get('[data-confirm]').onclick();
  update(10,true);
  assert.equal(clock.firstElementChild.textContent,'10초');
  assert.ok(!clock.classList.contains('cg-low'));
  assert.match(tip.textContent,/친구들을 기다려요/);
  view.destroy();
});

test('Escape defaults to continue, does not stop the clock, and switches to observer exit', t=>{
  const old=globalThis.document;
  globalThis.document={};
  t.after(()=>{ if (old===undefined) delete globalThis.document; else globalThis.document=old; });
  const root=node(), get=key=>root.querySelector(key), dialog=get('dialog');
  let exits=0;
  const game=newGame([0,1,2]);
  const view=createCarrotUI({root,me:0,players:game.players,exile:true,leave:()=>exits++});
  const update=(state,seconds,phase='pick')=>view.update({phase,state,seconds,count:0,locked:seconds<=0,gone:new Set(),quits:new Set()});
  assert.match(root.innerHTML,/기권하면 패배해요/);
  assert.match(root.innerHTML,/유배지에서 지면 게임 아웃/);
  assert.match(root.innerHTML,/autofocus>계속하기/);
  update(game,25); view.escape();
  assert.ok(dialog.open);
  update(game,5);
  assert.match(get('.cg-clock').firstElementChild.textContent,/서둘러요! 5초/);
  dialog.querySelector('button').onclick(); assert.ok(!dialog.open && !exits);
  update(game,0); assert.ok(get('[data-card]0').disabled);
  const next=resolveRound(game,game.players.map(p=>autoMove(game,p.id)));
  update(next,4,'show'); assert.match(get('.cg-tip').textContent,/자동 선택/);
  update(next,25); assert.match(get('.cg-tip').textContent,/기권패/);
  get('[data-basket]0').onclick();
  update(next,10); assert.match(get('.cg-tip').textContent,/카드를 골라요.*기권패/);
  get('.cg-exit').onclick(); assert.ok(dialog.open);
  Object.assign(next.players[0],{hp:0,out:2});
  update(next,2,'open');
  assert.ok(!dialog.open && !exits);
  assert.equal(get('.cg-exit').textContent,'관전 종료');
  view.escape(); assert.equal(exits,1);
  view.destroy();
});
