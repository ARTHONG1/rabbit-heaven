import test from 'node:test';
import assert from 'node:assert/strict';
import {OmokClock, mmss, expired, rpsResult} from '../src/duel-clock.js';

test('Omok allows 59.999s but rejects a move at 60s; the other clock is frozen',()=>{
  const c=new OmokClock(200);
  assert.equal(c.deadline,60200);
  assert.equal(c.remaining(2,60200),180000);
  assert.equal(c.move(60200),false);
  assert.equal(c.move(60199),true);
  assert.equal(c.remaining(1,120199),120001);
  assert.equal(mmss(c.remaining(2,60200)),'3:00');
});
test('Omok clocks agree across different origins and a short delivery delay, capped by bank',()=>{
  const a=new OmokClock(0), b=new OmokClock(47000);
  for(const ms of [59000,500,59000,500,59000,500]) {
    const [mine,theirs]=a.player===1?[a,b]:[b,a];
    assert.ok(mine.move(mine.started+ms));
    assert.ok(theirs.move(theirs.started+ms+340,mine.spent));
    assert.deepEqual(a.bank,b.bank);
  }
  assert.equal(a.deadline-a.started,3000);
  assert.equal(a.move(a.deadline),false);
  assert.equal(b.move(b.deadline+1000,2999),false);
  for(const ms of [NaN,-1,3000,Infinity]) assert.equal(b.move(b.deadline,ms),false);
  assert.ok(b.move(b.deadline+900,2999));
});
test('simultaneous clocks distinguish no choice, one choice, and a shorter bank',()=>{
  assert.equal(expired(8999,8000,8000),0);
  assert.equal(expired(9000,8000,8000),3);
  assert.equal(expired(9000,Infinity,8000),2);
  assert.equal(expired(9000,8000,8080),1);
  assert.equal(expired(9000,Infinity,Infinity),0);
});
test('RPS ends after two wins or seven hands including ties',()=>{
  assert.equal(rpsResult(1,1,6),undefined);
  assert.equal(rpsResult(2,0,2),true);
  assert.equal(rpsResult(0,2,2),false);
  assert.equal(rpsResult(0,0,7),null);
  assert.equal(rpsResult(1,0,7),true);
});
