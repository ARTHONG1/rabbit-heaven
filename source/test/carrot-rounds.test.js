import test from 'node:test';
import assert from 'node:assert/strict';
import {Rounds} from '../src/carrot-rounds.js';
import {rankPair} from '../src/carrot-rank.js';
import {schools} from '../src/schools.js';

function match(n) {
  const ids=Array.from({length:n},(_,i)=>i),q=[];
  const clients=ids.map(id=>new Rounds(ids,id,0,(to,m)=>q.push([to,{...structuredClone(m),from:id}])));
  let now=0;
  const run=(ms,skip=()=>false)=>{
    const end=now+ms;
    while(now<end) {
      now+=100;
      for (const c of clients) c.tick(now);
      while(q.length) {
        const [id,msg]=q.shift();
        if (!skip(id,msg)) { clients[id].receive(msg,now); clients[id].receive(msg,now); }
      }
    }
  };
  return {clients,run,submit:(id,basket=0,card=1)=>clients[id].submit({basket,card},now)};
}
test('choices stay private until ready, no revision, timeout supplies missing move',()=>{
  const {clients,run,submit}=match(3);
  assert.equal(submit(1,1,2),true);assert.equal(submit(1,2,1),false);assert.equal(submit(2,12),false);
  run(24900,(to,m)=>{assert.equal(m.basket,undefined);assert.equal(m.card,undefined);return false;});
  for(const c of clients) assert.equal(c.count,1);
  run(800); assert.equal(clients[0].turn,0); run(1500);
  assert.deepEqual(clients[0].state.baskets,[2,2,0]);assert.equal(clients[2].state.last.moves.filter(m=>m.auto).length,2);
});
test('missed reveal repaired from public moves, ignores replays and invalid frames',()=>{
  const {clients,run,submit}=match(5);
  for (const c of clients) submit(c.me,0,3);
  let old;run(2500,(id,m)=>{if(m.phase==='pick')old=m;return id===2 && m.phase==='show';});
  assert.equal(clients[2].turn,0);run(1800);assert.equal(clients[2].turn,1);
  clients[2].receive(old,4400);
  clients[2].receive({...old,base:1,log:[[[],[]]]},4500);
  for (const c of clients) {assert.deepEqual(c.state,clients[0].state);assert.equal(c.state.players[0].hp,2);}
});
test('successor continues after disconnect, no school credit; one alone stops',()=>{
  const {clients,run,submit}=match(3);
  run(9200,(id,m)=>id===0||m.from===0);
  assert.ok(clients[1].own);assert.equal(clients[2].leader,1);
  submit(1);submit(2);run(2000,(id,m)=>id===0||m.from===0);
  assert.deepEqual(clients[1].state,clients[2].state);assert.equal(clients[1].state.players[0].hp,0);
  assert.ok(clients[2].dirty);clients[1].leave();run(100);assert.ok(clients[2].abort);
});
for (const n of [3,5,8]) test(`full game agrees on all ${n} screens`,()=>{
  const {clients,run,submit}=match(n);
  for (let s=0;s<1000&&!clients.every(c=>c.done);s++) {
    for (const c of clients) if (c.phase==='pick' && !c.choice) submit(c.me,c.me%3,c.state.players[c.me].cards.at(-1));
    run(100);
  }
  assert.ok(clients[0].turn<=12);assert.ok(clients[0].state.result);
  for(const c of clients) {assert.ok(c.done && !c.dirty);assert.deepEqual(c.state,clients[0].state);}
});
test('one different consenting school only, never same school, private winner, tie or interrupted match',()=>{
  const [a,b,c]=schools.slice(0,3).map(p=>p.id);
  const list=[0,a,a,b,c].map((school,id)=>({id,school}));
  assert.deepEqual(rankPair(list,2,false),[list[2],list[3]]);
  assert.equal(rankPair(list.slice(0,3),1,false),null);
  for(const winner of [0,null,55]) assert.equal(rankPair(list,winner,false),null);
  assert.equal(rankPair(list,1,true),null);
});

test('deadline closes local inputs, allows in-flight confirmations for one second only',()=>{
  const {clients,run,submit}=match(3);
  run(24900);
  assert.ok(submit(1,1,3));
  let delayed;
  run(100,(_,m)=>{ if (m.from===1 && m.ready) { delayed=m; return true; } });
  assert.ok(delayed); assert.equal(submit(0),false); assert.equal(submit(2),false);
  clients[0].receive(delayed,25300);
  clients[0].receive({...delayed,from:2,at:25000},25400);
  clients[0].receive({...delayed,from:2},26001);
  assert.deepEqual([...clients[0].ready],[1]);
  run(1700);
  for (const c of clients) {
    assert.equal(c.state.last.moves[1].auto,false);
    assert.equal(c.state.last.moves[2].auto,true);
    assert.ok(c.dirty);
  }
});

