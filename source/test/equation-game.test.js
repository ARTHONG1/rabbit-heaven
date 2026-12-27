import {test} from 'node:test';
import assert from 'node:assert/strict';
import {setImmediate} from 'node:timers/promises';
import {EquationDuel} from '../src/equation-game.js';
import {checkSecret,lights} from '../src/equation-rules.js';

const A = '12×13=156', B = '12+3=18−3', X = '1234=5678', Y = '11113=156';
const pair = fn => [1,2].map(side => new EquationDuel(side,42,0,fn));
const wire = game => JSON.parse(JSON.stringify(game.packet()));
const done = games => games.every(g=>g.confirmed);
const playing = games => games.every(g=>g.phase==='guess');
async function until(games,condition=done,t=10,edit=()=>{}) {
  const [a,b] = games;
  for(let i=0; i<1000; i++) {
    if (condition(games)) return;
    const left=wire(a), right=wire(b);
    edit(left,right);
    if (!right.ack) b.receive(left,t);
    if (!left.ack) a.receive(right,t);
    await setImmediate();
  }
  assert.fail(JSON.stringify(games.map(wire)));
}
async function start(fn) {
  const games=pair(fn);
  games[0].submit(A,1); games[1].submit(B,1);
  await until(games,playing);
  return games;
}
function result(games,reason,winner=0) {
  for(const g of games) {
    assert.equal(g.confirmed,true);
    assert.deepEqual(g.outcome,{result:reason,winner});
    assert.equal(g.submit(X,100),false);
    assert.equal(g.resign(100),false);
    assert.equal(wire(g).ack,`${reason}:${winner}`);
  }
}

test('설정·추측 첫 제출만 확정, 상대 제출 전 비공개, 대기 신호는 반복 응답하지 않는다',async()=>{
  let callbacks=0;
  const games=pair(()=>callbacks++), [a,b]=games;
  for(const s of [X,'2+3=4+1=5','123456789',null]) assert.equal(a.submit(s,0),false);
  assert.equal(a.submit('１２＊１３＝１５６',0),true);
  assert.equal(a.submit(B,1),false);
  await until(games,()=>b.view(5).peerReady);
  assert.equal(a.mySecret,A);
  assert.ok(!JSON.stringify(wire(a)).includes(A));
  assert.ok(!('salt' in wire(a)));
  assert.equal(b.submit(B,6),true);
  await until(games,playing);
  assert.equal(callbacks,2);
  assert.equal(a.submit(X,11),true);
  assert.equal(a.submit(B,12),false);
  b.receive(wire(a),12);
  assert.equal(b.view(12).peerReady,true);
  const before=b.position;
  for(let i=0;i<10;i++) {
    const m=wire(a);
    assert.equal(m.guess,undefined);
    assert.equal(b.receive(m,13),true);
    assert.equal(b.position,before);
  }
  assert.equal(callbacks,2);
  assert.equal(b.submit('1234==678',14),false);
  assert.equal(b.submit(Y,15),true);
  await until(games,gs=>gs.every(g=>g.round===2),16,(l,r)=>{
    for(const m of [l,r]) assert.equal(m.reveal,undefined);
  });
  assert.deepEqual(a.history,[{guess:X,colors:lights(B,X)}]);
  assert.deepEqual(b.history,[{guess:Y,colors:lights(A,Y)}]);
  assert.equal(a.view(16).peerGuess,undefined);
  assert.equal(callbacks,2);
  a.submit('12+3=18-3',17); b.submit(X,18);
  await until(games,done,19);
  result(games,'solve',1);
  assert.equal(callbacks,4);
  assert.equal(a.peerSecret,B);
  assert.equal(b.peerSecret,A);
});

test('만료 시 유효한 초안만 확정, 미제출 쪽만 단서 없음, 두 차례 연속 동시 미제출',async()=>{
  const games=pair(),[a,b]=games;
  a.draft('12*13=156'); b.draft(X);
  assert.equal(a.view(299999).ms,1);
  assert.equal(a.expire(299999),false);
  assert.equal(a.submit(B,300000),false);
  for(const g of games){
    assert.equal(g.expire(300000),true);
    assert.equal(g.expire(300000),false);
    assert.equal(checkSecret(g.mySecret),'');
  }
  assert.equal(a.mySecret,A);
  await until(games,playing,300000);
  for(let i=1;i<=4;i++) {
    const t=300000*(1+i);
    if(i===2) b.submit(Y,t-1);
    for(const g of games) g.expire(t);
    await until(games,gs=>i===4 ? done(gs) : gs.every(g=>g.round===i+1),t);
    assert.deepEqual(a.history.at(-1),{guess:'',colors:''});
    if(i===2) assert.equal(b.history.at(-1).colors,lights(A,Y));
  }
  result(games,'idle');
  assert.equal(wire(a).reveal,undefined);
});

