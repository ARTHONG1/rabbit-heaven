import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PRESETS, getPreset, evaluate, formatScore, validDigits, allCandidates, filterCandidates, chooseAiGuess,
  commitSecret, verifyReveal,
} from '../src/baseball-rules.js';
import { BaseballDuel, SETUP_MS, TURN_MS, baseballSummary } from '../src/baseball-game.js';

const flush = () => new Promise(r => setTimeout(r, 2));

async function sync(a, b, t) {
  for (let i = 0; i < 6; i++) {
    await flush();
    b.receive(a.packet(t), t);
    await flush();
    a.receive(b.packet(t), t);
    await flush();
  }
}

test('규칙 예시 4 1 8 6 판정과 난이도별 경우의 수가 정확하다', () => {
  const secret = [4, 1, 8, 6];
  assert.equal(formatScore(evaluate(secret, [1, 2, 3, 5])), '1B');
  assert.equal(formatScore(evaluate(secret, [4, 5, 7, 9])), '1S');
  assert.equal(formatScore(evaluate(secret, [7, 9, 0, 2])), 'OUT');
  assert.equal(formatScore(evaluate(secret, [4, 8, 1, 6])), '2S 2B');
  assert.equal(formatScore(evaluate(secret, [4, 1, 8, 6])), '4S 홈런!');

  assert.equal(allCandidates(PRESETS.intro2).length, 90);
  assert.equal(allCandidates(PRESETS.easy6).length, 120);
  assert.equal(allCandidates(PRESETS.std3).length, 720);
  assert.equal(allCandidates(PRESETS.hard4).length, 5040);
  assert.equal(validDigits([0, 4, 8], PRESETS.std3), true);
  assert.equal(validDigits([3, 3, 5], PRESETS.std3), false);
});

test('기본 4자리: 맨 앞 0 허용, 중복과 잘못된 길이 거절, 매 공격 100초', async () => {
  assert.equal(getPreset(), PRESETS.hard4);
  assert.equal(SETUP_MS, 25_000);
  assert.equal(TURN_MS, 100_000);
  const a = new BaseballDuel(1, 701, 0), b = new BaseballDuel(2, 701, 0);
  const invalid = [[1, 2, 3], [1, 2, 3, 4, 5], [0, 0, 1, 2]];
  for (const digits of invalid) assert.equal(a.setSecret(digits, 0), false);
  assert.ok(a.setSecret([0, 1, 2, 3], 0));
  assert.ok(b.setSecret([0, 4, 8, 6], 0));
  await sync(a, b, 100);
  for (const digits of invalid) assert.equal(a.guess(digits, 200), false);
  assert.equal(a.view(100).remaining, 100_000);
  assert.ok(a.guess([0, 4, 8, 5], 100_099));
  await sync(a, b, 100_150);
  assert.equal(a.myHistory[0].text, '3S');
  assert.equal(a.topSolved, false);
  assert.equal(b.view(100_150).remaining, 100_000);
  assert.ok(b.guess([0, 1, 2, 3], 100_200));
  await sync(a, b, 100_250);
  assert.equal(a.peerHistory[0].text, '4S 홈런!');
  assert.equal(b.confirmed, true);
});

