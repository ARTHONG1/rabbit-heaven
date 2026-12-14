import test from 'node:test';
import assert from 'node:assert/strict';
import { PointGame, bridge, lines, validBid, nextBudget } from '../src/point-game.js';
import { pointClock } from '../src/point-ui.js';

function pair() {
  const a = new PointGame(1,0), b = new PointGame(2,0);
  assert.equal(b.select(42),false);
  a.select(110); a.confirm(1); b.receive(a.packet(),2);
  assert.equal(b.select(110),false);
  b.select(112);
  assert.deepEqual(b.markers,[110,112,111]);
  b.confirm(3); a.receive(b.packet(),4);
  return [a,b];
}

test('joint picks, privacy, independent carry, stale and lost packets', () => {
  const [a,b] = pair();
  a.bids = [1,2,4];
  a.confirm(5);
  assert.equal(a.packet().bid,undefined);
  b.receive(a.packet(),6);
  assert.equal(b.packet().bid,undefined);
  b.confirm(7);
  assert.equal(a.receive(b.packet(),8),true);
  assert.equal(a.receive(b.packet(),9),false);
  assert.equal(a.round,2);
  b.receive(a.previous,10);
  assert.deepEqual(a.board,b.board);
  assert.deepEqual(a.budget,[0,11,13]);
  assert.deepEqual(a.budget,b.budget);
  assert.ok(b.picking && !a.picking);
  assert.deepEqual(a.last.map(i=>a.board[i]),[1,1,1]);
});

test('budget and cell bounds, malformed reveals, ties', () => {
  assert.equal(nextBudget(1),10);
  assert.ok(validBid([8,1,1],10));
  const [a,b] = pair();
  a.confirm(5); b.confirm(5);
  for (const bid of [[0,1,1],[9,1,1],[2,1.1,1],[1,2],null,['3',2,1]]) {
    assert.ok(!validBid(bid,10));
    a.receive({...b.packet(),bid},6);
    assert.equal(a.round,1);
  }
  a.receive({...b.packet(),cell:99,bid:[2,1,1]},7);
  assert.equal(a.round,1);
  b.receive(a.packet(),8); a.receive(b.previous,9);
  assert.deepEqual(a.last.map(i=>a.board[i]),[1,2,1]);
  for (const cell of [-1,1.5,225,112]) assert.equal(b.select(cell),false);
});

test('30s picks: keep a valid preview once, charge the full phase and recover a lost auto packet', () => {
  const a = new PointGame(1,0), b = new PointGame(2,0);
  assert.equal(a.deadline,30000);
  assert.equal(a.autoConfirm(29999),false);
  assert.equal(a.select(42,29999),true);
  assert.equal(a.select(43,30000),false);
  assert.equal(a.timeout(30000),1);
  assert.equal(a.confirm(30000),false);
  assert.equal(b.autoConfirm(31000),false); // never invent the other player's choice
  assert.equal(b.loser,0);
  assert.equal(a.autoConfirm(30100),true);
  assert.equal(a.autoConfirm(30101),false);
  assert.deepEqual(a.cells,[42]);
  assert.equal(a.packet().autoPick,true);
  assert.equal(a.packet().pickMs,30000);
  assert.equal(b.remaining(2,32000),360000);
  assert.equal(b.receive(a.packet(),32500),true);
  assert.equal(b.receive(a.packet(),32600),false);
  assert.equal(b.deadline,62500);
  assert.deepEqual(b.bank,[0,330000,360000]);
  assert.deepEqual(b.bank,a.bank);
  assert.ok(a.dirty && b.dirty);
  assert.equal(b.select(90,62499),true);
  assert.equal(b.confirm(62499),true);
  assert.equal(b.autoConfirm(62500),false);
  assert.equal(b.packet().autoPick,false);
  assert.equal(a.receive(b.packet(),62700),true);
  assert.deepEqual(a.cells,b.cells);
});

