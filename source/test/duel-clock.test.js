import test from 'node:test';
import assert from 'node:assert/strict';
import {OmokClock, OmokGame, rpsHand, rpsResult} from '../src/duel-clock.js';

test('Omok allows 59.999s but rejects a move at 60s; each new turn starts at 60s',()=>{
  const c=new OmokClock(200);
  assert.equal(c.deadline,60200);
  assert.equal(c.move(60200),false);
  assert.equal(c.move(60199),true);
  assert.equal(c.deadline,120199);
  assert.equal(c.spent,59999);
});

test('both Omok players can exceed five minutes with different clock origins and delivery delay',()=>{
  const a=new OmokGame(0,15), b=new OmokGame(47000,15);
  for (let i=0; i<12; i++) {
    const [mine,theirs]=a.player===1?[a,b]:[b,a];
    assert.ok(mine.place(i,mine.started+59000));
    assert.ok(theirs.receive(mine.packet(),theirs.started+59340));
    for (const c of [mine,theirs]) {
      assert.equal(c.deadline-c.started,60000);
      assert.equal(c.loser,0);
      assert.equal(c.spent,59000);
    }
  }
  assert.equal(a.move(a.deadline),false);
  assert.equal(b.move(b.deadline+1000,59999),false);
  for(const ms of [NaN,-1,60000,Infinity]) assert.equal(b.move(b.deadline,ms),false);
  assert.ok(b.move(b.deadline+900,59999));
  assert.ok(a.pass(a.deadline));
  assert.equal(a.loser,0);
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
    assert.equal(a.player,b.player);
    assert.deepEqual(a.packet(),b.packet());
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
test('Omok forfeits only on repeated misses of own turns',()=>{
  const c=new OmokGame(0,15);
  assert.ok(c.pass(c.deadline));
  assert.equal(c.loser,0);
  assert.ok(c.place(1,c.started+100));
  assert.equal(c.place(1,c.started+100),false);
  assert.ok(c.pass(c.deadline));
  assert.equal(c.loser,1);
  assert.equal(c.place(2,c.started+100),false);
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
