import test from 'node:test';
import assert from 'node:assert/strict';
import { createMemoryDuel } from '../src/memory-duel.js';
import { faces } from '../src/memory-art.js';

// Minimal modal surface: drive the same click handlers and wire packets as two browsers.
function element() {
  const classes = new Set();
  return {
    ownerDocument: { createElement:element }, children:[], dataset:{}, lastElementChild:{},
    classList: { contains:c => classes.has(c), toggle:(c,on) => on ? classes.add(c) : classes.delete(c) },
    setAttribute(key,value) { this[key] = value; },
    append(...nodes) { this.children.push(...nodes); },
    remove() { this.removed = true; },
  };
}

function duel(t,g = 0) {
  t.mock.timers.enable({ apis:['setTimeout','Date'] });
  const tick = ms => t.mock.timers.tick(ms);
  function player(me) {
    const el = { extra:element(), p:element() }, packets = [], results = [], timeouts = [];
    const api = createMemoryDuel({ el, me, g, send:data => packets.push(structuredClone(data)),
      onTimeout:local => timeouts.push(local),
      finish:(won,text) => results.push([won,text]) });
    const cards = el.extra.children.at(-1).children;
    return { ...api, el, cards, packets, results, timeouts, pick:i => cards[i].onclick(),
      up:() => cards.filter(c => c.classList.contains('up')).map(c => c.dataset.index) };
  }
  const a = player(1), b = player(2);
  function play(p,indices) {
    for (const i of indices) {
      assert.equal(p.cards[i].disabled,false,`cannot pick ${i}: ${p.el.p.innerHTML}`);
      p.pick(i);
      (p === a ? b : a).receive(p.packets.at(-1));
      tick(220);
    }
  }
  return { a,b,play,tick };
}

// Fixed g=0 deck, independent of how the module computes scores and validates packets.
const pairs = [0,12,1,8,2,14,3,6,4,9,5,15,7,11,10,13];
const packet = (flips,round = 0) => ({ g:0,round,flips });

for (const [g,animal] of [[0,'여우'],[1,'병아리'],[0x7fffffff,'개구리']]) {
  test(`seed ${g}: both peers show the same first animal until the turn deadline`,t => {
    const { a,b,play,tick } = duel(t,g);
    assert.equal(a.cards.length,16);
    assert.deepEqual(a.up(),[]);
    b.pick(0);
    assert.equal(b.packets.length,0);
    play(a,[0]);
    tick(11000);
    a.pick(0);
    assert.equal(a.packets.length,1);
    for (const p of [a,b]) {
      assert.equal(p.cards[0].lastElementChild.innerHTML,faces[animal]);
      assert.deepEqual(p.up(),[0]);
      assert.equal(p.cards[1].disabled,p === b);
    }
  });
}

test('lost first flip, sync after a lost miss, duplicates and delayed turns',t => {
  const { a,b,tick } = duel(t);
  a.pick(0); tick(220); a.pick(1); a.pick(2);
  assert.equal(a.packets.length,2);
  const [first,miss] = a.packets;
  tick(3000); a.sync();
  assert.deepEqual(a.packets.at(-1),miss);
  b.receive(a.packets.at(-1)); b.receive(miss); b.receive(first);
  assert.deepEqual(b.up(),[0]);
  tick(220);
  assert.deepEqual(b.up(),[0,1]);
  tick(999); b.pick(2);
  assert.equal(b.packets.length,0);
  tick(1);
  assert.deepEqual(b.up(),[]);
  b.pick(1); tick(220); b.pick(8);
  a.receive(b.packets.at(-1)); tick(220);
  for (const p of [a,b]) {
    p.receive(miss); p.receive(first);
    assert.deepEqual(p.up(),[1,8]);
    assert.equal(p.cards[1].dataset.owner,p === b ? '나' : '상대');
  }
});

