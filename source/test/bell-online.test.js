import test from 'node:test';
import assert from 'node:assert/strict';
import {Table,Referee} from '../src/bell/online.mjs';
import {pairs} from '../src/bell/deck.mjs';
const person=i=>({id:(i+1).toString(16).padStart(16,'0'),nick:i+20,look:i+3});
function room(n,delay=62500){
  let now=0;const events=[],queue=[],clients=[];
  function add(){
    const i=clients.length;
    const c=new Table(person(i),(m,to)=>{queue.push({m:structuredClone(m),to,from:c.id});return true},(kind,data)=>events.push({i,kind,data}));
    clients.push(c);c.status(true,now);return c;
  }
  for(let i=0;i<n;i++)add();
  function flush(){
    while(queue.length){
      const {m,to,from}=queue.shift();
      for(const c of clients)if(to?c.id===to:c.id!==from)c.receive(m,from,now);
    }
  }
  function advance(ms){
    for(let i=0;i<ms;i+=40){now+=Math.min(40,ms-i);for(const c of clients)c.tick(now);flush();}
  }
  advance(delay);
  return {clients,advance,flush,events,queue,add,get now(){return now}};
}
for(const n of [2,3,4])test(`online ${n}: same timed board, only first valid ring scores`,()=>{
  const {clients,flush,advance,queue}=room(n);
  const [a,b]=clients;assert(a.leader);assert(clients.every(c=>c.active));
  const cards=a.state.cards;assert.equal(a.state.players.length,n);
  assert(clients.every(c=>c.state.cards.every((x,i)=>x.value===cards[i].value)));
  const choice=pairs(cards)[0];b.ring(choice);a.ring(choice);
  assert.equal(queue.length,2);assert.equal(queue[1].to,a.id);assert.equal(a.state.answer,null);
  flush();assert(clients.every(c=>c.state.answer.player===1&&c.state.scores.reduce((x,y)=>x+y)===1));
  advance(1800);assert.equal(a.state.version,1);
  assert.equal(a.state.cards.filter((v,i)=>v===cards[i]).length,2);
  advance(40000);assert(clients.every(c=>c.state.scores[1]===1&&c.state.scores[0]===0));
});
test('no bot, late, malformed, locked, duplicate and non-member rings; wrong card choices are not broadcast',()=>{
  const ref=new Referee([person(0),person(1)],0);
  const game=ref.game;game.cards=[1,1,3,4].map(value=>({value}));game.scores[1]=1;
  const submit=(i,pair,t,seq,version=0)=>ref.receive(i,{pair,seq,version},t);
  assert(!submit(0,[0,1],10,1));assert(!submit(2,[0,1],1500,1));
  assert(!submit(1,[1,1],1500,1));assert(!submit(1,{},1500,1));
  assert.equal(submit(1,[0,2],1500,1).type,'miss');assert.equal(game.scores[1],0);
  assert.equal(game.unlock[1],3500);assert(!JSON.stringify(ref.snapshot(1500)).includes('pair'));
  assert(!submit(1,[0,1],3300,2));assert(!submit(1,[0,1],3700,2));assert(!submit(0,[0,1],7000,1));
  assert(!submit(1,[0,1],3700,3,1));assert.equal(submit(0,[0,1],3800,2).type,'hit');
});
test('short outage resumes, departed player cannot ring, host loss closes all boards',()=>{
  const {clients:[a,b,c],advance,flush}=room(3);
  b.status(false,62500);advance(4000);assert(!b.active);b.status(true,66500);advance(1400);assert(b.active);
  b.finish('quit');flush();assert(a.state.gone[1]);assert.equal(c.state.gone[1],true);
  a.finish('quit');flush();assert.equal(c.phase,'done');
});
test('one shared winner after 15 points, multiple waves of replacement, no bot',()=>{
  const {clients:[a,b],advance,flush,events}=room(2);
  for(let i=0;i<15;i++){
    if(!pairs(a.state.cards).length)advance(6520);
    const pair=pairs(a.state.cards)[0];assert(pair);a.ring(pair);b.ring(pair);flush();
    assert.equal(b.state.scores[0],i+1);advance(1650);
  }
  assert.equal(events.filter(e=>e.kind==='end'&&e.data==='win').length,2);
});
test('no timer alone; full table waits exactly one minute from second arrival, extra players wait separately',()=>{
  const r=room(1,130000),[a]=r.clients;
  assert.equal(a.until,0);assert.equal(a.phase,'wait');r.add();
  while(!a.until&&r.now<135000)r.advance(40);
  const end=r.now+60000;assert.equal(a.until,end);
  r.advance(18000);r.add();r.advance(28000);r.add();r.advance(3000);const extra=r.add();
  r.advance(end-1-r.now);assert.equal(a.members.size,3);assert.equal(a.until,end);
  assert(r.clients.every(c=>c.phase==='wait'));r.advance(1);
  assert(r.clients.slice(0,4).every(c=>c.active));assert.equal(extra.phase,'wait');assert.equal(extra.until,0);
});
test('new minute only after dropping below two, including when the first player leaves',()=>{
  for(const who of [0,1]){
    const r=room(2,40000),survivor=r.clients[1-who];r.clients[who].finish('quit');r.flush();r.advance(60000);
    assert.equal(survivor.phase,'wait');assert.equal(survivor.until,0);
    r.add();r.advance(3000);assert(survivor.until>r.now+57000);r.advance(60000);assert(survivor.active);
  }
});
test('remaining two keep countdown when any waiting player leaves',()=>{
  for(const who of [0,1,2]){
    const r=room(3,32000),end=r.clients[0].until;
    r.clients[who].finish('quit');r.flush();r.advance(end-r.now-1);
    const others=r.clients.filter((_,i)=>i!==who);assert(others.every(c=>c.phase==='wait'&&c.until===end));
    r.advance(1);assert(others.every(c=>c.active&&c.state.players.length===2));
  }
});
test('deadline rejects late arrivals and disconnected participants cannot start a solo match',()=>{
  const r=room(2,10000),[a,b]=r.clients;
  a.receive({kind:'join',person:person(2)},person(2).id,a.until);assert.equal(a.members.size,1);
  b.status(false,r.now);r.advance(62000);assert(!a.active);assert.equal(a.until,0);
});
