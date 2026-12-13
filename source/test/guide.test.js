import test from 'node:test';
import assert from 'node:assert/strict';
import {games, outcome} from '../src/guide-pages.js';

test('each game has rules, illustrated steps and a result without loading a video', () => {
  for (const id of ['omok','gugu','rps','point','memory','magic']) {
    const game = games[id];
    assert.ok(game.goal && game.tip && outcome(game));
    assert.ok(game.level >= 1 && game.level <= 5);
    assert.ok(game.rules.length && game.demo.length >= 2);
    for (const [title, text] of game.rules) assert.ok(title && text);
    for (const [title, picture, caption] of game.demo) {
      assert.ok(title && picture && caption);
      assert.doesNotMatch(picture, /<iframe|<video|https?:|undefined|NaN/);
    }
  }
});

test('point example reveals A, B and C in order and matches the narrated winner', () => {
  const colors = games.point.demo.map(([, picture]) =>
    [...picture.matchAll(/fill="(#272039|#fffdf7)"/g)].map(([, color]) => color));
  const black = '#272039', white = '#fffdf7';
  assert.deepEqual(colors, [[], [], [black], [black, white], [black, white, white]]);
});
