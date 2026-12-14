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
    get, card, events, state, launch,
    duel:(onSubmit=()=>events.push('submit'))=>guguBattle(42,'19단',score=>events.push(score),{
      onSubmit, onResign:()=>events.push('resign'),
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

test('대결 30초 무응답은 풀이 힌트만 표시하고 150초에 0점을 확정한다', t=>{
  const g=game(t); g.duel();
  assert.equal(g.get('gg-t').textContent,'150초');
  g.advance(29999); g.answer(''); g.pad('1');
  assert.doesNotMatch(g.get('gg-clock').textContent,/힌트|패배/);
  g.advance(1);
  assert.match(g.get('gg-clock').textContent,/힌트:.*\+/);
  assert.equal(g.state().lives,3); assert.equal(g.get('gg-in').value,'1');
  g.advance(110000);
  assert.equal(g.get('gg-t').textContent,'10초');
  assert.match(g.get('gg-clock').textContent,/확인/);
  g.advance(9999); assert.deepEqual(g.events,[]);
  g.advance(1,false); g.pad('ok'); // 갱신 전이어도 마감 후 제출은 무효
  assert.deepEqual(g.events,[0]);
  assert.equal(guguActive(),false); assert.equal(P.lock2,false);
});

test('정답과 오답 모두 점수를 보내고 제출 시각부터 힌트까지 30초를 다시 센다', t=>{
  const g=game(t); g.duel(score=>g.events.push(['submit',score]));
  g.advance(30000); g.answer();
  assert.doesNotMatch(g.get('gg-clock').textContent,/힌트/);
  g.advance(29999); assert.doesNotMatch(g.get('gg-clock').textContent,/힌트/);
  g.advance(1); assert.match(g.get('gg-clock').textContent,/힌트/);
  g.pad('0'); g.pad('ok'); g.pad('ok');
  assert.equal(g.state().lives,2);
  assert.doesNotMatch(g.get('gg-clock').textContent,/힌트/);
  g.advance(30000); assert.match(g.get('gg-clock').textContent,/힌트/);
  g.advance(60000);
  assert.deepEqual(g.events,[['submit',10],['submit',10],10]);
});

test('마지막 오답도 먼저 제출하고 점수 확정 후에는 시간패가 없다', t=>{
  const g=game(t); g.duel(); g.answer();
  for(let i=0;i<3;i++){ g.answer(0); g.advance(900); }
  g.advance(150000);
  assert.deepEqual(g.events,['submit','submit','submit','submit',10]);
});

test('Esc와 기권은 확인 후에만 적용하고 취소해도 시계가 흐른다', t=>{
  const g=game(t); g.duel(); g.esc();
  assert.ok(g.get('gg-confirm').open);
  g.get('gg-continue').onclick(); g.get('gg-x').onclick(); g.esc();
  assert.equal(g.get('gg-confirm').open,false);
  g.esc(); g.advance(140000);
  assert.match(g.get('gg-reminder').textContent,/10초/);
  g.advance(10000);
  assert.equal(g.get('gg-confirm').open,false);
  assert.deepEqual(g.events,[0]);
  g.duel(); g.get('gg-x').onclick(); g.get('gg-resign').onclick(); g.advance(150000);
  assert.deepEqual(g.events,[0,'resign']);
});

test('150초 마감 시 점수 판정이 기권보다 우선한다', t=>{
  const g=game(t); g.duel();
  for(const ms of [20000,20000,20000,15000]){ g.advance(ms); g.answer(); }
  const score=g.state().score;
  g.esc(); g.advance(75000,false); g.get('gg-resign').onclick();
  assert.deepEqual(g.events,['submit','submit','submit','submit',score]);
});

test('외부 종료는 오답 표시나 제출 콜백 도중에도 안전하며 결과를 보내지 않는다', t=>{
  const g=game(t); g.duel(); g.answer(0); g.esc();
  stopGuguBattle(); stopGuguBattle();
  assert.equal(g.get('gg-confirm').open,false);
  g.duel(stopGuguBattle); g.answer(); g.advance(150000);
  assert.equal(guguActive(),false);
  assert.deepEqual(g.events,['submit']);
});

test('혼자 150초 생존은 정답이 있어야 성장하고 목숨 소진은 패배다', t=>{
  const g=game(t); g.solo(); stopGuguBattle(); g.advance(100000);
  assert.ok(guguActive()); assert.match(g.get('gg-clock').textContent,/힌트/);
  g.advance(50000);
  assert.match(g.card.innerHTML,/정답이 없어요/);
  assert.equal(P.level,2); assert.equal(P.travel,false);
  g.solo(); g.answer(); g.advance(150000);
  assert.equal(P.level,3);
  g.solo(); g.answer();
  for(let i=0;i<3;i++){ g.answer(0); g.advance(900); }
  assert.equal(P.level,0); assert.equal(P.travel,true);
});

test('혼자 하기 새 최고 기록은 기존 100초 기록과 따로 읽고 쓴다', t=>{
  const old='rabbit-heaven-gugu-best', storage=new Map([[old,'999']]);
  const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  t.after(()=>{ if(original) Object.defineProperty(globalThis,'localStorage',original); else delete globalThis.localStorage; });
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:key=>storage.get(key), setItem:(key,n)=>storage.set(key,String(n)),
  }});
  const g=game(t); g.launch();
  assert.match(g.card.innerHTML,/150초/);
  assert.match(g.card.innerHTML,/최고 기록<b>0점/);
  g.get('gg-go').onclick(); g.answer(); g.advance(150000);
  assert.match(g.card.innerHTML,/150초 도전 성공/);
  assert.equal(storage.get(old),'999'); assert.equal(storage.get(old+'-150s'),'10');
  g.launch(); assert.match(g.card.innerHTML,/최고 기록<b>10점/);
});
