import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import * as heaven from '../src/heaven-world.js';
import * as hell from '../src/hell-world.js';
import * as exile from '../src/prison-world.js';

// Reference: all Float32 height samples of the published 58adf95 maps.
const digest = grid => createHash('sha256').update(grid).digest('hex');
for (const [name, world, expected] of [
  ['heaven', heaven, 'e3e1a3949f23f1674a7965384c21de5d0330ea586441bbe7b3af886677ce4a6f'],
  ['hell', hell, '070929f1067bf635366b61fbb73cfc3eb1080d4a65fa06c8ac2dbe627c65600e'],
  ['exile', exile, 'c72b35e98a8a574fc5913fc7025e4c8ee1106901cb925b65724a57a06e03a908'],
]) {
  test(`${name}: terrain matches published heights exactly`, () => {
    world.bakeHeights();
    assert.equal(digest(world.HGRID), expected);
  });
}

test('exile: interrupted warmup resumes at the first unfinished row', () => {
  const { HGRID, HF: { n }, bakeHeights } = exile;
  bakeHeights();
  const reference = HGRID.slice();
  HGRID.fill(NaN);
  for (let row = 0; row < 112; row += 8) {
    bakeHeights(row, row + 8);
    const end = (row + 8) * n;
    assert.deepEqual(HGRID.subarray(row * n, end), reference.subarray(row * n, end));
    assert.ok(Number.isNaN(HGRID[end]));
  }
  bakeHeights(112);
  assert.deepEqual(HGRID, reference);
  bakeHeights(n);
  assert.deepEqual(HGRID, reference);
});
