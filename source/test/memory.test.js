import test from 'node:test';
import assert from 'node:assert/strict';
import { animals, MemoryGame } from '../src/memory-game.js';
import { faces, paw } from '../src/memory-art.js';

test('16 shuffled cards use eight distinct local animal drawings, twice each', () => {
  const { deck } = new MemoryGame(() => .25);
  assert.equal(deck.length,16);
  assert.equal(new Set(animals.map(a => faces[a])).size,8);
  assert.notDeepEqual(deck,new MemoryGame(() => .75).deck);
  for (const animal of animals) {
    assert.equal(deck.filter(a => a === animal).length,2);
    assert.match(faces[animal],/^<svg/);
    assert.doesNotMatch(faces[animal]+paw,/https?:|<image|undefined|NaN/);
  }
});

test('invalid input, double taps and a third pick cannot reveal extra cards', () => {
  const game = new MemoryGame();
  const different = game.deck.findIndex(a => a !== game.deck[0]);
  for (const i of [-1,16,0.5,null,'0']) assert.equal(game.flip(i),undefined);
  assert.equal(game.flip(0),'first');
  assert.equal(game.flip(0),undefined);
  assert.equal(game.turns,0);
  assert.equal(game.flip(different),'miss');
  assert.equal(game.flip(different === 1 ? 2 : 1),undefined);
  assert.deepEqual(game.open,[0,different]);
  game.hideMiss();
  assert.deepEqual(game.open,[]);
  assert.equal(game.turns,1);
  assert.equal(game.flip(0),'first');
});

test('each pair scores once and only the eighth ends the round', () => {
  const game = new MemoryGame();
  animals.forEach((a,n) => {
    const i = game.deck.indexOf(a), j = game.deck.lastIndexOf(a);
    assert.equal(game.flip(i),'first');
    assert.equal(game.flip(j),n === 7 ? 'complete' : 'match');
    assert.equal(game.flip(i),undefined);
    assert.equal(game.matched.size,n+1);
    assert.equal(game.turns,n+1);
  });
  assert.ok(game.complete);
  assert.equal(new MemoryGame().turns,0);
});

async function solo(t) {
  const cards = Array.from({length:16},(_,index) => ({
    dataset:{index}, closest() { return this; }, classList:{toggle() {}},
    focus() {}, setAttribute(key,value) { this[key] = value; }
  }));
  const board = { children:cards, firstChild:cards[0], replaceChildren() {} };
  const clock = { classList:{toggle() {}} }, message = {}, again = {}, exit = {}, writes = [];
  const dialog = {
    showModal() { this.open = true; }, close() { this.open = false; }, setAttribute() {},
    querySelector:s => ({section:board,p:message,'.clock':clock,'.again':again,'.exit':exit})[s],
    querySelectorAll:() => [{},{},{}]
  };
  again.focus = () => { again.focused = true; };
  const globals = {
    location:{hostname:'localhost',search:'?solo'}, matchMedia:() => ({matches:false}),
    document:{head:{append() {}},body:{append() {}},createElement:tag => tag === 'dialog' ? dialog : {}},
    localStorage:{getItem:() => null, setItem:(key,value) => writes.push([key,value])}
  };
  for (const [key,value] of Object.entries(globals)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis,key);
    t.after(() => previous ? Object.defineProperty(globalThis,key,previous) : delete globalThis[key]);
    Object.defineProperty(globalThis,key,{value,configurable:true});
  }
  const { initMemory } = await import('../src/memory.js');
  writes.length = 0; // Ignore player preferences initialized by dependencies.
  t.mock.timers.enable({apis:['Date','setTimeout']});
  t.mock.method(Math,'random',() => .9999); // unshuffled: pair i with i+8
  const game = initMemory(); game.launch();
  const pick = index => board.onclick({target:cards[index]});
  return {game, cards, pick, message, clock, again, exit, writes, tick:ms => t.mock.timers.tick(ms)};
}

test('solo timeout during a miss leaves the record alone and retry gives five fresh minutes',async t => {
  const { cards, pick, message, clock, again, writes, tick } = await solo(t);
  assert.match(clock.textContent,/5:00/);
  tick(290000);
  assert.match(clock.textContent,/곧 종료! 0:10/);
  assert.match(message.textContent,/남은 8쌍/);
  tick(5000);
  assert.match(clock.textContent,/곧 종료! 0:05/);
  tick(4500); pick(0);
  assert.match(message.textContent,/한 장 더/);
  pick(1); tick(500);
  assert.match(message.textContent,/미완료/);
  assert.ok(cards.every(card => card['aria-disabled'] === 'true'));
  assert.ok(!again.hidden && again.focused);
  assert.deepEqual(writes,[]);
  again.onclick(); tick(600);
  assert.match(clock.textContent,/5:00/);
  assert.match(message.textContent,/5분/);
  for (let i=0; i<8; i++) { pick(i); pick(i+8); }
  tick(300000);
  assert.match(message.textContent,/모두 찾았어요/);
  assert.deepEqual(writes,[['ace-memory-best','8']]);
});

test('a late last card cannot set a record even before the clock callback runs',async t => {
  const { pick, message, writes } = await solo(t);
  for (let i=0; i<7; i++) { pick(i); pick(i+8); }
  pick(7); t.mock.timers.setTime(300000); pick(15);
  assert.match(message.textContent,/미완료/);
  assert.deepEqual(writes,[]);
});

test('closing solo cancels both pending reveal and deadline',async t => {
  const { game, pick, message, tick, exit, again } = await solo(t);
  pick(0); pick(1); exit.onclick(); tick(301000);
  assert.equal(game.active(),false);
  assert.equal(again.hidden,true);
  assert.match(message.textContent,/다른 동물/);
});