test('한쪽 정답이어도 상대의 제한 시간 보장, 마지막 영수증 유실 복구',async()=>{
  const games=await start(),[a,b]=games;
  b.submit(A,20); a.receive(wire(b),30);
  assert.equal(a.expire(a.started+299999),false);
  assert.equal(b.history.length,0);
  a.expire(a.started+300000);
  await until(games,gs=>gs.some(g=>g.confirmed),300010);
  const [first,other]=games[0].confirmed ? games : [b,a];
  assert.equal(other.confirmed,false);
  assert.ok(wire(first).ack); // first receipt dropped
  const retry=wire(other);
  assert.equal(retry.ack,undefined);
  assert.equal(retry.key,first.key);
  assert.equal(other.receive(wire(first),300400),true);
  result(games,'solve',2);
  assert.deepEqual(a.history.at(-1),{guess:'',colors:''});
});

test('유실·중복·역순에도 동시 정답 재대결 두 번을 거쳐 한 번만 정산',async()=>{
  const games=pair(),queue=[];
  let seed=827;
  const rand=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32;
  const matches=new Set();
  for(let t=1;t<=2000&&!done(games);t++) {
    for(const g of games) {
      if(g.phase==='setup' && !g.locked) {
        assert.equal(g.mySecret+g.peerSecret,'');
        assert.equal(g.history.length,0);
        assert.equal(g.round,1);
        assert.equal(g.outcome,null);
        matches.add(g.match);
        g.submit(g.side===1 ? A : B,t);
      } else if (!g.locked) g.submit(g.round<4 || (g.match===3 && g.side===2) ? X : g.side===1 ? B : A,t);
      if(rand()>.35) queue.push([games[g.peer-1],wire(g)]);
    }
    while(queue.length && rand()>.15) {
      const [[to,m]]=queue.splice(Math.floor(rand()*queue.length),1);
      to.receive(m,t);
      assert.equal(to.receive(m,t),false);
    }
    await setImmediate();
  }
  assert.deepEqual([...matches],[1,2,3]);
  result(games,'solve',1);
});

test('규칙·대결·판·차례·추측 검사 및 변조된 비밀 식/판정 무효',async()=>{
  for(const bad of ['secret','salt','colors','proof']) {
    const games=await start(),[a,b]=games;
    a.submit(X,11); b.submit(Y,11);
    a.receive(wire(b),12);
    const packet=wire(a);
    for(const change of [{key:99},{v:99},{match:3},{round:9},{guess:'123456789'},{guess:'1+1=2=123'}]) {
      assert.equal(b.receive({...packet,...change},13),false);
    }
    b.receive(packet,13);
    await until(games,gs=>gs.every(g=>g.round===2),14,(l,r)=>{
      if(bad==='colors' && r.colors) r.colors='YYYYYYYYY';
    });
    a.submit(B,15); b.submit(X,15);
    await until(games,done,16,(l,r)=>{
      if (bad==='secret' && r.reveal) r.reveal.secret=A;
      if (bad==='salt' && r.reveal) r.reveal.salt='f'.repeat(32);
      if (bad==='proof' && r.proof) r.proof='f'.repeat(64);
    });
    result(games,'void');
  }
});

test('기권·동시 기권·상호 동의 종료는 원문을 주고받지 않는다',async()=>{
  for(const action of ['resign','both','agree']) {
    const games=await start(),[a,b]=games;
    if(action==='agree') {
      assert.equal(a.agree(12),true);
      b.receive(wire(a),13);
      assert.equal(b.view(13).theirEnd,true);
      assert.equal(b.outcome,null);
      assert.equal(b.agree(14),true);
    } else {
      a.resign(12);
      if(action==='both') b.resign(12);
    }
    await until(games,done,15);
    result(games,action==='agree' ? 'agree':'resign',action==='resign'?2:0);
    for(const g of games) assert.equal(wire(g).reveal,undefined);
  }
});