test('missing or invalid previews choose nearest free cells, then a distinct bridge', () => {
  for (const taken of [false,true]) {
    const a = new PointGame(1,0), b = new PointGame(2,0);
    if (taken) { a.board[112] = b.board[112] = 1; a.preview = 112; }
    a.autoConfirm(30000);
    assert.equal(a.cells[0],taken ? 97 : 112);
    b.receive(a.packet(),30020);
    b.preview = a.cells[0];
    b.autoConfirm(60020);
    assert.equal(b.cells[1],taken ? 111 : 97);
    assert.equal(new Set(b.cells).size,3);
    assert.equal(a.receive(b.packet(),60100),true);
    assert.deepEqual(a.cells,b.cells);
  }
});

test('45s automatic bid: use current valid values or 1 each, keeping bids private until ready', () => {
  const [a,b] = pair();
  a.bids = [4,3,1]; b.bids = [1,1,9];
  assert.equal(a.deadline,45004);
  assert.equal(a.autoConfirm(45003),false);
  assert.equal(a.confirm(45004),false);
  assert.equal(b.confirm(5),false);
  assert.equal(a.autoConfirm(45004),true);
  assert.equal(a.autoConfirm(45005),false);
  assert.equal(a.packet().autoBid,true);
  assert.equal(a.packet().bidMs,45000);
  assert.equal(a.packet().bid,undefined);
  assert.equal(b.autoConfirm(45200),true);
  assert.deepEqual(b.bids,[1,1,1]);
  assert.equal(b.receive(a.packet(),47600),true);
  assert.deepEqual(b.packet().bid,[1,1,1]);
  assert.equal(a.receive(b.packet(),47700),true);
  assert.equal(a.previous.autoBid,true);
  assert.deepEqual(a.previous.bid,[4,3,1]);
  assert.equal(b.receive(a.previous,50300),true);
  assert.deepEqual(a.board,b.board);
  assert.deepEqual(a.bank,[0,314999,314999]);
  assert.deepEqual(a.bank,b.bank);
  assert.deepEqual(a.budget,[0,11,13]);
  assert.deepEqual(b.idle,[0,0,0]);
  assert.ok(a.dirty && b.dirty);
});

test('a lost automatic B pick is recovered with a later manual lock across clock origins', () => {
  const a = new PointGame(1,0), b = new PointGame(2,100000);
  a.select(112,10); a.confirm(20);
  b.receive(a.packet(),100050);
  assert.equal(b.autoConfirm(130050),true);
  assert.equal(b.confirm(132050),true);
  const packet = JSON.parse(JSON.stringify(b.packet()));
  assert.equal(packet.autoPick,true);
  assert.equal(packet.autoBid,false);
  assert.equal(a.receive(packet,32100),true);
  assert.equal(a.receive(packet,32101),false);
  assert.deepEqual(a.cells,b.cells);
  assert.deepEqual(a.bank,b.bank);
  assert.equal(a.confirm(32200),true);
  assert.equal(b.receive(a.packet(),132300),true);
  assert.equal(a.receive(b.previous,32350),true);
  assert.ok(a.dirty && b.dirty);
  assert.deepEqual(a.idle,[0,0,0]);
  assert.deepEqual(a.board,b.board);
});

test('manual bid in flight when the other bid auto-locks is counted once', () => {
  const [a,b] = pair();
  assert.equal(b.confirm(45002),true);
  assert.equal(b.autoConfirm(45003),false);
  assert.equal(a.autoConfirm(45004),true);
  assert.equal(a.receive(b.packet(),45500),true);
  assert.equal(a.receive(b.packet(),45501),false);
  assert.equal(b.receive(a.packet(),45600),true);
  assert.equal(a.receive(b.previous,45700),true);
  assert.deepEqual(a.bank,b.bank);
  assert.deepEqual(a.idle,[0,0,0]);
});

test('sender durations synchronize banks across different clock origins, dropped picks and delayed reveals', () => {
  const a = new PointGame(1,1000), b = new PointGame(2,100000);
  a.select(110,3000); a.confirm(4000);
  b.receive(a.packet(),103400);
  b.select(112,105000); b.confirm(105400);
  b.confirm(110400); // B pick packet lost; first received together with ready
  assert.equal(a.receive(b.packet(),11800),true);
  assert.equal(a.receive(b.packet(),11900),false);
  assert.deepEqual(a.bank,[0,357000,353000]);
  assert.equal(a.remaining(2,15000),353000);
  assert.equal(a.remaining(1,15000),353800);
  a.confirm(15800);
  assert.equal(a.deadline,15800);
  assert.equal(a.timeout(50000),0);
  assert.equal(a.remaining(1,20000),353000);
  b.receive(a.packet(),115000);
  a.receive(b.previous,21000);
  assert.deepEqual(a.bank,[0,353000,353000]);
  assert.deepEqual(a.bank,b.bank);
  assert.equal(a.timeout(51000),2);
  assert.equal(b.timeout(145000),2);
});

