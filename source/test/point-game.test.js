import test from 'node:test';
import assert from 'node:assert/strict';
import { PointGame, bridge, lines, validBid, nextBudget } from '../src/point-game.js';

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

test('90s per step, deterministic bridge and last three cells', () => {
  const g = new PointGame(1,0);
  assert.ok(!g.expire(89999)); assert.ok(g.expire(90000));
  assert.ok(!g.expire(180001));
  g.receive({r:1,ready:false,cell:0},180010);
  assert.ok(!g.expire(270009)); assert.ok(g.expire(270010)); assert.ok(g.locked);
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
    assert.equal(a.receive(b.previous,9),false);
  }
});
