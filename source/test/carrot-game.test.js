import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, resolveRound, validMove, autoMove, departures, warned } from '../src/carrot-game.js';

const hand = [1, 1, 2, 2, 3, 3];
const play = (id, basket = 0, card = 1) => ({ id, basket, card });
const rank = (id, place) => ({ id, place });

test('each player starts with a separate full hand and three hearts', () => {
  const ids = ['a', 'b', 'c'];
  const game = newGame(ids);
  assert.deepEqual(game, { round:1, baskets:[0, 0, 0], last:null, result:null,
    players:ids.map(id => ({ id, hp:3, cards:hand, out:0 })) });
  assert.notEqual(game.players[0].cards, game.players[1].cards);
  for (const bad of [null, [], ['a'], ['a', 'a'], ['a', null]]) assert.throws(() => newGame(bad));
});

test('simultaneous sums: exact 13 stays, only current contributors to either overflow take damage', () => {
  const game = newGame(['a', 'b', 'c', 'd']);
  game.baskets = [11, 10, 13];
  const moves = [play('c', 1, 2), play('a', 0, 2), { ...play('d', 2, 1), auto:true }, play('b', 1, 3)];
  const original = structuredClone({ game, moves });
  const next = resolveRound(game, moves);
  assert.deepEqual({ game, moves }, original);
  assert.deepEqual(next, resolveRound(game, [...moves].reverse()));
  assert.equal(next.round, 2);
  assert.equal(next.result, null);
  assert.deepEqual(next.baskets, [13, 0, 0]);
  assert.deepEqual(next.players.map(p => p.hp), [3, 2, 2, 2]);
  assert.deepEqual(next.players[0].cards, [1, 1, 2, 3, 3]);
  assert.deepEqual(next.last, { round:1, before:[11, 10, 13], totals:[13, 15, 14],
    moves:[{ ...moves[1], auto:false }, { ...moves[3], auto:false }, { ...moves[0], auto:false }, moves[2]],
    burst:[1, 2], hurt:['b', 'c', 'd'] });
  moves[2].basket = 0;
  assert.equal(next.last.moves[3].basket, 2);
  const after = resolveRound(next, [play('a', 1), play('b'), play('c', 1), play('d', 2)]);
  assert.deepEqual(after.last.hurt, ['b']);
  assert.deepEqual(after.baskets, [0, 2, 1]);
});

test('reject malformed, missing, duplicate and unknown moves without consuming cards', () => {
  const game = newGame(['a', 'b']);
  const a = play('a'), b = play('b');
  for (const bad of [null, undefined, [], {}, play('z'), { ...a, auto:1 }, { ...a, auto:null },
    ...[-1, 3, 0.5, '1', NaN].map(basket => play('a', basket)),
    ...[0, 4, 1.5, '2', null, true].map(card => play('a', 0, card))]) {
    assert.equal(validMove(game, bad), false);
    assert.throws(() => resolveRound(game, [bad, b]));
  }
  for (const moves of [null, {}, [], [a], [a, a], [a, b, b], Array(2)]) {
    assert.throws(() => resolveRound(game, moves));
  }
  assert.deepEqual(game, newGame(['a', 'b']));
});

test('timeouts pick the leftmost lightest basket and lowest available card, never a spent copy', () => {
  let game = newGame(['a', 'b']);
  const moves = [play('a'), play('b')];
  for (let i = 0; i < 2; i++) game = resolveRound(game, moves);
  assert.deepEqual(game.baskets, [4, 0, 0]);
  assert.equal(validMove(game, moves[0]), false);
  assert.throws(() => resolveRound(game, [moves[0], play('b', 0, 2)]));
  const auto = autoMove(game, 'a');
  assert.deepEqual(auto, { id:'a', basket:1, card:2, auto:true });
  assert.deepEqual(autoMove(game, 'a'), auto);
  assert.equal(validMove(game, auto), true);
  assert.equal(autoMove(game, 'z'), null);
});

test('two full hands: refill at round 7 without resetting totals, stop after 12', () => {
  let game = newGame(['a', 'b']);
  for (let round = 1; round <= 12; round++) {
    assert.equal(game.round, round);
    assert.equal(game.result, null);
    for (const p of game.players) assert.deepEqual(p.cards, hand.slice((round - 1) % 6));
    game = resolveRound(game, game.players.map(p => ({ ...autoMove(game, p.id), auto:false })));
    if (round === 6) assert.deepEqual(game.baskets, [6, 8, 10]);
  }
  assert.equal(game.round, 12);
  assert.equal(game.last.round, 12);
  assert.deepEqual(game.result, { winner:null, loser:null, ranks:[rank('a', 1), rank('b', 1)] });
  assert.equal(autoMove(game, 'a'), null);
  assert.equal(validMove(game, play('a')), false);
  assert.throws(() => resolveRound(game, [play('a'), play('b')]));
});

