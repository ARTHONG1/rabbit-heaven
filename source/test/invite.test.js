import test from 'node:test';
import assert from 'node:assert/strict';
import {nearby, InviteLimit, inboxEnabled} from '../src/invite.js';

test('invitations default to on for new or reset settings and respect a saved opt-out', () => {
  assert.equal(inboxEnabled(null), true);
  assert.equal(inboxEnabled('0'), false);
  assert.equal(inboxEnabled('1'), true);
});

test('one nearby button, stable tie, no fallback when selected rabbit leaves',()=>{
  const pos={x:0,z:0}, a={id:0,alive:true,seen:1,tx:4.5,tz:0}, b={...a,id:3};
  const players=[b,a,{...a,id:2,tx:1,seen:0},{...a,id:1,tx:0,alive:false}];
  assert.equal(nearby(players,pos,4000),a);
  a.tx=4.6;
  assert.equal(nearby(players,pos,4000,a.id),undefined);
  assert.equal(nearby(players,pos,4000,a.id,5),a);
  assert.equal(nearby(players,pos,4000),b);
  assert.equal(nearby(players,pos,4001),undefined);
});
test('one per target per minute, 10s between sends and at most three per minute',()=>{
  const l=new InviteLimit();
  assert.ok(l.take(1,0)); assert.equal(l.remaining(1,1000),59);
  assert.ok(!l.take(2,9999)); assert.ok(l.take(2,10000)); assert.ok(l.take(3,20000));
  assert.ok(!l.take(4,30000)); assert.ok(!l.take(1,59999)); assert.ok(l.take(1,60000));
});
test('20s quiet period starts at dismissal, not initial display',()=>{
  const l=new InviteLimit(); l.take(6,0); l.rest(19000);
  assert.ok(!l.take(7,38999)); assert.ok(l.take(7,39000)); assert.ok(!l.take(6,49000));
});