test('malformed turns, changed prefixes, turns beyond a miss and replayed pairs are rejected',t => {
  const { a,b,tick } = duel(t);
  a.receive(packet([0,12]));
  assert.deepEqual(a.up(),[]);
  for (const data of [null,{},packet(null),packet([0],1),{...packet([0]),g:1},
    ...[[-1],[16],[0.1],['0'],[null],[{ toString:0 }],[0,0],[0,1,2],[0,12,0],Array(17).fill(1)].map(f => packet(f))]) {
    b.receive(data);
    assert.deepEqual(b.up(),[]);
  }
  b.receive(packet([0]));
  b.receive(packet([1,8])); tick(220);
  assert.deepEqual(b.up(),[0]);
  b.receive({...packet([0,12,1,2]),score:[0,100],winner:1});
  tick(220); tick(220); tick(1000);
  assert.deepEqual(b.up(),[0,12]);
  b.pick(0); b.pick(12);
  assert.equal(b.packets.length,0);
  b.pick(1); tick(220); b.pick(2); tick(1000);
  b.receive(packet([0,12,1],2));
  assert.deepEqual(b.up(),[0,12]);
  assert.deepEqual(b.results,[]);
});

test('recovered winning streak, dropped final packet, duplicate acknowledgements and one result each',t => {
  const { a,b,tick } = duel(t);
  for (const i of pairs.slice(0,-1)) { a.pick(i); tick(220); }
  a.pick(pairs.at(-1));
  assert.deepEqual(a.results,[]);
  tick(250);
  assert.deepEqual(a.packets.at(-1),a.packets.at(-2));
  b.receive(a.packets.at(-1));
  for (let n=1; n<=15; n++) {
    assert.equal(b.up().length,n);
    b.receive(a.packets.at(-1)); tick(220);
  }
  assert.equal(b.up().length,16);
  assert.deepEqual(b.results,[]);
  assert.equal(b.packets.at(-1).ack,true);
  a.receive(b.packets.at(-1)); a.receive(b.packets.at(-1));
  for (let n=0; n<6; n++) tick(250);
  assert.deepEqual(a.results,[[true,'나 8쌍 : 상대 0쌍']]);
  assert.deepEqual(b.results,[[false,'나 0쌍 : 상대 8쌍']]);
});

test('four pairs each is a draw even if all confirmations are lost',t => {
  const { a,b,play,tick } = duel(t);
  play(a,pairs.slice(0,8)); play(a,[4,5]); tick(1000);
  play(b,pairs.slice(8));
  for (let n=0; n<24; n++) tick(250);
  for (const p of [a,b]) assert.deepEqual(p.results,[[null,'나 4쌍 : 상대 4쌍']]);
});

test('destroy cancels reveal and result callbacks, removes the board and stops sync',t => {
  const { a,b,tick } = duel(t);
  b.receive(packet([0,1])); tick(220);
  for (const i of pairs) { a.pick(i); tick(220); }
  a.destroy(); b.destroy();
  for (const p of [a,b]) {
    assert.ok(p.el.extra.children.every(node => node.removed));
    const count = p.packets.length;
    p.sync(); p.receive(packet([2])); p.pick(2);
    tick(180000);
    assert.deepEqual(p.timeouts,[]);
    assert.equal(p.packets.length,count);
    assert.deepEqual(p.results,[]);
  }
});

test('one deadline covers both flips; timeout is immediate locally and delayed only for the peer',t => {
  const { a,b,tick } = duel(t);
  assert.match(a.el.p.innerHTML,/차례 12초 · 전체 3:00/);
  tick(7000);
  assert.match(a.el.p.innerHTML,/곧 마감! 차례 5초/);
  tick(4700); a.pick(0); b.receive(a.packets[0]);
  tick(299);
  assert.deepEqual(a.timeouts,[]);
  tick(1);
  assert.deepEqual(a.timeouts,[true]);
  assert.ok(a.cards.every(c => c.disabled));
  a.pick(12); a.sync();
  assert.equal(a.packets.length,1);
  tick(999);
  assert.deepEqual(b.timeouts,[]);
  tick(1);
  b.receive(packet([0,12])); tick(180000);
  assert.deepEqual(b.up(),[0]);
  assert.deepEqual(b.timeouts,[false]);
  assert.deepEqual(a.results,[]);
  assert.deepEqual(b.results,[]);
});