test('quitting leader transfers play, timed choices and last standing win exactly once',()=>{
  const {clients,run,submit}=match(4);
  run(11000); submit(1,2); submit(2,1);
  assert.equal(clients[0].leave(true),true);
  assert.equal(clients[0].leave(true),false);
  run(400);
  assert.ok(clients[1].own); assert.equal(clients[1].due,25000);
  submit(3); run(800);
  for (const c of clients.slice(1)) {
    assert.equal(c.state.players[0].forfeit,'quit'); assert.ok(c.dirty);
    assert.deepEqual(c.state.baskets,[1,1,1]);
  }
  clients[2].leave(true); clients[3].leave(true); run(5000);
  const winner=clients[1];
  assert.ok(winner.done && !winner.abort);
  assert.equal(winner.state.result.winner,1);
  assert.equal(winner.state.result.loser,null);
  assert.equal(winner.leave(true),false);
  assert.equal(winner.turn,2);
});

test('all active players can forfeit simultaneously without awarding an observer',()=>{
  const {clients,run}=match(3);
  for (const c of clients) Object.assign(c.state.players[0],{hp:0,out:1});
  clients[1].leave(true); clients[2].leave(true); run(5000);
  assert.ok(clients[0].done);
  assert.equal(clients[0].state.result.winner,null);
  assert.equal(clients[0].state.result.loser,null);
});

test('leaving as an eliminated observer is not a forfeit and preserves natural standings',()=>{
  const {clients,run,submit}=match(3);
  for (const c of clients) {
    Object.assign(c.state.players[0],{hp:0,out:1});
    c.state.round=2; c.state.players[1].hp=1; c.state.baskets[0]=13;
  }
  assert.equal(clients[0].leave(true),false);
  run(100); submit(1); submit(2,2); run(5000);
  for (const c of clients.slice(1)) {
    assert.equal(c.quits.size,0); assert.ok(c.done);
    assert.equal(c.state.result.winner,2);
    assert.equal(c.state.result.loser,0);
    assert.equal(c.state.players[0].forfeit,undefined);
  }
});

test('timeout host hands off the second reveal; non-submitters lose, survivor wins',()=>{
  const {clients,run,submit}=match(3);
  run(30500); submit(2,2);
  run(27000);
  for (const c of clients) {
    assert.equal(c.state.players[0].forfeit,'timeout');
    assert.equal(c.state.players[1].forfeit,'timeout');
    assert.equal(c.state.result.winner,2);
  }
  clients[0].leave(); clients[1].leave(); run(5000);
  assert.ok(clients[2].own && clients[2].done && clients[2].dirty);
  assert.equal(clients[2].state.result.loser,null);
});

test('timeout exit with two players remaining keeps the next round playable',()=>{
  const {clients,run,submit}=match(3);
  run(30400); submit(1); submit(2);
  run(27000);
  assert.equal(clients[0].mine.forfeit,'timeout');
  clients[0].leave(); run(4500);
  assert.ok(clients[1].own && submit(1,1,2) && submit(2,2,2));
  run(1200);
  assert.equal(clients[1].turn,3);
  assert.deepEqual(clients[1].state,clients[2].state);
});

test('stale heartbeats and a missing reveal do not turn a disconnect into a second miss',()=>{
  const {clients,run,submit}=match(3);
  run(30500); submit(0); submit(1); submit(2);
  run(10000,(id,m)=>m.from===1 && m.basket!==undefined || id===1 && m.phase==='open');
  assert.ok(!clients[0].state.players[1].forfeit);
  assert.ok(!clients[0].done);
});

test('a stale frame never extends input, and a recorded result outranks a late resignation',()=>{
  const {clients,run,submit}=match(3);
  const old={...clients[0].frame(0),from:0,base:0,log:[]};
  run(10000);clients[1].receive(old,10000);
  assert.equal(clients[1].due,25000);
  for (const c of clients) { c.state.round=12; c.state.players[2].hp=2; c.state.players[1].hp=1; submit(c.me); }
  run(1000);
  for (const c of clients) { assert.equal(c.state.result.winner,0); assert.equal(c.leave(true),false); }
  clients[0].receive({type:'exit',from:1,quit:true,turn:0},11001);
  run(5000);
  assert.ok(clients[0].done); assert.equal(clients[0].state.result.loser,1);
});

test('silent peers disconnect rather than giving a lone device a timeout victory',()=>{
  const {clients,run,submit}=match(3);
  run(30400); submit(0);
  run(22500); run(12000,(id,m)=>id===0 || m.from===0);
  assert.ok(clients[0].abort && !clients[0].done);
  assert.equal(clients[0].state.result,null);
  assert.equal(clients[0].turn,1);
});

test('disagreement on a pending final result cancels rather than rewarding either side',()=>{
  const {clients,run,submit}=match(3);
  for (const c of clients) { c.state.round=12; submit(c.me); }
  run(5000,(_,m)=>{ if (m.type==='pulse' && m.result && m.from===2) m.result='different'; });
  for (const c of clients) assert.ok(c.abort && !c.done);
});