test('온라인 2인 대결: 커밋 교환 → 선공 홈런 → 말공격 반격 → 커밋-리빌 검증 완료', async () => {
  const a = new BaseballDuel(1, 777, 1000);
  const b = new BaseballDuel(2, 777, 1000);
  a.setSecret([1, 2, 3, 5], 1100);
  b.setSecret([4, 1, 8, 6], 1200);
  await sync(a, b, 1300);

  assert.equal(a.phase, 'play');
  assert.equal(b.phase, 'play');
  assert.equal(a.mine, true);
  assert.equal(b.mine, false);
  // 진행 중 패킷에 비밀 숫자가 노출되지 않는다.
  assert.equal(a.packet(1400).reveal, undefined);
  assert.equal(b.packet(1400).reveal, undefined);

  // 1회초 선공 홈런 → 말공격 반격 기회 부여
  assert.equal(a.guess([4, 1, 8, 6], 2000), true);
  await sync(a, b, 2100);
  assert.equal(a.phase, 'play');
  assert.equal(b.phase, 'play');
  assert.equal(a.inningLabel, '1회말');
  assert.equal(b.mine, true);
  assert.equal(a.topSolved, true);

  // 1회말 후공 실패 → 선공 홈런 승리 + 양쪽 비밀 숫자 커밋-리빌 검증 확정
  assert.equal(b.guess([7, 8, 9, 0], 3000), true);
  await sync(a, b, 3100);
  assert.equal(a.confirmed, true);
  assert.equal(b.confirmed, true);
  assert.equal(a.key, b.key);
  assert.deepEqual(a.outcome, { result: 'homerun', winner: 1 });
  assert.deepEqual(b.outcome, { result: 'homerun', winner: 1 });
  assert.equal(a.dirty, false);
  assert.match(baseballSummary(a), /1회 홈런 승리.*1 2 3 5.*4 1 8 6/s);
});

test('온라인 2인 대결: 말공격 동시 홈런 무승부 및 9이닝 종료 무승부', async () => {
  const a = new BaseballDuel(1, 888, 1000);
  const b = new BaseballDuel(2, 888, 1000);
  a.setSecret([1, 2, 3, 5], 1000);
  b.setSecret([4, 1, 8, 6], 1000);
  await sync(a, b, 1100);

  a.guess([4, 1, 8, 6], 2000);
  await sync(a, b, 2100);
  b.guess([1, 2, 3, 5], 3000);
  await sync(a, b, 3100);
  assert.equal(a.confirmed, true);
  assert.equal(b.confirmed, true);
  assert.deepEqual(a.outcome, { result: 'draw_hr', winner: null });

  // 9이닝 동안 둘 다 못 맞히면 draw_9 무승부
  const c = new BaseballDuel(1, 999, 1000);
  const d = new BaseballDuel(2, 999, 1000);
  c.setSecret([1, 2, 3, 5], 1000);
  d.setSecret([4, 1, 8, 6], 1000);
  await sync(c, d, 1100);
  let t = 2000;
  for (let inn = 1; inn <= 9; inn++) {
    c.guess([7, 9, 0, 2], t += 500);
    await sync(c, d, t += 200);
    d.guess([7, 9, 0, 2], t += 500);
    await sync(c, d, t += 200);
  }
  assert.equal(c.confirmed, true);
  assert.equal(d.confirmed, true);
  assert.deepEqual(c.outcome, { result: 'draw_9', winner: null });
});

test('비밀 숫자 위조 및 거짓 힌트 응답은 종료 검증에서 즉시 적발된다', async () => {
  const salt = '0123456789abcdef01234567';
  const commit = await commitSecret(101, 2, [4, 1, 8, 6], salt);
  // 정상 판정은 통과
  assert.equal(await verifyReveal(101, 2, commit, [4, 1, 8, 6], salt, [
    { guess: [1, 2, 3, 5], result: { strikes: 0, balls: 1 } },
  ]), true);
  // 거짓 힌트(0S 1B인데 0S 0B로 속임)는 실패
  assert.equal(await verifyReveal(101, 2, commit, [4, 1, 8, 6], salt, [
    { guess: [1, 2, 3, 5], result: { strikes: 0, balls: 0 } },
  ]), false);
  // 비밀 숫자 바꿔치기는 커밋 불일치로 실패
  assert.equal(await verifyReveal(101, 2, commit, [4, 1, 9, 6], salt, []), false);
});

