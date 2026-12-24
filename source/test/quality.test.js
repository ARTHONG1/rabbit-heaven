import test from 'node:test';
import assert from 'node:assert/strict';

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => store.has(k) ? store.get(k) : null,
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};
const { Q, TIERS, adapt, restart, savedView, keepView } = await import('../src/quality.js');

const begin = (tier = 2, limit = 50) => { Q.pinned = false; Q.tier = tier; Q.scale = TIERS[tier].scale; Q.budget = 14; Q.cool = 0; restart(limit); };
// ms초 동안 프레임 간격 frame(), GPU 시간 gpu()로 돌린다.
const run = (ms, frame, gpu = () => 0) => { for (let t = 0; t < ms;) { const f = frame(); adapt(gpu(), f); t += f; } };

test('느린 PC는 몇 초 안에 가장 가벼운 화질로 내려가고 느리다고 알린다', () => {
  begin();
  run(12000, () => 120);
  assert.equal(Q.tier, 0);
  assert.equal(Q.slow, true);
});

test('GPU 시간이 짧게 나와도 실제 프레임이 느리면 느리다고 본다', () => {
  begin();
  run(12000, () => 120, () => 2);
  assert.equal(Q.tier, 0);
  assert.equal(Q.slow, true);
});

test('빨라지면 느리다는 표시를 거둔다', () => {
  begin(0);
  run(12000, () => 120);
  assert.equal(Q.slow, true);
  run(6000, () => 16.7);
  assert.equal(Q.slow, false);
});

test('빠른 PC는 화질을 지키거나 올리고 방식을 바꾸지 않는다', () => {
  begin(1);
  run(30000, () => 16.7, () => 3);
  assert.ok(Q.tier > 1);
  assert.equal(Q.slow, false);
});

test('프레임을 놓치지 않으면 GPU 시간이 길게 나와도 화질을 지킨다', () => {
  begin(1);
  run(20000, () => 16.7, () => 13);
  assert.deepEqual([Q.tier, Q.scale], [1, TIERS[1].scale]);
});

test('GPU가 버거워 낮춘 화질은 바로 다시 올리지 않는다', () => {
  begin(1);
  let ups = 0, last = 1;
  const cost = () => Q.tier ? 20 : 7;
  for (let t = 0; t < 240000;) { const f = Q.tier ? 20 : 16.7; adapt(cost(), Q.tier ? (t % 3 < 1 ? 33.3 : 16.7) : f); t += f; if (Q.tier > last) ups++; last = Q.tier; }
  assert.ok(ups >= 1 && ups <= 3, String(ups));
});

test('직접 계산하는 화면은 많이 느릴 때만 해상도를 더 낮춘다', () => {
  begin(0, Infinity); Q.budget = 20; Q.floor = 0.6;
  run(12000, () => 90 * Q.scale / TIERS[0].scale, () => 80);
  assert.ok(Q.scale < TIERS[0].scale * 0.7 && Q.scale >= TIERS[0].scale * 0.6 - 1e-9, String(Q.scale));
  begin(0, Infinity); Q.budget = 20;
  run(12000, () => 30, () => 28);
  assert.ok(Q.scale >= TIERS[0].scale * 0.85 - 1e-9, String(Q.scale));
  Q.floor = 0.85;
});

test('30fps 절전 제한처럼 화질과 무관하면 원래 화질로 돌아온다', () => {
  begin(2);
  run(60000, () => 33.3);
  assert.equal(Q.tier, 2);
  assert.equal(Q.slow, false);
});

test('품질을 고정하면 단계와 방식을 바꾸지 않는다', () => {
  begin(2); Q.pinned = true;
  run(20000, () => 120);
  assert.equal(Q.tier, 2);
  assert.equal(Q.slow, false);
  Q.pinned = false;
});

test('다른 탭에서 돌아온 긴 공백은 판정에 넣지 않는다', () => {
  begin(2);
  run(3000, () => 16.7);
  const { tier, scale } = Q;
  adapt(0, 60000);
  run(3000, () => 16.7);
  assert.deepEqual([Q.tier, Q.scale, Q.slow], [tier, scale, false]);
});

test('가벼운 방식은 7일만 기억하고 잘못된 값은 무시한다', () => {
  const day = 86400000, now = 1e12;
  keepView(2, now);
  assert.equal(savedView(now + 6 * day), 2);
  assert.equal(savedView(now + 8 * day), 0);
  assert.equal(savedView(now - day), 0);
  keepView(0);
  assert.equal(savedView(now), 0);
  for (const key of ['x:y', '7:' + now, '']) {
    keepView(1, now); for (const k of store.keys()) store.set(k, key);
    assert.equal(savedView(now), 0);
  }
  store.clear();
});