test('reject missing durations and mismatched auto flags without marking a clean match', () => {
  const g = new PointGame(2,0);
  for (const pickMs of [-1,30000,undefined,null,'1',NaN]) {
    assert.equal(g.receive({r:1,cell:112,ready:false,pickMs},3000),false);
  }
  for (const autoPick of [true,'true',1,null]) {
    assert.equal(g.receive({r:1,cell:112,ready:false,pickMs:1,autoPick},3000),false);
  }
  assert.equal(g.dirty,false);
  assert.deepEqual(g.bank,[0,360000,360000]);
  const [a,b] = pair();
  b.confirm(10);
  assert.equal(a.receive({...b.packet(),bidMs:45000},11),false);
  assert.equal(a.receive({...b.packet(),autoBid:true},11),false);
  assert.equal(a.dirty,false);
  assert.equal(a.peerReady,false);
});

test('total time takes priority over automatic confirmation, including exact phase limit', () => {
  for (const limit of [4000,30000]) {
    const a = new PointGame(1,0), b = new PointGame(2,0);
    a.bank[1] = b.bank[1] = limit;
    a.select(42,1000);
    assert.equal(a.deadline,limit);
    assert.equal(a.confirm(limit),false);
    assert.equal(a.autoConfirm(limit),false);
    assert.equal(a.loser,1);
    assert.equal(a.remaining(1,limit),0);
    assert.deepEqual(a.cells,[]);
    b.autoConfirm(limit+999);
    assert.equal(b.loser,0);
    b.autoConfirm(limit+1000);
    assert.equal(b.loser,1);
    assert.deepEqual(b.bank,a.bank);
    assert.equal(b.receive({r:1,cell:42,ready:false,pickMs:1},limit+1001),false);
  }
});

test('remote bank has exactly one second of grace, not extended by delayed ticks', () => {
  for (const delay of [999,1000]) {
    const [a,b] = pair();
    a.bank[2] = b.bank[2] = 500;
    assert.equal(b.confirm(502),true);
    assert.equal(a.receive(b.packet(),504+delay),delay < 1000);
    assert.equal(a.loser,delay < 1000 ? 0 : 2);
    assert.equal(a.remaining(2,2000),delay < 1000 ? 1 : 0);
  }
});

test('simultaneous short banks: earliest expiry wins precedence, equal expiry waits for both', () => {
  for (const second of [500,600]) {
    const [a,b] = pair();
    for (const g of [a,b]) {
      g.bank = [0,500,second];
      g.autoConfirm(g.started+1600);
      assert.equal(g.loser,second === 500 ? 3 : 1);
      assert.equal(g.outcome,0);
    }
  }
  const [a,b] = pair();
  a.bank[1] = a.bank[2] = b.bank[1] = b.bank[2] = 500;
  a.autoConfirm(504);
  assert.equal(a.loser,0);
  b.confirm(502);
  assert.equal(a.receive(b.packet(),800),true);
  assert.equal(a.loser,1);
});

// Run real pack/unpack transitions, including a lost reveal recovered from the next round.
function playRound(a,b,autoPicks,autoBids) {
  const players = [null,a,b];
  let t = Math.max(a.started,b.started);
  for (const p of [a.first,3-a.first]) {
    const g = players[p];
    const cell = g.board.findIndex((v,i) => !v && !g.cells.includes(i));
    assert.equal(g.select(cell,t+1),true);
    t += autoPicks.includes(p) ? 30000 : 2;
    assert.ok(autoPicks.includes(p) ? g.autoConfirm(t) : g.confirm(t));
    assert.ok(players[3-p].receive(g.packet(),t));
  }
  for (const g of [a,b]) {
    assert.ok(autoBids.includes(g.me) ? g.autoConfirm(t+45000) : g.confirm(t+1));
  }
  t += autoBids.length ? 45000 : 1;
  assert.ok(b.receive(a.packet(),t+1));
  assert.ok(a.receive(b.packet(),t+2));
  assert.ok(b.receive({...a.previous,replay:true},t+3));
  assert.equal(b.receive(a.previous,t+4),false);
  assert.deepEqual(a.board,b.board);
  assert.deepEqual(a.bank,b.bank);
  assert.deepEqual(a.idle,b.idle);
  assert.equal(a.loser,b.loser);
}

