import test from 'node:test';
import assert from 'node:assert/strict';
import { deal, pairs, timeoutIndex } from '../src/bell/deck.mjs';

function seeded(seed) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
}

function key({ a, op, b }) {
  if ((op === '+' || op === '×') && a > b) [a, b] = [b, a];
  return `${a}${op}${b}`;
}

function check(board, before = [], replaced = [0, 1, 2, 3]) {
  assert.equal(board.length, 4);
  assert.equal(new Set(board.map(key)).size, 4);
  for (const [i, card] of board.entries()) {
    if (!replaced.includes(i)) {
      assert.equal(card, before[i]);
      continue;
    }
    assert.ok(!before.some(c => key(c) === key(card)));
    const { a, op, b, value } = card;
    assert.ok([a, b, value].every(n => Number.isInteger(n) && n > 0));
    switch (op) {
      case '+': assert.ok(a <= 20 && b <= 20 && value <= 30 && a + b === value); break;
      case '−': assert.ok(a >= 2 && a <= 40 && value <= 30 && a - b === value); break;
      case '×': assert.ok(a >= 2 && a <= 9 && b >= 2 && b <= 9 && a * b === value); break;
      case '÷': assert.ok(b >= 2 && b <= 9 && value >= 2 && value <= 9 && a / b === value); break;
      default: assert.fail(`Unexpected operator: ${op}`);
    }
  }
}

test('all equal-value pairs count, including triples, two pairs and four equal cards', () => {
  const match = (...values) => pairs(values.map(value => ({ value })));
  assert.deepEqual(match(3, 5, 2, 8), []);
  assert.deepEqual(match(3, 5, 3, 5), [[0, 2], [1, 3]]);
  assert.deepEqual(match(3, 3, 5, 3), [[0, 1], [0, 3], [1, 3]]);
  assert.deepEqual(match(3, 3, 3, 3), [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]]);
});

test('openings are solvable in every layout; constant RNG also terminates', () => {
  const random = seeded(123);
  const layouts = new Set();
  for (let i = 0; i < 1000; i++) {
    const board = deal(null, undefined, random);
    check(board);
    const matches = pairs(board);
    assert.ok(matches.length);
    if (matches.length === 1) layouts.add(matches[0].join());
  }
  assert.equal(layouts.size, 6);
  for (const fixed of [() => 0, () => 0.999999]) {
    let board = deal(null, undefined, fixed);
    for (let n = 0; n < 20; n++) {
      const replace = pairs(board)[0] ?? [timeoutIndex(board, fixed)];
      const next = deal(Object.freeze(board), replace, fixed);
      check(next, board, replace);
      if (replace.length === 1) assert.ok(pairs(next).length);
      board = next;
    }
  }
});

test('timeout keeps the only matchable target or preserves an exhausted pair', () => {
  const product = (a, b) => ({ a, op: '×', b, value: a * b });
  const board = [product(2, 3), product(9, 9), product(8, 9), product(7, 9)];
  const random = seeded(8);
  const index = timeoutIndex(board, random);
  assert.notEqual(index, 0);
  const next = deal(board, [index], random);
  check(next, board, [index]);
  assert.equal(next[index].value, 6);
  const exhausted = [product(6, 6), product(4, 9), ...board.slice(2)];
  const swap = timeoutIndex(exhausted, random);
  assert.ok(swap >= 2);
  const preserved = deal(exhausted, [swap], random);
  check(preserved, exhausted, [swap]);
  assert.deepEqual(pairs(preserved), [[0, 1]]);
});

test('seeded games: score replacements favor links, timeouts always make a new pair', t => {
  const random = seeded(20261216);
  const rounds = 20000;
  const dealt = { '+': 0, '−': 0, '×': 0, '÷': 0 };
  const scored = { ...dealt };
  let solved = 0, linked = 0, bothNew = 0, timeouts = 0;
  let board = deal(null, undefined, random);
  for (let round = 0; round < rounds; round++) {
    if (!pairs(board).length || random() < 0.1) {
      const i = timeoutIndex(board, random);
      const next = deal(board, [i], random);
      check(next, board, [i]);
      assert.ok(pairs(next).some(pair => pair.includes(i)));
      dealt[next[i].op]++;
      timeouts++;
      board = next;
    }
    const matches = pairs(board);
    const won = matches[Math.floor(random() * matches.length)];
    const next = deal(board, won, random);
    check(next, board, won);
    for (const i of won) {
      scored[board[i].op]++;
      dealt[next[i].op]++;
    }
    const actual = pairs(next);
    if (actual.length) solved++;
    if (actual.some(([i, j]) => won.includes(i) !== won.includes(j))) linked++;
    if (next[won[0]].value === next[won[1]].value) bothNew++;
    board = next;
  }
  t.diagnostic(JSON.stringify({ rounds, solved, linked, bothNew, timeouts, dealt, scored }));
  assert.ok(solved / rounds > 0.77 && solved / rounds < 0.83);
  assert.ok(linked > 2 * bothNew && bothNew > 0);
  for (const count of Object.values(scored)) assert.ok(count > 0);
});
