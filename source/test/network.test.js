import test from 'node:test';
import assert from 'node:assert/strict';

// 각 클라이언트는 별도의 실제 net.js 모듈. 외부 소켓 대신 메모리에서 패킷을 중계한다.
let sequence = 0;
function simulate(t) {
  let clock = 0, seed = 123456, sent = 0;
  const clients = [], sockets = [], queue = [], timers = new Set();
  const player = {x:0,y:0,z:0,ry:0,speed:1,ground:true};
  t.mock.method(performance, 'now', () => clock);
  t.mock.method(Math, 'random', () => ((seed = (Math.imul(seed,1664525)+1013904223) >>> 0) / 2**32));
  t.mock.method(globalThis, 'setTimeout', (fn, delay) => {
    const timer = {fn, delay}; timers.add(timer); return timer;
  });
  t.mock.method(globalThis, 'clearTimeout', timer => timers.delete(timer));
  class Socket {
    readyState = 1;
    bufferedAmount = 0;
    constructor(url){ this.url=url; sockets.push(this); }
    send(b){
      // Relay room traffic and the common departure channel in order after the frame.
      if (b[0] === 0x82) {
        const name = Buffer.from(b.slice(6,6 + b[5])).toString();
        if (name.startsWith('arthong1/testSchools/')) this.room = name;
      } else if (b[0] === 0xa2) this.room = null;
      else if (b[0] === 0x30) {
        const room = Buffer.from(b.slice(4,4 + b[3])).toString();
        if (room === this.room || room.endsWith('/bye')) {
          if (b.length - 4 - b[3] === 32) sent++;
          queue.push([room, b]);
        }
      }
    }
    close(){ this.readyState = 3; this.room = null; this.onclose(); }
  }
  const old = Object.getOwnPropertyDescriptors(globalThis);
  const mocks = {location:{hostname:'localhost',search:'?schoolTest'},WebSocket:Socket,addEventListener(){}};
  Object.assign(globalThis, mocks);
  t.after(() => {
    for (const key in mocks) {
      if (old[key]) Object.defineProperty(globalThis, key, old[key]); else delete globalThis[key];
    }
  });
  async function enter(n){
    for (let i=0;i<n;i++) {
      const c = await import(`../src/net.js?simulation=${sequence++}`);
      c.startNet(); const s = sockets.at(-1);
      s.onopen(); s.onmessage({data:Uint8Array.of(32,2,0,0).buffer});
      c.netRealm('heaven'); clients.push(c);
    }
  }
  function run(ms){
    const start = sent;
    for (let frame=0;frame<ms;frame+=50){
      clock += 50;
      for(const c of clients) c.netUpdate(.05,clock,player,0);
      for(const [topic,b] of queue) for(const s of sockets) {
        if (s.room === topic || (s.room && topic.endsWith('/bye'))) s.onmessage({data:b.buffer});
      }
      queue.length = 0;
    }
    return sent-start;
  }
  function rooms(){
    const counts = {};
    for(const c of clients) counts[c.NET.room] = (counts[c.NET.room] || 0) + 1;
    return counts;
  }
  return {enter,run,rooms,clients,sockets,timers,player};
}

test('only bell rings loop back through the garden inbox for the referee',async t=>{
  const sim=simulate(t);
  await sim.enter(1); sim.run(3000);
  const [client]=sim.clients, [socket]=sim.sockets, received=[];
  client.onDirect(m=>received.push(m));
  const send=t.mock.method(socket,'send',()=>{});
  for(const [type,kind] of [['bell','join'],['other','ring'],['bell','ring']]){
    client.sendDirect(client.NET.id,{t:type,data:{kind,pair:[0,2],version:1,seq:1}});
    const [packet]=send.mock.calls.at(-1).arguments;
    socket.onmessage({data:packet.buffer});
  }
  assert.deepEqual(received,[{from:client.NET.id,t:'bell',data:{kind:'ring',pair:[0,2],version:1,seq:1}}]);
  client.netStop();
});

