import test from 'node:test';
import assert from 'node:assert/strict';
import { PointGame, lines } from '../src/point-game.js';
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
test('local hover follows legal tap order, including undo and restart, without changing the draft',()=>{
  const point=new PointGame(1,0),s={phase:'play',me:1,point},key=phaseKey(s);
  assert.equal(canPick(s,361),false);assert.equal(canPick(s,360),true);
  point.select(360,1);assert.notEqual(phaseKey(s),key);
  assert.equal(canPick(s,360),true);assert.equal(canPick(s,0),false);
  assert.deepEqual(tableState(s,358).markers,[360,358]);
  point.select(358,2);assert.deepEqual(tableState(s).markers,[360,358]);
  const packet=point.packet(),preview=tableState(s,359);
  assert.deepEqual(point.packet(),packet);assert.equal(packet.cells,undefined);
  assert.deepEqual(preview.markers,[360,358,359]);assert.equal(preview.confirmed,2);
  assert.deepEqual(point.draft,[360,358]);assert.deepEqual(point.cells,[]);
  point.select(359,3);assert.equal(tableState(s,0).restart,0);
  assert.deepEqual(tableState(s,358).markers,[360,358,359]);assert.equal(canPick(s,358),true);
  point.select(0,4);assert.deepEqual(tableState(s).markers,[0]);
  point.select(0,5);assert.deepEqual(tableState(s).markers,[]);
});

test('only the picker sees the draft and no private allocations are passed to the scene',()=>{
  const point=new PointGame(2,0),s={phase:'play',me:2,point};
  point.draft=[0,2];assert.equal(canPick(s,1),false);assert.deepEqual(tableState(s,1).markers,[]);
  point.pick([0,2,1],3,3);const view=tableState(s,3);
  assert.deepEqual(view.markers,[0,2,1]);assert.equal(view.confirmed,3);
  point.bids=[4,2,2];point.budget=12;assert.deepEqual(tableState(s),view);
  assert.ok(!('bids' in view)&&!('budget' in view));
});

test('point result shows both exact fives and all last stones, but not an overline',()=>{
  const point=new PointGame(1,0),s={phase:'over',point,me:1};
  point.board.fill(1,0,5);point.board.fill(2,19,24);point.board.fill(1,38,44);
  point.last=[4,23,42];point.lines=lines(point.board);
  const v=tableState(s);assert.deepEqual(v.last,[4,23,42]);assert.deepEqual(v.markers,[]);
  assert.deepEqual(v.lines,[{start:0,end:4,color:1},{start:19,end:23,color:2}]);
});