test('both idle throughout first round: no stones, carry, or victory', () => {
  const a = new PointGame(1,0), b = new PointGame(2,0);
  playRound(a,b,[1,2],[1,2]);
  assert.ok(a.previous.autoPick && a.previous.autoBid);
  assert.equal(a.loser,3);
  assert.equal(a.outcome,0);
  assert.equal(a.round,1);
  assert.equal(a.board.some(Boolean),false);
  assert.deepEqual(a.budget,[0,10,10]);
});

test('two completely automatic rounds lose before placement, regardless of pick order', () => {
  for (const idle of [1,2]) {
    const a = new PointGame(1,0), b = new PointGame(2,0);
    playRound(a,b,[idle],[idle]);
    assert.equal(a.loser,0);
    assert.equal(a.idle[idle],1);
    assert.equal(a.round,2);
    const board = a.board.slice();
    playRound(a,b,[idle],[idle]);
    assert.equal(a.loser,idle);
    assert.equal(a.outcome,0);
    assert.deepEqual(a.board,board);
  }
});

test('either direct confirmation resets the idle streak, never the school exclusion', () => {
  const a = new PointGame(1,0), b = new PointGame(2,0);
  playRound(a,b,[],[]);
  assert.ok(!a.dirty && !b.dirty);
  playRound(a,b,[1,2],[1,2]);
  assert.deepEqual(a.idle,[0,1,1]);
  playRound(a,b,[1],[2]);
  assert.deepEqual(a.idle,[0,0,0]);
  assert.ok(a.dirty && b.dirty);
  assert.equal(a.loser,0);
});

test('clock names the remaining action at ten seconds and freezes the bank while waiting', () => {
  const g = new PointGame(1,0);
  const clock = {classList:{toggle(name,on) { clock.urgent = on; }}};
  pointClock({clock},g,19999);
  assert.equal(clock.urgent,false);
  pointClock({clock},g,20000);
  assert.equal(clock.urgent,true);
  assert.match(clock.textContent,/10초.*빈칸.*A 확정.*5:40/);
  g.select(110,20000); g.confirm(20000);
  pointClock({clock},g,24000);
  assert.equal(clock.urgent,false);
  assert.match(clock.textContent,/상대 26초.*5:40/);
  const [a] = pair();
  pointClock({clock},a,35004);
  assert.match(clock.textContent,/10초.*배분 확정/);
});

test('deterministic bridge and last three cells', () => {
  const board = new Uint8Array(225);
  assert.equal(bridge(board,0,1),15);
  board.fill(1); board[0]=board[100]=board[224]=0;
  assert.equal(bridge(board,100,0),224);
});

test('no wrapping; overlines, diagonals, single winner and simultaneous draw', () => {
  for (const step of [1,15,14,16]) {
    const board = new Uint8Array(225);
    for(let i=0;i<6;i++) board[7+step*i]=1;
    assert.equal(lines(board).length,1);
  }
  const board = new Uint8Array(225); board.fill(1,12,17);
  assert.equal(lines(board).length,0);
  for (const simultaneous of [false,true]) {
    const [a,b] = pair();
    for (const g of [a,b]) {
      g.board.fill(1,106,110);
      if (simultaneous) g.board.fill(2,113,117);
      g.confirm(5);
    }
    a.receive(b.packet(),6); b.receive(a.packet(),7); a.receive(b.previous,8);
    assert.equal(a.outcome,simultaneous?3:1);
    assert.equal(b.outcome,a.outcome);
    assert.equal(a.timeout(1e6),0);
    assert.equal(a.confirm(10),false);
    assert.equal(a.receive(b.previous,9),false);
  }
});