test('an interrupted session retries its original broker once, then fails over',async t=>{
  const sim=simulate(t);
  await sim.enter(1); sim.run(3000);
  const [client]=sim.clients, [first]=sim.sockets;
  assert.ok(client.netOnline());
  function reconnect(socket) {
    socket.close();
    assert.equal(client.netOnline(),false);
    const [timer]=sim.timers;
    sim.timers.delete(timer); timer.fn();
    return sim.sockets.at(-1);
  }
  const retry=reconnect(first);
  assert.equal(retry.url,first.url);
  assert.notEqual(reconnect(retry).url,first.url);
  client.netStop();
});

test('150 simultaneous arrivals split into 100 and 50, each sees all roommates', async t => {
  const sim = simulate(t);
  await sim.enter(150); sim.run(5000);
  assert.deepEqual(sim.rooms(), {1:100,2:50});
  assert.ok(sim.clients.every(c => c.netOnline() && c.NET.count === (c.NET.room === 1 ? 99 : 49)));
  assert.equal(sim.run(2000),150*4);
  sim.player.speed = 0;
  assert.equal(sim.run(4000),150*2);
});

test('lodge separates friends from the garden and lower worlds until they walk through together', async t => {
  const sim = simulate(t);
  await sim.enter(4); sim.run(3000);
  const [a,b,c,d] = sim.clients;
  a.netRealm('lodge'); c.netRealm('exile'); d.netRealm('hell'); sim.run(3000);
  assert.equal(new Set(sim.clients.map(x=>x.NET.channel)).size,4);
  assert.ok(sim.clients.every(x=>x.netOnline() && x.NET.count===0));
  b.netRealm('lodge'); sim.run(3000);
  assert.equal(a.NET.channel,b.NET.channel);
  assert.deepEqual(sim.clients.map(x=>x.NET.count),[1,1,0,0]);
  b.netRealm('hell'); sim.run(3000);
  assert.deepEqual(sim.clients.map(x=>x.NET.count),[0,1,0,1]);
});

test('late arrivals fill open seats without moving existing players',async t => {
  const sim = simulate(t);
  await sim.enter(20); sim.run(3000);
  assert.equal(sim.run(1000),20*4);
  await sim.enter(80); sim.run(3000);
  assert.deepEqual(sim.rooms(),{1:100});
  await sim.enter(1); sim.run(5500);
  assert.deepEqual(sim.rooms(),{1:100,2:1});
  assert.equal(sim.clients[100].NET.room,2);
  assert.equal(sim.clients[100].NET.count,0);
  sim.clients[0].netRealm('hell'); sim.run(3000);
  assert.equal(sim.clients[0].NET.count,0);
  assert.equal(sim.clients[0].NET.room,1);
});

test('backpressure skips movement; retries are spread and game-out cancels them',async t => {
  const sim = simulate(t);
  await sim.enter(2);sim.run(3000);
  sim.sockets[0].bufferedAmount=10000;
  assert.equal(sim.run(1000),4);
  for(const s of sim.sockets) s.close();
  assert.ok(sim.clients.every(c=>!c.netOnline() && !c.NET.room && !c.NET.count));
  assert.equal(new Set([...sim.timers].map(timer=>timer.delay)).size,2);
  for(const c of sim.clients) c.netStop();
  assert.equal(sim.timers.size,0);
});

test('idle selection and cancellation use the existing position broadcast', async t => {
  const sim=simulate(t);
  sim.player.speed=0;
  await sim.enter(2); sim.run(3200);
  const [a,b]=sim.clients, friend=b.REMOTE.find(r=>r.alive && r.id===a.NET.id);
  const nick=friend.nick;
  assert.equal(friend.wait,'');
  a.NET.wait='memory'; sim.run(200);
  assert.equal(friend.wait,'memory'); assert.equal(friend.nick,nick);
  assert.equal(sim.run(4000),4);
  a.NET.wait=''; sim.run(200);
  assert.equal(friend.wait,''); assert.equal(friend.nick,nick);
});

