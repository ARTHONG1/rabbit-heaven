import test from 'node:test';
import assert from 'node:assert/strict';
import {OmokClock, OmokGame, mmss, rpsHand, rpsResult} from '../src/duel-clock.js';

test('Omok allows 59.999s but rejects a move at 60s; the other clock is frozen',()=>{
  const c=new OmokClock(200);
  assert.equal(c.deadline,60200);
  assert.equal(c.remaining(2,60200),300000);
  assert.equal(c.move(60200),false);
  assert.equal(c.move(60199),true);
  assert.equal(c.remaining(1,120199),240001);
  assert.equal(mmss(c.remaining(2,60200)),'5:00');
});
test('Omok clocks agree across different origins and a short delivery delay, capped by bank',()=>{
  const a=new OmokClock(0), b=new OmokClock(47000);
  for(const ms of [59000,500,59000,500,59000,500,59000,500,59000,500]) {
    const [mine,theirs]=a.player===1?[a,b]:[b,a];
    assert.ok(mine.move(mine.started+ms));
    assert.ok(theirs.move(theirs.started+ms+340,mine.spent));
    assert.deepEqual(a.bank,b.bank);
  }
  assert.equal(a.deadline-a.started,5000);
  assert.equal(a.move(a.deadline),false);
  assert.equal(b.move(b.deadline+1000,4999),false);
  for(const ms of [NaN,-1,5000,Infinity]) assert.equal(b.move(b.deadline,ms),false);
  assert.ok(b.move(b.deadline+900,4999));
});
test('Omok passes without a stone and checks actual colors on both boards',()=>{
  const a=new OmokGame(0,15), b=new OmokGame(47000,15);
  for (const i of [0,-1,1,15,2,16,3,17,4]) {
    const [mine,other]=a.player===1?[a,b]:[b,a];
    if (i===-1) {
      assert.equal(mine.pass(mine.deadline-1),false);
      assert.ok(mine.pass(mine.deadline));
      assert.equal(other.receive(mine.packet(),other.deadline-1001),false);
    } else assert.ok(mine.place(i,mine.started+500));
    const packet=mine.packet(), time=i===-1?other.deadline-100:other.started+600;
    assert.equal(packet.cell,i);
    assert.ok(other.receive(packet,time));
    assert.equal(other.receive(packet,time),false);
    assert.deepEqual(a.board,b.board);
    assert.deepEqual(a.bank,b.bank);
  }
  for (const game of [a,b]) {
    assert.equal(game.turn,9);
    assert.equal(game.stones.length,8);
    assert.equal(game.winner,1);
    assert.equal(game.board[1],1);
    assert.equal(game.board[15],2);
    assert.equal(game.place(5,game.started+50),false);
  }
});
test('Omok forfeits only on repeated misses of own turns or bank exhaustion',()=>{
  const c=new OmokGame(0,15);
  assert.ok(c.pass(c.deadline));
  assert.equal(c.loser,0);
  assert.ok(c.place(1,c.started+100));
  assert.equal(c.place(1,c.started+100),false);
  assert.ok(c.pass(c.deadline));
  assert.equal(c.loser,1);
  assert.equal(c.place(2,c.started+100),false);
  const d=new OmokClock(0);
  d.bank[1]=250;
  assert.ok(d.pass(250));
  assert.equal(d.bank[1],0);
  assert.equal(d.loser,1);
});
test('Omok valid play clears missed turns and two adjacent passes are neutral',()=>{
  const c=new OmokClock(0);
  c.pass(c.deadline);
  for(let i=0;i<3;i++) assert.ok(c.move(c.started+120));
  assert.ok(c.pass(c.deadline));
  assert.equal(c.loser,0);
  assert.ok(c.pass(c.deadline));
  assert.equal(c.loser,3);
});
test('RPS scores one missing hand, retries two missing hands, and handles normal choices',()=>{
  assert.equal(rpsHand(-1,-1),null);
  for (let h=0;h<3;h++) {
    assert.equal(rpsHand(h,-1),'승');
    assert.equal(rpsHand(-1,h),'패');
    assert.equal(rpsHand(h,h),'무');
    assert.equal(rpsHand(h,(h+1)%3),'승');
    assert.equal(rpsHand(h,(h+2)%3),'패');
  }
});
test('RPS ends after two wins or seven hands including ties',()=>{
  assert.equal(rpsResult(1,1,6),undefined);
  assert.equal(rpsResult(2,0,2),true);
  assert.equal(rpsResult(0,2,2),false);
  assert.equal(rpsResult(0,0,7),null);
  assert.equal(rpsResult(1,0,7),true);
});