test('eliminated players cannot act; last standing wins and first out loses', () => {
  const game = newGame(['a', 'b', 'c']);
  game.round = 5;
  game.baskets = [13, 13, 0];
  for (const p of game.players) { p.hp = 1; p.cards = [1, 2]; }
  const next = resolveRound(game, [play('a'), play('b', 2), play('c', 2)]);
  assert.equal(next.result, null);
  assert.deepEqual(next.players[0], { id:'a', hp:0, out:5, cards:[2] });
  assert.equal(autoMove(next, 'a'), null);
  const dead = play('a', 2, 2), b = play('b', 2, 2), c = play('c', 1, 2);
  assert.equal(validMove(next, dead), false);
  assert.throws(() => resolveRound(next, [dead, c]));
  const end = resolveRound(next, [b, c]);
  assert.equal(end.round, 6);
  assert.deepEqual(end.players.map(p => p.out), [5, 0, 6]);
  assert.deepEqual(end.result, { winner:'b', loser:'a', ranks:[rank('b', 1), rank('c', 2), rank('a', 3)] });
  assert.throws(() => resolveRound(end, [b]));
});

// Positive entries are remaining HP. Negative entries encode earlier elimination rounds.
function finish(scores, basket = 0) {
  const game = newGame(scores.map((_, i) => i));
  game.round = 12;
  game.baskets[0] = basket;
  for (const p of game.players) {
    p.hp = Math.max(scores[p.id], 0);
    p.out = Math.max(-scores[p.id], 0);
    p.cards = [1];
  }
  return resolveRound(game, game.players.filter(p => p.hp).map(p => play(p.id))).result;
}

test('final HP ranks with tied middle, shared last, and draws even with a unique bottom', () => {
  assert.deepEqual(finish([3, 1, 2, 2]), { winner:0, loser:1,
    ranks:[rank(0, 1), rank(2, 2), rank(3, 2), rank(1, 4)] });
  assert.deepEqual(finish([1, 1, 2]), { winner:2, loser:null,
    ranks:[rank(2, 1), rank(0, 2), rank(1, 2)] });
  assert.deepEqual(finish([1, 3, 3]), { winner:null, loser:null,
    ranks:[rank(1, 1), rank(2, 1), rank(0, 3)] });
  assert.deepEqual(finish([2, -4, 3, -4]), { winner:2, loser:null,
    ranks:[rank(2, 1), rank(0, 2), rank(1, 3), rank(3, 3)] });
});

test('all remaining players eliminated together tie for first with no loser', () => {
  assert.deepEqual(finish([-3, 1, 1, -7], 13), { winner:null, loser:null,
    ranks:[rank(1, 1), rank(2, 1), rank(3, 3), rank(0, 4)] });
  const game = newGame(['a', 'b']);
  game.round = 5;
  game.baskets[0] = 12;
  for (const p of game.players) p.hp = 1;
  const end = resolveRound(game, [play('a'), play('b')]);
  assert.equal(end.round, 5);
  assert.deepEqual(end.result, { winner:null, loser:null, ranks:[rank('a', 1), rank('b', 1)] });
  assert.throws(() => resolveRound(end, []));
});

test('a manual confirmation resets the warning; consecutive misses forfeit without playing a card', () => {
  let g = newGame([0,1,2,3]);
  const playRound = (...missed) => resolveRound(g, g.players.filter(p => p.hp).map(p =>
    missed.includes(p.id) ? autoMove(g,p.id) : play(p.id,2,p.cards.at(-1))));
  g = playRound(0,1);
  assert.ok(warned(g,0));
  const cards = g.players[1].cards;
  g = playRound(1);
  assert.equal(g.players[1].forfeit,'timeout');
  assert.deepEqual(g.players[1].cards,cards);
  assert.deepEqual(g.last.moves.map(m => m.id),[0,2,3]);
  assert.equal(warned(g,0),false);
  g = playRound(0);
  assert.ok(g.players[0].hp && warned(g,0));
});

test('one survivor wins without a final burst, simultaneous forfeits have no winner', () => {
  let g = newGame([0,1,2]);
  g = resolveRound(g,g.players.map(p => autoMove(g,p.id)));
  g.baskets[0] = 13; g.players[0].hp = 1;
  const misses = g.players.map(p => autoMove(g,p.id));
  const all = resolveRound(g,misses);
  assert.ok(all.players.every(p => p.forfeit==='timeout'));
  assert.equal(all.result.winner,null);
  assert.equal(all.result.loser,null);
  const one = resolveRound(g,[play(0),...misses.slice(1)]);
  assert.equal(one.result.winner,0);
  assert.equal(one.result.loser,null);
  assert.deepEqual(one.last.moves,[]);
  assert.deepEqual(one.baskets,g.baskets);
  assert.equal(departures(one,[0],[0]),one);
});

test('a forfeit protects even an earlier sole last place; observers do not forfeit', () => {
  const g = newGame([0,1,2,3]);
  g.round = 12; g.players[0].hp = 0; g.players[0].out = 3; g.players[1].hp = 2;
  const left = departures(g,[0,1],[0,1]);
  assert.equal(left.players[0].forfeit,undefined);
  assert.equal(left.players[1].forfeit,'quit');
  left.players[2] = { ...left.players[2], hp:2 };
  const end = resolveRound(left,[play(2),play(3)]);
  assert.equal(end.result.winner,3);
  assert.equal(end.result.loser,null);
  assert.equal(resolveRound(departures(g,[0],[]),[play(1),play(2),play(3)]).result.winner,null);
  assert.equal(resolveRound(departures(g,[0,2],[]),[play(1),play(3)]).result.loser,0);
});
