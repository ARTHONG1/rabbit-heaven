import test from 'node:test';
import assert from 'node:assert/strict';
import {games, matching, outcome} from '../src/guide-pages.js';
import {carrotBadge} from '../src/carrot-art.js';
import {badukBadge, chessBadge} from '../src/game-art.js';

test('all ten duels use automatic matching alongside direct invitations', () => {
  const duels = Object.keys(games).filter(id => games[id].players.includes('2인'));
  assert.deepEqual(duels.sort(), ['baduk','baseball','chess','equation','gugu','kingdom','memory','omok','point','rps']);
  const text = matching.join(' ');
  assert.match(text, /왕관.*연승.*1단계 오르고.*지면.*0단계.*비기면 연승이 유지.*크기와 이동 속도.*50%.*10단계면 6배.*금빛/);
  assert.match(text, /게임하기\(E\).*함께 하기.*대기 인원.*혼자 하기/);
  assert.match(text, /같은 방.*같은 게임.*거리와 상관없이.*대기 순서대로.*자동 매칭.*3초.*취소/);
  assert.match(text, /3분.*바꾸.*취소.*같은 친구.*15초/);
  assert.match(text, /직접 초대.*4\.5m.*신청.*20초.*수락.*거절.*초대 받기.*접속할 때마다 켜져.*끄면.*이번 접속 동안만.*자동 매칭.*공개 모집/);
});

const rulesFor = id => games[id].rules.map(([title,text]) => `${title} ${text}`).join(' ');

test('duel guide distinguishes cancellations, forfeit losses, void games and school wins', () => {
  const text = matching.join(' ');
  assert.match(text, /시작 전.*카운트다운.*승패는 없어요/);
  assert.match(text, /Esc.*계속하기.*기권 확정.*패배.*다른 탭.*시간은 흘러요/);
  assert.match(text, /마지막 10초.*글로.*모두 확정하면.*기다리지 않아요/);
  assert.match(text, /둘 다 자리를 비워.*먼저 기권.*승자도 보상도 없어요/);
  assert.match(text, /연결이 끊기면 기권으로 보지 않고 최대 15초.*승패 없이/);
  assert.match(text, /전체 시간.*점수로 이긴 판도 포함.*시간 초과로 자동 진행.*기권, 방치패, 체스·바둑·그레이트 킹덤 시간패.*제외/);
  for (const id of ['omok','rps','gugu','memory']) {
    assert.match(outcome(games[id]), /차례를 한 번 놓쳐도 왕관과 성장은 그대로.*기권을 확정.*방치.*초기화.*자동 진행.*학교 순위에 반영하지 않아요/);
  }
});

test('game rules and examples only mention their current timers', () => {
  const limits = {
    kingdom:['90초'], baduk:['90초'], chess:['90초'], omok:['60초'], point:['90초','15초'], rps:['15초'],
    gugu:['150초','30초'], memory:['25초','5분'], carrot:['3초','5분','25초'], magic:['8분'], equation:['5분'], baseball:['25초','100초']
  };
  for (const [id, expected] of Object.entries(limits)) {
    const game = games[id];
    const text = [game.goal, rulesFor(id), ...game.demo.flat(), game.tip, outcome(game)].join(' ');
    assert.doesNotMatch(text, /총\s*시간|각자 총/, id);
    assert.deepEqual(new Set(text.match(/\d+(?:분|초)/g)), new Set(expected), id);
  }
});

test('omok renews the turn limit and skips a missed move without placing a stone', () => {
  const rules = rulesFor('omok');
  assert.match(rules, /한 수 60초.*내 차례가 올 때마다 60초.*돌을 놓지 않고.*넘겨요/);
  assert.match(rules, /돌을 두면 놓친 횟수는 0/);
  const [before, skipped, win] = games.omok.demo;
  assert.equal(skipped[1], before[1]);
  assert.match(skipped[2], /흑돌이 또/);
  assert.match(win[1], /흑돌 5개/);
});

test('omok and memory count only consecutive missed turns of the same player', () => {
  for (const id of ['omok','memory']) {
    assert.match(rulesFor(id), /친구 차례는 빼고 내 차례를 두 번 연속 놓치면 져요.*둘이 연달아 한 차례씩 아무것도 하지 않으면 승패 없이/);
  }
});

