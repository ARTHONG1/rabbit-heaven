import test from 'node:test';
import assert from 'node:assert/strict';
import {Party} from '../src/party.js';
import {groups,packNick,waitKind} from '../src/match.js';

function room(caps) {
  const q=[],pos=caps.map(()=>({x:0,z:0}));
  const parties=caps.map((cap,id)=>new Party({id,nick:901+id,school:0},cap,0,(to,m)=>q.push([to,{from:id,...structuredClone(m)}])));
  parties.forEach((p,id)=>p.ticket={order:1,nonce:id+1});
  let t=0;
  function step(ms) {
    for (let end=t+ms;t<end;) {
      t+=50;
      const nearby=parties.map((p,id)=>({id,nick:901+id,school:0,tx:pos[id].x,tz:0,alive:!p.closed,wait:p.wait,seen:t,ticket:{order:1,nonce:id+1,seen:t}}));
      parties.forEach((p,i)=>p.tick(t,nearby,pos[i]));
      while (q.length) {
        const [i,m]=q.shift(); parties[i].receive(m,t,nearby,pos[i]);
      }
    }
  }
  return {parties,pos,step};
}

test('group codes round-trip without changing 32-bit visitor numbers',()=>{
  for(const key of ['carrot',...groups.keys()]) {
    const packed=packNick(9999999,key);
    assert.equal(packed>>>0,packed); assert.equal(waitKind(packed),key); assert.equal(packed%1e7,9999999);
  }
});
for(const n of [3,5,8]) test(`${n} seats, any distance, no start before 3s`,()=>{
  const {step,parties,pos}=room([n,...Array(n-1).fill(0)]);
  const host=parties[0];pos[1].x=80;step(1000);assert.equal(host.list.length,1);step(250);
  assert.ok(parties.every(p=>p.full && p.due && p.key===host.key));
  step(2700);assert.ok(!parties.some(p=>p.started));step(500);assert.ok(parties.every(p=>p.started));
});
test('cancel countdown on departure, reject shrinking below membership, reassign host and expire',()=>{
  const {parties:[host,a,b,c],step}=room([5,0,0,0]);step(1600);
  assert.equal(a.resize(5),false);assert.equal(host.resize(3),false);assert.equal(host.resize(4),true);
  step(500);assert.ok(c.due);c.leave();step(500);assert.equal(b.due,0);assert.equal(host.list.length,3);
  host.leave();step(4000);assert.equal(a.own,true);assert.equal(b.host,1);assert.equal(a.cap,4);
  step(300000);assert.ok(a.closed && b.closed);
});
test('two groups share one room in order without duplicate membership or distance limits',()=>{
  const {parties,pos,step}=room([3,3,0,0,0,0]);
  for (const i of [1,3,5]) pos[i].x=4;
  step(4000);assert.deepEqual(parties[0].list.map(p=>p.id),[0,2,3]);assert.deepEqual(parties[1].list.map(p=>p.id),[1,4,5]);
  pos[4].x=120;step(4000);assert.ok(parties.every(p=>p.started && !p.closed));
});

test('invited guest joins only the inviting host even beside a closer team',()=>{
  const {parties:[a,b,c],pos,step}=room([3,3,0]); pos[1].x=4;
  c.invite={host:1,key:b.key,until:7500}; step(1000);
  assert.equal(b.list.length,1); step(300);
  assert.equal(a.list.length,1); assert.equal(c.host,1); assert.equal(c.key,b.key);
  assert.equal(c.invite,null);
});
test('an invitation waits for a delayed host ticket without joining a different group',()=>{
  const sent=[],key=crypto.randomUUID();
  const guest=new Party({id:2},0,0,(id,m)=>sent.push([id,m]),{host:1,key});
  const host={alive:true,id:1,wait:'host:1:3',seen:10};
  const players=[host,{...host,id:3,ticket:{order:1,nonce:42,seen:10}}];
  guest.tick(10,players);guest.tick(1200,players);
  assert.ok(!guest.closed);assert.equal(sent.length,0);
  host.ticket={order:2,nonce:43,seen:1300};
  guest.tick(1300,players);guest.tick(2310,players);
  assert.equal(sent.length,1);assert.equal(sent[0][0],1);
  assert.equal(sent[0][1].host,43);assert.equal(sent[0][1].key,key);
});
test('expired, replaced or full recruitment cannot redirect a direct guest',()=>{
  for(const full of [false,true]){
    const {parties,step}=room(full?[3,3,0,0,0]:[3,3,0]);
    const [a,b]=parties, c=parties.at(-1); // 공개 참가 요청이 먼저 도착해 정원이 차는 경우
    c.invite={host:0,key:full?a.key:crypto.randomUUID(),until:7500};
    step(7600);assert.ok(c.closed);assert.ok(!c.key);assert.equal(b.list.length,1);
    assert.ok(!a.list.some(p=>p.id===c.me));
    if(full) assert.ok(a.full);
  }
});
