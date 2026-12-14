import test from 'node:test';
import assert from 'node:assert/strict';

// 실제 게임의 입구, 키보드, 숫자판, 콜백을 가짜 화면과 시계로 구동한다.
globalThis.matchMedia = () => ({ matches:true });
globalThis.location = { hostname:'localhost', search:'' };
const { initGugu, guguBattle, guguActive, stopGuguBattle } = await import('../src/gugu.js');
const { P } = await import('../src/player.js');

function game(t) {
  let now=0, keydown;
  t.mock.timers.enable({ apis:['setTimeout'] });
  t.mock.method(performance,'now',()=>now);
  const nodes=new Map(), events=[];
  function get(id) {
    if(!nodes.has(id)) nodes.set(id, {
      style:{}, classList:{toggle(){}}, setAttribute(){}, focus(){},
      querySelector:s=>get(s.replace(/^#/,'')),
      showModal(){ this.open=true; }, close(){ this.open=false; },
    });
    return nodes.get(id);
  }
  const card=get('gg').firstChild=get('card');
  globalThis.document={getElementById:get,createElement:get,head:{append(){}},body:{insertAdjacentHTML(){}}};
  globalThis.addEventListener=(_,fn)=>{ keydown=fn; };
  globalThis.window={};
  P.level=2; P.travel=false;
  const launch=initGugu(()=>false);
  t.after(()=>{ stopGuguBattle(); });
  const state=window.__gugu.get;
  return {
    get, card, events, state,
    duel:(onSubmit=()=>events.push('submit'))=>guguBattle(42,'19단',score=>events.push(score),{
      onSubmit, onResign:()=>events.push('resign'), onTimeout:()=>events.push('timeout'),
    }),
    solo(){ launch(); get('gg-go').onclick(); },
    advance(ms,run=true){ now+=ms; if(run) t.mock.timers.tick(ms); },
    esc:()=>keydown({code:'Escape',preventDefault(){},stopImmediatePropagation(){}}),
    pad:k=>get('.pad').onclick({target:{dataset:{k}}}),
    answer(value=state().a*state().b){
      get('gg-in').value=String(value);
      get('gg-in').onkeydown({key:'Enter',preventDefault(){}});
    },
  };
}

test('빈 답안과 숫자 입력은 25초를 연장하지 않고 마지막 5초에 경고한다', t=>{
  const g=game(t); g.duel();
  g.advance(20000); g.answer(''); g.pad('1');
  assert.match(g.get('gg-clock').textContent,/5초.*지금 제출/);
  g.advance(4999); assert.deepEqual(g.events,[]);
  g.advance(1,false); g.pad('ok'); // 화면 갱신보다 입력이 먼저 와도 마감 후 제출은 무효
  assert.deepEqual(g.events,['timeout']);
  assert.equal(guguActive(),false); assert.equal(P.lock2,false);
});

test('정답과 오답 모두 제출 시각부터 25초를 다시 센다', t=>{
  const g=game(t); g.duel();
  g.advance(24999); g.answer();
  g.advance(24999); g.pad('0'); g.pad('ok'); g.pad('ok');
  assert.equal(g.state().lives,2);
  assert.match(g.get('gg-clock').textContent,/25초/);
  g.advance(24999); assert.deepEqual(g.events,['submit','submit']);
  g.advance(1); assert.deepEqual(g.events,['submit','submit','timeout']);
});

test('마지막 오답도 먼저 제출하고 점수 확정 후에는 시간패가 없다', t=>{
  const g=game(t); g.duel(); g.answer();
  for(let i=0;i<3;i++){ g.answer(0); g.advance(900); }
  g.advance(100000);
  assert.deepEqual(g.events,['submit','submit','submit','submit',10]);
});

test('Esc와 기권은 확인 후에만 적용하고 취소해도 시계가 흐른다', t=>{
  const g=game(t); g.duel(); g.esc();
  assert.ok(g.get('gg-confirm').open);
  g.get('gg-continue').onclick(); g.get('gg-x').onclick(); g.esc();
  assert.equal(g.get('gg-confirm').open,false);
  g.esc(); g.advance(25000);
  assert.equal(g.get('gg-confirm').open,false);
  assert.deepEqual(g.events,['timeout']);
  g.duel(); g.get('gg-x').onclick(); g.get('gg-resign').onclick(); g.advance(100000);
  assert.deepEqual(g.events,['timeout','resign']);
});

test('100초와 미제출이 동시에 마감되면 점수 판정이 기권보다 우선한다', t=>{
  const g=game(t); g.duel();
  for(const ms of [20000,20000,20000,15000]){ g.advance(ms); g.answer(); }
  const score=g.state().score;
  g.esc(); g.advance(25000,false); g.get('gg-resign').onclick();
  assert.deepEqual(g.events,['submit','submit','submit','submit',score]);
});

test('외부 종료는 오답 표시나 제출 콜백 도중에도 안전하며 결과를 보내지 않는다', t=>{
  const g=game(t); g.duel(); g.answer(0); g.esc();
  stopGuguBattle(); stopGuguBattle();
  assert.equal(g.get('gg-confirm').open,false);
  g.duel(stopGuguBattle); g.answer(); g.advance(100000);
  assert.equal(guguActive(),false);
  assert.deepEqual(g.events,['submit']);
});

test('혼자 100초 생존은 정답이 있어야 성장하고 목숨 소진은 패배다', t=>{
  const g=game(t); g.solo(); stopGuguBattle(); g.advance(100000);
  assert.match(g.card.innerHTML,/정답이 없어요/);
  assert.equal(P.level,2); assert.equal(P.travel,false);
  g.solo(); g.answer(); g.advance(100000);
  assert.equal(P.level,3);
  g.solo(); g.answer();
  for(let i=0;i<3;i++){ g.answer(0); g.advance(900); }
  assert.equal(P.level,0); assert.equal(P.travel,true);
});
