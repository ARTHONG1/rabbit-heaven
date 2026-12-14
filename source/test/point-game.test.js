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

test('15s per pick: previews never extend time or auto-confirm, only the picker can expire', () => {
  const a = new PointGame(1,0), b = new PointGame(2,0);
  assert.equal(a.deadline,15000);
  assert.equal(a.timeout(14999),0);
  assert.equal(a.select(42,14999),true);
  assert.equal(a.select(43,15000),false);
  assert.equal(a.timeout(15000),1);
  assert.equal(a.confirm(15000),false);
  assert.deepEqual(a.cells,[]);
  assert.equal(a.preview,42);
  assert.equal(b.remaining(2,15000),240000);
  assert.equal(b.receive({r:1,cell:42,ready:false,pickMs:14999},15500),true);
  assert.equal(b.deadline,30500);
  assert.equal(b.timeout(30499),0);
  assert.equal(b.timeout(30500),2);
  assert.deepEqual(b.cells,[42]);
});

test('25s simultaneous bids: no defaults, late local lock rejected, in-flight lock still accepted', () => {
  const [a,b] = pair();
  assert.equal(a.deadline,25004);
  assert.equal(a.timeout(25003),0);
  assert.equal(a.timeout(25004),3);
  assert.equal(a.confirm(25004),false);
  assert.equal(a.locked,false);
  assert.equal(b.confirm(25002),true);
  assert.equal(b.timeout(25003),1);
  assert.equal(a.receive(b.packet(),25500),true);
  assert.equal(a.timeout(25500),1);
  assert.equal(a.packet().bid,undefined);
  const [c,d] = pair();
  c.confirm(5); d.receive(c.packet(),6);
  assert.equal(c.timeout(25004),2);
  assert.equal(d.timeout(25003),2);
});

test('a delayed timer does not extend the one-second transmission grace', () => {
  const b = new PointGame(2,0);
  assert.equal(b.receive({r:1,cell:42,ready:false,pickMs:14999},16000),false);
  const [a,peer] = pair();
  peer.confirm(25000);
  assert.equal(a.receive(peer.packet(),26004),false);
  assert.equal(a.peerReady,false);
});

test('sender durations synchronize banks across different clock origins, dropped picks and delayed reveals', () => {
  const a = new PointGame(1,1000), b = new PointGame(2,100000);
  a.select(110,3000); a.confirm(4000);
  b.receive(a.packet(),103400);
  b.select(112,105000); b.confirm(105400);
  b.confirm(110400); // B pick packet lost; first received together with ready
  assert.equal(a.receive(b.packet(),11800),true);
  assert.equal(a.receive(b.packet(),11900),false);
  assert.deepEqual(a.bank,[0,237000,233000]);
  assert.equal(a.remaining(2,15000),233000);
  assert.equal(a.remaining(1,15000),233800);
  a.confirm(15800);
  assert.equal(a.deadline,15800);
  assert.equal(a.timeout(50000),0);
  assert.equal(a.remaining(1,20000),233000);
  b.receive(a.packet(),115000);
  a.receive(b.previous,21000);
  assert.deepEqual(a.bank,[0,233000,233000]);
  assert.deepEqual(a.bank,b.bank);
  assert.equal(a.timeout(36000),2);
  assert.equal(b.timeout(130000),2);
});

test('a short personal bank caps each phase independently and bad durations never extend it', () => {
  const g = new PointGame(1,0);
  g.bank[1] = 4000;
  assert.equal(g.deadline,4000);
  assert.equal(g.timeout(4000),1);
  g.select(110,1000); g.confirm(2000);
  for (const pickMs of [-1,15000,null,'1',NaN]) {
    assert.equal(g.receive({r:1,cell:112,ready:false,pickMs},3000),false);
  }
  g.receive({r:1,cell:112,ready:false,pickMs:1000},3000);
  assert.equal(g.deadline,5000);
  assert.equal(g.timeout(5000),1);
  assert.equal(g.confirm(5000),false);
  const [a,b] = pair();
  a.bank[1] = 500;
  assert.equal(a.confirm(503),true);
  assert.equal(a.deadline,25004);
  b.confirm(10);
  assert.equal(a.receive({...b.packet(),bidMs:25000},11),false);
  assert.equal(a.timeout(25004),2);
  assert.equal(a.remaining(1,25004),1);
});

test('clock warns at five seconds and shows frozen personal bank while waiting', () => {
  const g = new PointGame(1,0);
  const clock = {classList:{toggle(name,on) { clock.urgent = on; }}};
  pointClock({clock},g,9999);
  assert.equal(clock.urgent,false);
  pointClock({clock},g,10000);
  assert.equal(clock.urgent,true);
  assert.match(clock.textContent,/5초.*서둘러요.*3:50/);
  g.select(110,10000); g.confirm(10000);
  pointClock({clock},g,14000);
  assert.equal(clock.urgent,false);
  assert.match(clock.textContent,/상대 11초.*3:50/);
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