test('delayed timers cannot admit clicks or packets after the deadline',t => {
  const { a,b } = duel(t);
  t.mock.timers.setTime(12000); a.pick(0);
  t.mock.timers.setTime(13000); b.receive(packet([0,12]));
  assert.deepEqual(a.packets,[]);
  assert.deepEqual(b.up(),[]);
  assert.deepEqual(a.timeouts,[true]);
  assert.deepEqual(b.timeouts,[false]);
});

test('a second card sent before timeout can arrive in grace, even as a recovered pair',t => {
  const { a,b,tick } = duel(t);
  a.pick(0); tick(11999); a.pick(12);
  tick(999); b.receive(a.packets.at(-1));
  tick(220); tick(220);
  assert.deepEqual(b.up(),[0,12]);
  assert.match(b.el.p.innerHTML,/차례 12초/);
  assert.deepEqual(b.timeouts,[]);
  assert.deepEqual(a.timeouts,[]);
});

test('a bonus turn starts after the match animation and a handoff starts after hiding a miss',t => {
  const { a,b,play,tick } = duel(t);
  tick(11000); play(a,[0,12]);
  tick(11559); play(a,[1,2]);
  tick(779);
  assert.equal(b.cards[1].disabled,true);
  tick(1);
  assert.equal(b.cards[1].disabled,false);
  tick(11999);
  assert.deepEqual(b.timeouts,[]);
  tick(1);
  assert.deepEqual(b.timeouts,[true]);
  tick(1000);
  assert.deepEqual(a.timeouts,[false]);
});

// Each missed pair takes 10 seconds: 9 seconds of play + 1 second of reveal.
function lastTenSeconds(t) {
  const game = duel(t), { a,b,play,tick } = game;
  for (let n=0; n<17; n++) {
    tick(8780); play(n%2 ? b : a,[0,1]); tick(780);
  }
  assert.equal(Date.now(),170000);
  return game;
}

test('a turn expiring just before three minutes still takes precedence on both screens',t => {
  const { a,b,play,tick } = duel(t);
  for (let n=0; n<17; n++) {
    tick(n===0 ? 6280 : 8780); play(n%2 ? b : a,[0,1]); tick(780);
  }
  assert.equal(Date.now(),167500);
  tick(12000);
  assert.deepEqual(b.timeouts,[true]);
  tick(500);
  assert.deepEqual(a.results,[]);
  tick(500);
  assert.deepEqual(a.timeouts,[false]);
});

test('at three minutes compare only pairs, including a received pair still animating',t => {
  const { a,b,tick } = lastTenSeconds(t);
  tick(9500); b.pick(0); tick(499); b.pick(12);
  a.receive(b.packets.at(-1));
  tick(1);
  b.pick(1); a.receive(packet([0,12,1,8],17)); tick(180000);
  assert.deepEqual(a.results,[[false,'나 0쌍 : 상대 1쌍']]);
  assert.deepEqual(b.results,[[true,'나 1쌍 : 상대 0쌍']]);
  for (const p of [a,b]) assert.deepEqual(p.timeouts,[]);
});

test('the overall clock runs during a miss and a tied score is a normal draw',t => {
  const { a,b,play,tick } = lastTenSeconds(t);
  tick(9000); play(b,[0,1]); tick(560);
  for (const p of [a,b]) {
    assert.deepEqual(p.results,[[null,'나 0쌍 : 상대 0쌍']]);
    assert.deepEqual(p.timeouts,[]);
  }
});
