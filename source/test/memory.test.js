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