test('growth reaches late arrivals and resets without changing movement or match fields', async t => {
  const sim=simulate(t);
  sim.player.level=10; sim.player.speed=45;
  await sim.enter(1); sim.run(3000);
  const [a]=sim.clients; a.NET.wait='rps';
  await sim.enter(1); sim.run(4900);
  const friend=sim.clients[1].REMOTE.find(r=>r.alive && r.id===a.NET.id);
  assert.equal(friend.level,10); assert.equal(friend.tspeed,45);
  assert.equal(friend.wait,'rps'); assert.equal(friend.look,0);
  assert.equal(sim.run(2000),16);
  sim.player.speed=46; sim.run(200);
  assert.equal(friend.tspeed,45);
  sim.player.speed=0; sim.player.level=1; sim.run(200);
  assert.equal(friend.level,1);
  sim.player.level=0; sim.run(200);
  assert.equal(friend.level,0); assert.equal(friend.wait,'rps');
});

test('queue tickets refresh on a stationary player, disappear on cancel and never cross worlds',async t=>{
  const sim=simulate(t);sim.player.speed=0;await sim.enter(3);sim.run(3200);
  const [a,b,c]=sim.clients;c.netRealm('hell'); sim.run(3100);
  a.NET.wait='kingdom';a.NET.ticket={order:4,nonce:77};sim.run(5000);
  const friend=b.REMOTE.find(r=>r.alive && r.id===a.NET.id);
  assert.equal(friend.wait,'kingdom');assert.equal(friend.ticket.order,4);assert.equal(friend.ticket.nonce,77);
  assert.ok(performance.now()-friend.ticket.seen<2100);
  assert.ok(!c.REMOTE.some(r=>r.alive && r.ticket));
  a.NET.ticket={order:5,nonce:78};sim.run(200);assert.equal(friend.ticket.nonce,78);
  a.NET.wait='';a.NET.ticket=null;sim.run(200);assert.equal(friend.ticket,null);
});

test('departure notice names the peer, not our own session or ordinary room traffic',async t=>{
  const sim=simulate(t);
  await sim.enter(2);sim.run(3000);
  const [a,b]=sim.clients, mine=[], theirs=[];
  a.onPeerDeparture(id=>mine.push(id));b.onPeerDeparture(id=>theirs.push(id));
  sim.run(1000);assert.deepEqual(mine,[]);
  b.netRealm('hell');sim.run(100);
  assert.deepEqual(mine,[b.NET.id]);assert.deepEqual(theirs,[]);
});


test('red lamb reaches late arrivals and reverts without changing growth, queue or look', async t => {
  const sim=simulate(t);
  sim.player.lamb=true; sim.player.level=5;
  await sim.enter(1); sim.run(3000);
  const [a]=sim.clients; a.NET.wait='rps';
  await sim.enter(1); sim.run(4900);
  const friend=sim.clients[1].REMOTE.find(r=>r.alive && r.id===a.NET.id);
  assert.equal(friend.lamb,true);
  for (const value of [false,true,false]) {
    sim.player.lamb=value; sim.run(250);
    assert.equal(friend.lamb,value); assert.equal(friend.level,5);
    assert.equal(friend.wait,'rps'); assert.equal(friend.look,0);
  }
});

test('peers keep the costume across realms and see both changes in each room',async t=>{
  const sim=simulate(t);
  sim.player.level=5;
  await sim.enter(2);sim.run(3000);
  const [a,b]=sim.clients;
  for(const realm of ['hell','exile','lodge','block','heaven']){
    a.netRealm(realm);b.netRealm(realm);sim.run(3000);
    const peer=()=>b.REMOTE.find(r=>r.alive&&r.id===a.NET.id);
    assert.equal(peer().lamb,!!sim.player.lamb,realm);
    for(const lamb of [false,true]){
      sim.player.lamb=lamb;sim.run(250);
      assert.equal(peer().lamb,lamb,realm);
      assert.equal(peer().level,5);
    }
  }
});