test('point omok gives one selector the whole triple and keeps bids private', () => {
  const point = rulesFor('point');
  assert.match(point, /자리 선택 · 90초.*흑부터.*번갈아.*선택자만 19×19.*가로·세로·대각선.*연속한 빈 교차점 세 곳.*직접 눌러.*순서는 자유/);
  assert.match(point, /동시 배분 · 90초.*각자 10점.*가진 점수 안에서.*세 자리마다 1점 이상의 정수.*비밀/);
  assert.match(point, /상대의 배분과 잔액.*라운드가 끝나도.*대결이 끝나도 공개하지 않아요/);
  assert.match(point, /자리마다 더 많이 낸 사람.*동점이면.*선택자가 아닌 사람/);
  assert.match(point, /10점에 남은 점수의 절반.*소수점은 버려.*7점이 남.*13점/);
  assert.equal(games.point.video, undefined);
  assert.doesNotMatch(JSON.stringify(games.point), /중점|5개 이상|방송|https?:|href=/);
});

test('point omok counts exact fives after all stones land and distinguishes zero from tied wins', () => {
  const point = rulesFor('point');
  assert.match(point, /세 돌을 동시에 놓은 뒤.*정확히 5개.*6개 이상.*장목.*오목이 아니/);
  assert.match(point, /둘 다 만들면 오목 수가 많은 쪽.*두 줄.*한 줄.*흑이 이겨/);
  assert.match(point, /둘 다 오목이 없으면 다음 라운드/);
  assert.match(point, /우리 게임 규칙 · 무승부.*둘 다 오목을 만들고 오목 수가 같으면 무승부.*연속한 빈 세 자리가 더 없어도 무승부.*라운드 수에는 제한이 없/);
});

test('point omok project rules cover color assignment, automatic rounds and connection recovery', () => {
  const point = rulesFor('point');
  assert.match(point, /유배지.*이번.*더 오래 머문 사람이 흑.*같거나 다른 세계.*무작위/);
  assert.match(point, /시간 초과.*규칙에 맞는 빈 세 자리.*자동.*확정하지 않은 사람은 1·1·1점.*자동 배분/);
  assert.match(point, /방치패는 없.*한 라운드라도 자동 진행.*학교 순위에서 제외/);
  assert.match(point, /15초 안에 원래 접속이 복구.*새 접속으로 대신할 수 없.*기권.*무효/);
  assert.match(outcome(games.point), /기권.*초기화.*방치패는 없.*자동 진행.*학교 순위에 반영하지 않아요/);
});

test('rock paper scissors awards just one round, retries mutual silence and counts ties toward seven rounds', () => {
  const rules = rulesFor('rps');
  assert.match(rules, /매판 15초.*한 명만 내면.*이번 판 1승만.*둘 다 안 냈다면.*같은 판을 다시.*둘 다 두 번 연속.*승패 없이/);
  assert.match(games.rps.demo[0][1], /0 : 1/);
  assert.match(games.rps.demo.at(-1)[2], /1 대 1/);
  assert.match(rules, /먼저 2승.*비긴 판도 7판에 포함.*더 많이 이긴.*승수가 같으면 무승부/);
});

test('multiplication separates solo records and offers help instead of an inactivity loss', () => {
  const rules = rulesFor('gugu');
  assert.match(rules, /혼자 하기.*150초.*목숨이 남고 정답이 1개 이상.*0개면.*성장하지 않아요.*최고 기록.*따로 저장/);
  assert.match(rules, /함께 하기.*30초 동안 답을 제출하지 않으면 풀이 안내만.*지지 않고 친구도 계속/);
  assert.match(rules, /150초 동안 점수 대결.*둘 다 목숨을 다 쓰면.*동점이면 비겨요.*한 명만 목숨을 다 썼다면.*점수를 넘으면 바로 이겨요/);
});

test('hidden magic square allows another try after eight minutes', () => {
  assert.match(rulesFor('magic'), /8분 안에 완성/);
  assert.match(outcome(games.magic), /실패해도 벌 없이 다시 도전/);
});

test('memory explains shared turns and keeps solo records separate from duel results', () => {
  const game = games.memory, rules = game.rules.flat().join(' ');
  assert.equal(game.players, '혼자 · 2인');
  assert.match(rules, /8쌍.*전체 시간은 5분/);
  assert.match(rules, /혼자 하기.*5분 안에 8쌍을 모두 찾은 판.*시도.*최고 기록.*기록을 바꾸지 않고 다시 도전/);
  assert.match(rules, /함께 하기.*같은 4×4.*두 장을 둘 다/);
  assert.match(rules, /두 장 합쳐 25초.*첫 장.*시간이 늘지 않아요/);
  assert.match(rules, /맞히면 1점.*내 차례가 계속.*다시 25초.*틀리면.*친구 차례/);
  assert.match(rules, /한 장만 열었다면 다시 덮고.*한 장도 안 열었다면 바로 넘겨요.*점수는 그대로.*친구가 새로 25초.*두 장을 다 골라야 놓친 횟수가 0/);
  assert.match(rules, /8쌍을 모두 찾거나 5분이 지나면.*더 많은 짝.*이겨요.*동점이면 무승부.*남아요/);
  assert.match(game.demo.map(([title,,caption])=>title+caption).join(' '), /한 장만 열고 25초.*다시 덮여요.*친구는 1점.*다시 25초.*다시 내 차례/);
  assert.match(outcome(game), /혼자.*브라우저.*함께.*기록을 바꾸지 않아요/);
  assert.ok(outcome(game).includes(outcome(games.omok)));
  assert.match(outcome(game), /학교 순위도 다른 대결/);
});

