import test from 'node:test';
import assert from 'node:assert/strict';
import {games, matching, outcome} from '../src/guide-pages.js';
import {carrotBadge} from '../src/carrot-art.js';

test('all five duels use automatic matching alongside direct invitations', () => {
  const duels = Object.keys(games).filter(id => games[id].players.includes('2인'));
  assert.deepEqual(duels.sort(), ['gugu','memory','omok','point','rps']);
  const text = matching.join(' ');
  assert.match(text, /왕관.*연승.*1단계 오르고.*지면.*0단계.*비기면 연승이 유지.*크기와 이동 속도.*50%.*10단계면 6배.*금빛/);
  assert.match(text, /게임하기\(E\).*함께 하기.*대기 인원.*혼자 하기/);
  assert.match(text, /같은 게임.*4\.5m.*1초.*자동 매칭.*3초.*취소/);
  assert.match(text, /3분.*바꾸.*취소.*같은 친구.*15초/);
  assert.match(text, /직접 초대.*4\.5m.*신청.*20초.*수락.*거절.*초대 받기.*접속할 때마다 켜져.*끄면.*이번 접속 동안만.*자동 매칭.*공개 모집/);
});

const rulesFor = id => games[id].rules.map(([title,text]) => `${title} ${text}`).join(' ');

test('duel guide distinguishes cancellations, forfeit losses, void games and school wins', () => {
  const text = matching.join(' ');
  assert.match(text, /시작 전.*카운트다운.*승패는 없어요/);
  assert.match(text, /Esc.*계속하기.*기권 확정.*패배.*다른 탭.*시간은 흘러요/);
  assert.match(text, /둘 다 안 내거나.*먼저 기권.*승자도 보상도 없어요/);
  assert.match(text, /연결이 끊기면 최대 15초.*승패 없이/);
  assert.match(text, /전체 시간.*점수로 이긴 판도 포함.*기권, 행동 시간 초과.*제외/);
  for (const id of ['omok','point','rps','gugu','memory']) {
    assert.match(outcome(games[id]), /기권을 확정.*시간을 넘기면.*상대가 이겨요.*왕관과 성장.*초기화.*학교 순위에는 반영하지 않아요/);
  }
});

test('omok and point omok separate action limits from each player’s time bank', () => {
  const omok = rulesFor('omok'), point = rulesFor('point');
  assert.match(omok, /한 수 60초, 각자 총 3분.*내 차례에만.*하나라도 다 쓰면 져요/);
  assert.doesNotMatch(omok, /20초/);
  assert.match(point, /A 선택 15초.*B 선택 15초.*동시 배분 25초.*각자 총 4분/);
  assert.match(point, /확정한 뒤.*기다릴 때는 줄지 않아요.*자동 선택 없이 져요.*둘 다.*승자가 없어요/);
  assert.doesNotMatch(point, /90초/);
});

test('rock paper scissors has an eight-second deadline and counts ties toward seven rounds', () => {
  const rules = rulesFor('rps');
  assert.match(rules, /매판 8초.*한 명만 내면.*대결 전체.*둘 다 안 내면 승자 없이/);
  assert.match(rules, /먼저 2승.*비긴 판도 7판에 포함.*더 많이 이긴.*승수가 같으면 무승부/);
});

test('multiplication requires a solo correct answer and actual submissions in duels', () => {
  const rules = rulesFor('gugu');
  assert.match(rules, /혼자 하기.*100초.*목숨이 남고 정답이 1개 이상.*0개면.*성장하지 않아요/);
  assert.match(rules, /함께 하기.*25초 동안 답을 제출하지 않으면 져요.*숫자만.*정답이든 오답이든.*다시 25초/);
  assert.match(rules, /목숨을 다 쓰고 기다릴 때.*제출할 필요가 없어요.*동점이면 비겨요.*최종 점수를 넘으면 바로 이겨요/);
});

