import test from 'node:test';
import assert from 'node:assert/strict';
import { PointGame } from '../src/point-game.js';
import { OmokGame } from '../src/duel-clock.js';
import { tableState, phaseKey, canPick } from '../src/omok-controls.js';

test('preview is local, pass invalidates it without adding a move',()=>{
  const clock=new OmokGame(0,15),s={clock,phase:'play',me:1},key=phaseKey(s);
  assert.equal(tableState(s,0).ghost,0);assert.equal(clock.board[0],0);
  assert.equal(canPick(s,-1),false);assert.equal(canPick(s,225),false);
  clock.pass(60000);assert.notEqual(key,phaseKey(s));
  assert.equal(tableState(s,0).ghost,-1);assert.deepEqual(tableState(s).last,[]);
  clock.place(0,61000);assert.deepEqual(tableState(s).last,[0]);assert.equal(canPick(s,0),false);
  assert.equal(canPick(s,1),true);s.resigning=1;assert.equal(canPick(s,1),false);
});
test('five or more stones highlight the entire winning row only after the win',()=>{
  const clock=new OmokGame(0,15),s={clock,me:1,phase:'play'};
  for(const i of [0,15,1,17,2,19,4,21,5,23,3]) {
    assert.deepEqual(tableState(s).lines,[]);clock.place(i,clock.turn+1);
  }
  s.phase='over';assert.deepEqual(tableState(s).lines,[{start:0,end:5,color:1}]);assert.equal(canPick(s,9),false);
});
test('B hover previews C without changing a confirmed cell, packet or timeout choice',()=>{
  const point=new PointGame(2,0),s={phase:'play',me:2,point};
  point.pick(109,1);const before=point.packet();assert.equal(canPick(s,109),false);
  assert.deepEqual(tableState(s,115).markers,[109,115,112]);point.board[112]=1;
  assert.deepEqual(tableState(s,115).markers,[109,115,97]);
  assert.deepEqual(point.packet(),before);assert.equal(point.preview,-1);assert.deepEqual(point.cells,[109]);
  point.select(115,2);point.confirm(3);const view=tableState(s);
  assert.deepEqual(view.markers,[109,115,97]);assert.equal(view.confirmed,3);
  point.bids=[4,2,2];point.budget[1]=12;assert.deepEqual(tableState(s),view);
  assert.equal(point.packet().bid,undefined);
});
test('all three stones appear together, both lines remain on a draw',()=>{
  const point=new PointGame(1,0),s={phase:'play',point,me:1};
  point.board.fill(1,0,4);point.board.fill(2,30,34);point.pick(4,1);point.pick(34,2);
  point.settle([1,1,1],5);s.phase='over';const v=tableState(s);
  assert.equal(point.outcome,3);assert.deepEqual(v.last,[4,34,19]);assert.deepEqual(v.markers,[]);
  assert.deepEqual(v.lines.map(l=>l.color),[1,2]);
});