test('each game has rules, illustrated steps and a result without loading a video', () => {
  for (const id of Object.keys(games)) {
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

test('chess practice and online play have distinct controls, clocks and outcomes', () => {
  const game = games.chess, rules = rulesFor('chess');
  assert.equal(game.players,'혼자 · 2인');
  assert.match(matching.join(' '), /혼자 하기.*체스 연습/);
  assert.match(rules, /백이 먼저.*8×8.*내 말을 누르고.*칸을 누르면/);
  assert.match(rules, /한 수 90초.*내 차례가 올 때마다 90초.*차례를 넘기지 않아요/);
  assert.match(rules, /첫 수.*무효.*둘 다 한 수 이상.*시간패.*체크메이트할 수 없다면 무승부/);
  assert.match(rules, /혼자 하기.*체스 연습.*백과 흑을 번갈아.*미션 5개/);
  assert.match(rules, /킹을 안전한 칸.*공격하는 말을 잡.*길을 막.*체크메이트/);
  assert.match(rules, /캐슬링.*앙파상.*퀸·룩·비숍·나이트.*승격.*스테일메이트.*같은 국면.*3번.*50수/);
  assert.match(outcome(game), /체스 연습.*영향을 주지 않아요.*기권과 시간패.*무승부와 무효.*체크메이트.*1승/);
});

test('chess uses self-contained vector art, six movement maps and a corner mate', () => {
  const {art,rules,demo} = games.chess;
  assert.equal(art,chessBadge());
  assert.match(art, /^<svg viewBox="0 0 100 100" aria-hidden="true".*?>(.|\n)*<path/);
  assert.doesNotMatch(art, /<text|\bid=|[♔-♟]/);
  const diagrams = rules.map(([, ,pic])=>pic).join('');
  assert.doesNotMatch(art+diagrams+demo.flat().join(''), /<image|<use|href=|https?:|undefined|NaN/);
  const maps = [...diagrams.matchAll(/aria-label="백 (\S+)의 이동 범위">(.*?)<\/svg>/gs)];
  assert.deepEqual(maps.map(([,name,board])=>[name,(board.match(/<circle /g)||[]).length]),
    [['폰',4],['나이트',8],['룩',8],['비숍',8],['퀸',16],['킹',8]]);
  assert.match(demo[0][1], /흑 킹 h8.*백 킹 f6.*백 퀸 g5/);
  assert.match(demo[1][1], /g5에서 g7/);
  assert.match(demo[2][1], /g7.*h8.*g8.*h7/);
  assert.match(demo[2][2], /퀸을 잡을 수도 없어요.*백 승리/);
});

test('baduk separates friend matches and local practice, including clocks and school wins', () => {
  const game = games.baduk, rules = rulesFor('baduk');
  assert.equal(game.players,'혼자 · 2인');
  assert.match(matching.join(' '), /혼자 하기.*바둑 연습/);
  assert.match(rules, /함께 하기.*9×9.*자동 매칭.*직접 초대.*흑이 먼저.*교차점.*착수/);
  assert.match(rules, /계가 중에도.*차례마다 90초.*자동으로 패스하지.*첫 수.*무효.*둘 다 한 수 이상.*시간패.*기권/);
  assert.match(rules, /혼자 하기.*바둑 연습.*9×9.*13×13.*19×19.*한 기기.*흑과 백을 번갈아.*무르기.*새 판.*초기화/);
  assert.match(outcome(game), /바둑 연습.*영향을 주지 않아요.*기권과 시간패.*초기화.*다른 학교.*공개.*순위에 참여.*둘 다 점수를 확정.*1승/);
});

test('baduk explains group capture, illegal moves and agreed area scoring', () => {
  const rules = rulesFor('baduk');
  assert.match(rules, /상하좌우.*활로.*대각선.*마지막 활로.*통째로.*자살수.*한 번이라도 나온 돌 배치.*누구 차례/);
  assert.match(rules, /한 수 쉬기.*연속으로 패스.*계가.*한쪽이라도.*한 번도.*무효/);
  assert.match(rules, /내 차례.*죽은 돌.*무리 전체.*표시가 풀려.*상대에게 차례.*확정은 취소/);
  assert.match(rules, /대국 재개.*두 사람이 연속으로.*점수 확정.*죽은 돌.*중국식 면적.*살아 있는 내 돌.*빈 점.*중립.*잡은 돌은 따로 더하지.*백.*덤 6\.5점/);
});

test('baduk illustrations preview the last liberty before removing both white stones', () => {
  const {art, demo} = games.baduk;
  assert.equal(art,badukBadge());
  assert.notEqual(art,games.omok.art);
  assert.match(art,/^<svg viewBox="0 0 100 100" aria-hidden="true"/);
  const pictures = demo.map(([,picture]) => picture);
  assert.equal(pictures.length,3);
  assert.equal(new Set(pictures).size,3);
  assert.doesNotMatch(art+pictures.join(''), /<image|<use|<text|\bid=|href=|https?:|undefined|NaN/);
  for (const picture of pictures) assert.match(picture, /^<svg .*role="img" aria-label="[^"]+"/);
  const positions = pictures.map(pic => [...pic.matchAll(/translate\((\d+ \d+)\)[^]*?<circle r="17" fill="(#[a-f0-9]+)"/g)]
    .map(([,xy,color]) => [xy,color]));
  const black = ['70 104','110 64','150 64','110 144','150 144'].map(xy => [xy,'#272039']);
  const before = [...black,['110 104','#fffdf7'],['150 104','#fffdf7']];
  assert.deepEqual(positions,[before,before,[...black,['190 104','#272039']]]);
  assert.match(pictures[1],/마지막 활로.*반투명 흑돌/);
  assert.match(demo[1][2], /착수/);
  assert.match(demo[2][2], /두 점이 함께 잡혔어요/);
});

test('carrot recruitment is distinct from duel matching', () => {
  const game = games.carrot, rules = game.rules.map(([,text])=>text).join(' ');
  assert.equal(game.players,'3~8인');
  assert.match(matching.join(' '), /2인 대결 10종.*3~8인.*무거운 13.*모집 시작.*모집 중인 게임 찾기.*자동 합류.*방장.*5분.*3초/);
  assert.match(rules, /기본 5명.*모집 시작.*모집 중인 게임 찾기.*자동 합류/);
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
  assert.match(rules, /1, 1, 2, 2, 3, 3.*다시 받아.*25초.*동시에.*A·B·C.*자동/);
  assert.match(rules, /모두 확정하면 바로 공개.*가장 작은 카드.*가장 가벼운 바구니.*자동.*경고.*2회 연속.*기권패/);
  assert.match(rules, /기권한 사람만 바로 지고.*꼴찌여도 지지 않아요.*한 명만 남으면.*모두 기권하면 승자가 없어요.*관전.*기권이 아니에요/);
  assert.match(outcome(game), /연결이 끊겨 혼자 남으면 승리 보상이 없어요/);
  assert.match(rules, /13은 안전.*모두 하트.*터진 바구니만 0.*하트 3개.*관전.*12라운드.*1명 이하/);
  assert.match(outcome(game), /공동 1등.*무승부.*단독 1등.*올라.*단독 꼴찌.*내려/);
  assert.match(outcome(game), /먼저 탈락.*하트가 가장 적은.*공동 꼴찌.*그대로/);
  assert.match(outcome(game), /다른 학교.*한 명 이상.*공개.*1승.*시간 초과로 자동 선택.*중도 이탈.*학교 순위에 반영하지 않/);
});

test('point example shows only my bids and places all three stones together in an overline trap', () => {
  assert.match(games.point.demo[0][2], /왼쪽부터 오른쪽으로.*A, B, C/);
  const pictures = games.point.demo.map(([,picture]) => picture);
  assert.deepEqual([...pictures[0].matchAll(/>([ABC])<\/text>/g)].map(m=>m[1]), ['A','B','C']);
  const rows = pictures.map(pic => [...pic.matchAll(/translate\((\d+) 53\)"><circle [^>]*fill="(#[a-f0-9]+)"/g)]
    .map(([,x,color]) => [Number(x),color]));
  const black = '#272039', white = '#fffdf7';
  const four = [30,90,150,210].map(x => [x,black]);
  const selected = [...four,[270,'#80f4d1'],[330,'#ffaca8'],[390,'#ffda75']];
  assert.deepEqual(rows, [selected,selected,[...four,[270,black],[330,black],[390,white]]]);
  assert.deepEqual(pictures.map(pic => [...pic.matchAll(/<span>(.*?)<\/span>/g)].map(m => m[1])),
    [[],['A · 4점','B · 3점','C · 1점'],[]]);
  assert.match(pictures[2], /aria-label="[^"]*흑돌 여섯 개.*장목/);
  assert.match(games.point.demo[2][2], /한꺼번에.*여섯 개.*오목으로 세지 않아요/);
});