test('memory explains shared turns and keeps solo records separate from duel results', () => {
  const game = games.memory, rules = game.rules.flat().join(' ');
  assert.equal(game.players, '혼자 · 2인');
  assert.match(rules, /8쌍.*전체 시간은 3분/);
  assert.match(rules, /혼자 하기.*3분 안에 8쌍을 모두 찾은 판.*시도.*최고 기록.*다시 도전/);
  assert.match(rules, /함께 하기.*같은 4×4.*두 장을 둘 다/);
  assert.match(rules, /두 장 합쳐 12초.*첫 장.*시간이 늘지 않아요.*두 번째 카드.*져요/);
  assert.match(rules, /맞히면 1점.*내 차례가 계속.*다시 12초.*틀리면.*친구 차례/);
  assert.match(rules, /8쌍을 모두 찾거나 3분이 지나면.*더 많은 짝.*이겨요.*동점이면 무승부.*남아요/);
  assert.match(outcome(game), /혼자.*브라우저.*함께.*기록을 바꾸지 않아요/);
  assert.ok(outcome(game).includes(outcome(games.omok)));
  assert.match(outcome(game), /학교 순위도 다른 대결/);
});

test('each game has rules, illustrated steps and a result without loading a video', () => {
  for (const id of ['omok','gugu','rps','point','memory','carrot','magic']) {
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

test('carrot recruitment is distinct from duel matching', () => {
  const game = games.carrot, rules = game.rules.map(([,text])=>text).join(' ');
  assert.equal(game.players,'3~8인');
  assert.match(matching.join(' '), /2인 대결 5종.*3~8인.*무거운 13.*모집 시작.*모집 중인 게임 찾기.*방장.*5m.*1초.*5분.*3초/);
  assert.match(rules, /기본 5명.*모집 시작.*모집 중인 게임 찾기.*5m.*1초/);
  assert.match(rules, /내보낼 수 없.*방장이 나가면.*방장을 맡/);
  assert.equal(game.art,carrotBadge);
  assert.equal(game.video,undefined);
  assert.doesNotMatch([game.art,...game.rules.flat()].join(' '), /https?:|undefined|NaN/);
});

test('carrot replay reveals five cards together and only clears the overloaded basket', () => {
  const {demo} = games.carrot;
  const pictures = demo.map(([,picture])=>picture);
  assert.deepEqual(pictures.map(pic=>pic.match(/>\?<\/text>/g)?.length || 0),[0,4,0,0,0]);
  assert.match(pictures[2], /A에 2, 3, 1 · B에 3 · C에 1/);
  const weights = pictures.map(pic=>[...pic.matchAll(/>(\d+)<\/text>/g)].map(m=>Number(m[1])));
  assert.deepEqual(weights,[[8,10,5],[8,10,5,2],[8,2,3,1,10,3,5,1],[14,13,6],[0,13,6]]);
  assert.match(demo[3][2], /8 \+ 2 \+ 3 \+ 1 = 14.*하트.*10 \+ 3 = 13.*안전/);
});

test('carrot covers timeout, refill, elimination, draws and rank eligibility', () => {
  const game = games.carrot, rules = game.rules.map(([title,text])=>title+' '+text).join(' ');
  assert.match(rules, /1, 1, 2, 2, 3, 3.*다시 받아.*15초.*동시에.*A·B·C.*자동/);
  assert.match(rules, /모두 확정하면 바로 공개.*자동.*경고.*2회 연속.*기권패/);
  assert.match(rules, /기권한 사람만 바로 지고.*꼴찌여도 지지 않아요.*한 명만 남으면.*모두 기권하면 승자가 없어요.*관전.*기권이 아니에요/);
  assert.match(outcome(game), /연결이 끊겨 혼자 남으면 승리 보상이 없어요/);
  assert.match(rules, /13은 안전.*모두 하트.*터진 바구니만 0.*하트 3개.*관전.*12라운드.*1명 이하/);
  assert.match(outcome(game), /공동 1등.*무승부.*단독 1등.*올라.*단독 꼴찌.*내려/);
  assert.match(outcome(game), /먼저 탈락.*하트가 가장 적은.*공동 꼴찌.*그대로/);
  assert.match(outcome(game), /다른 학교.*한 명 이상.*공개.*1승.*중도 이탈.*학교 순위에 반영하지 않/);
});

test('point example reveals A, B and C in order and matches the narrated winner', () => {
  const colors = games.point.demo.map(([, picture]) =>
    [...picture.matchAll(/fill="(#272039|#fffdf7)"/g)].map(([, color]) => color));
  const black = '#272039', white = '#fffdf7';
  assert.deepEqual(colors, [[], [], [black], [black, white], [black, white, white]]);
});
