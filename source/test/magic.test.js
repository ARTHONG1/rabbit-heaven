import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.matchMedia = () => ({ matches:true });
globalThis.location = { hostname:'localhost', search:'' };
const { initMagic, magicActive } = await import('../src/magic.js');
const { CUR } = await import('../src/realm.js');
const { P } = await import('../src/player.js');

// 실제 석판의 시작·재도전 버튼과 퍼즐 검사를 가짜 시계로 구동한다.
function game(t) {
  let now=0;
  t.mock.timers.enable({ apis:['setInterval','setTimeout'] });
  t.mock.method(performance,'now',()=>now);
  const nodes=new Map(), warps=[];
  function node() {
    return {
      value:'', style:{}, dataset:{}, classList:{add(){},remove(){},toggle(){}},
      setAttribute(){}, addEventListener(){}, focus(){ this.onfocus?.(); },
      querySelectorAll(selector){
        if(selector==='input.c') return [...this.innerHTML.matchAll(/data-i="(\d)"/g)].map(([,i])=>({...node(),dataset:{i}}));
        return Array.from({length:selector==='.s'?8:10},node);
      },
    };
  }
  function get(id) {
    if(!nodes.has(id)) nodes.set(id,node());
    return nodes.get(id);
  }
  const card=get('div').firstChild=node();
  globalThis.document={getElementById:get,createElement:get,head:{appendChild(){}},body:{append(){}}};
  globalThis.window={__warp:dest=>warps.push(dest)};
  globalThis.addEventListener=()=>{};
  CUR.W={NAME:'exile'}; P.lock2=false;
  initMagic(); window.__magic.open();
  return {
    card, get, warps, start:()=>get('ms-go').onclick(),
    advance(ms,run=true){ now+=ms; if(run) t.mock.timers.tick(ms); },
  };
}

test('마방진은 8분 뒤 벌점 없이 재도전하고 새 8분 안에 완성하면 천국도로 간다', t=>{
  const g=game(t);
  assert.match(g.card.innerHTML,/8분 안에/);
  g.start(); assert.equal(g.get('ms-t').textContent,'8:00');
  g.advance(300000); assert.equal(g.get('ms-t').textContent,'3:00');
  g.advance(170000); assert.match(g.get('ms-guide').textContent,/15로 맞춰/);
  g.advance(10000); assert.equal(magicActive(),false);
  assert.match(g.card.innerHTML,/시간이 다 됐어요.*벌점은 없어요.*다시 도전/s);
  assert.deepEqual(g.warps,[]);
  g.start(); assert.equal(g.get('ms-t').textContent,'8:00');
  g.advance(479999); window.__magic.fill();
  assert.match(g.card.innerHTML,/마방진 완성/);
  g.advance(2200); assert.deepEqual(g.warps,['heaven']);
});

test('마방진 8분 마감과 정답 입력이 겹치면 시계 갱신 전에도 재도전으로 판정한다', t=>{
  const g=game(t); g.start();
  g.advance(480000,false); window.__magic.fill();
  assert.match(g.card.innerHTML,/다시 도전/);
  g.advance(2200); assert.deepEqual(g.warps,[]);
});
