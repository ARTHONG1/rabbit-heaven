import test from 'node:test';
import assert from 'node:assert/strict';
import {games, matching, outcome} from '../src/guide-pages.js';

test('all five duels use automatic matching, not invitations', () => {
  const duels = Object.keys(games).filter(id => games[id].players.includes('2인'));
  assert.deepEqual(duels.sort(), ['gugu','memory','omok','point','rps']);
  const text = matching.join(' ');
  assert.match(text, /게임하기\(E\).*함께 하기.*대기 인원.*혼자 하기/);
  assert.match(text, /같은 게임.*4\.5m.*1초.*자동 매칭.*3초.*취소/);
  assert.match(text, /3분.*바꾸.*취소.*같은 친구.*15초/);
  assert.doesNotMatch(text + duels.map(id => games[id].rules.flat().join(' ')).join(' '), /신청|수락|거절|초대/);
});

test('memory explains shared turns and keeps solo records separate from duel results', () => {
  const game = games.memory, rules = game.rules.flat().join(' ');
  assert.equal(game.players, '혼자 · 2인');
  assert.match(rules, /8쌍.*시간제한은 없/);
  assert.match(rules, /혼자 하기.*시도.*최고 기록/);
  assert.match(rules, /함께 하기.*같은 4×4.*두 장을 둘 다/);
  assert.match(rules, /맞히면 1점.*내 차례가 계속.*틀리면.*친구 차례/);
  assert.match(rules, /더 많은 짝.*이겨요.*무승부.*남아요/);
  assert.match(outcome(game), /혼자.*브라우저.*함께.*기록을 바꾸지 않아요/);
  assert.ok(outcome(game).includes(outcome(games.omok)));
  assert.match(outcome(game), /학교 순위도 다른 대결/);
});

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