test('시간 초과: 비밀 설정 자동 확정, 1회 넘김 경고, 2회 연속 방치패, 동시 방치 무효', async () => {
  const a = new BaseballDuel(1, 555, 1000);
  const b = new BaseballDuel(2, 555, 1000);
  // 25초 지나면 비밀 숫자 자동 랜덤 확정
  assert.equal(a.expire(1000 + SETUP_MS), true);
  assert.equal(b.expire(1000 + SETUP_MS), true);
  await sync(a, b, 1000 + SETUP_MS + 100);
  assert.equal(a.phase, 'play');
  assert.equal(b.phase, 'play');

  // 1회초 a 시간 초과 → 1회말로 넘김 (dirty = true)
  assert.equal(validDigits(a.mySecret), true);
  assert.equal(a.expire(a.turnStarted + 99_999), false);
  const t1 = a.turnStarted + 100_000;
  assert.equal(a.guess([0, 1, 2, 3], t1), false);
  assert.equal(a.expire(t1), true);
  await sync(a, b, t1 + 100);
  assert.equal(a.inningLabel, '1회말');
  assert.equal(a.dirty, true);
  assert.equal(b.dirty, true);

  // 1회말 b도 바로 시간 초과 → 양측 연속 방치 무효(idle)
  const t2 = b.turnStarted + TURN_MS + 10;
  assert.equal(b.expire(t2), true);
  await sync(a, b, t2 + 100);
  assert.equal(a.confirmed, true);
  assert.equal(b.confirmed, true);
  assert.deepEqual(a.outcome, { result: 'idle', winner: null });

  // 2회 연속 혼자만 초과 → 방치패(forfeit)
  const c = new BaseballDuel(1, 556, 1000);
  const d = new BaseballDuel(2, 556, 1000);
  c.setSecret([1, 2, 3, 5], 1000);
  d.setSecret([4, 1, 8, 6], 1000);
  await sync(c, d, 1100);
  const f1 = c.turnStarted + TURN_MS + 10;
  c.expire(f1);
  await sync(c, d, f1 + 100);
  d.guess([7, 9, 0, 2], f1 + 500);
  await sync(c, d, f1 + 600);
  const f2 = c.turnStarted + TURN_MS + 10;
  c.expire(f2);
  await sync(c, d, f2 + 100);
  assert.equal(c.confirmed, true);
  assert.equal(d.confirmed, true);
  assert.deepEqual(c.outcome, { result: 'forfeit', winner: 2 });
});

test('기권과 동시 기권이 양쪽에서 일관되게 종료된다', async () => {
  const a = new BaseballDuel(1, 601, 1000);
  const b = new BaseballDuel(2, 601, 1000);
  a.setSecret([1, 2, 3, 5], 1000);
  b.setSecret([4, 1, 8, 6], 1000);
  await sync(a, b, 1100);

  assert.equal(a.resign(), true);
  await sync(a, b, 1200);
  assert.equal(a.confirmed, true);
  assert.equal(b.confirmed, true);
  assert.deepEqual(a.outcome, { result: 'resign', winner: 2 });
  assert.deepEqual(b.outcome, { result: 'resign', winner: 2 });
});

for (const [preset, secrets] of [
  [PRESETS.std3, [[4, 1, 8], [0, 9, 2], [7, 3, 5]]],
  [PRESETS.hard4, [[4, 1, 8, 6], [0, 9, 2, 3], [7, 3, 5, 1]]],
]) test(`천재 AI는 ${preset.label} 예시를 제한 이닝 안에 풀이한다`, () => {
  let seed = 42;
  const rng = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (const secret of secrets) {
    let cands = allCandidates(preset);
    const history = [];
    let solved = 0;
    for (let turn = 1; turn <= preset.maxInnings; turn++) {
      const guess = chooseAiGuess(cands, history, preset, 'ace', rng);
      const result = evaluate(secret, guess);
      history.push({ guess, result });
      if (result.homerun) { solved = turn; break; }
      cands = filterCandidates(cands, guess, result);
    }
    assert.ok(solved > 0 && solved <= preset.maxInnings);
  }
});
