import test from 'node:test';
import assert from 'node:assert/strict';
import {PointGame, SIZE, choices, lines, judge, nextBudget, validBid, total} from '../src/point-game.js';
import {seal,colors,validSet} from '../src/point-compare.js';
import {pointClock} from '../src/point-ui.js';
const empty=()=>new Uint8Array(361), low=[1,1,1];
const pair=()=>[new PointGame(1,0),new PointGame(2,1_000_000)];
function pick([a,b],cells) {
  for(const i of cells) assert.ok(a.select(i,a.started+1));
  assert.deepEqual(a.packet(),{r:a.round});
  assert.ok(a.confirm(a.started+2));
  assert.ok(b.receive(a.packet(),b.started+37));
  assert.deepEqual(a.cells,b.cells);
}
async function sync([a,b]) {
  await Promise.all([a.exchange.busy,b.exchange.busy]);
  assert.ok(!a.failed && !b.failed);
}
async function step([a,b]) {
  await sync([a,b]);
  const am=structuredClone(a.packet()), bm=structuredClone(b.packet());
  a.receive(bm,a.started+20); b.receive(am,b.started+25);
}
async function finish(players) {
  for(let i=0;i<3;i++) await step(players);
  await sync(players);
  const [a,b]=players;
  assert.deepEqual(a.board,b.board);assert.equal(a.outcome,b.outcome);
  assert.equal(a.round,b.round);assert.ok(a.previous && b.previous);
}
async function play([a,b],cells,black,white) {
  pick(a.picking?[a,b]:[b,a],cells);
  a.bids=black;b.bids=white;
  for(const g of [a,b]) assert.ok(g.confirm(g.started+3));
  await finish([a,b]);
}
test('19 lines, 1224 distinct in-bounds consecutive triples on all four axes',()=>{
  assert.equal(SIZE,19);
  const all=choices(empty());
  assert.equal(new Set(all.map(String)).size,1224);
  for(const [d,n] of [[1,323],[19,323],[20,289],[-18,289]]) {
    const group=all.filter(([a,b])=>b-a===d);
    assert.equal(group.length,n);
    for(const [a,b,c] of group) {
      assert.equal(c-b,d);assert.ok(Math.abs(a%19-c%19)<=2);
    }
  }
});
test('only selector drafts; endpoints first, invalid gaps, undo, restart and order',()=>{
  const [a,b]=pair();
  assert.equal(b.select(8,b.started+1),false);
  for(const i of [null,'0',NaN,-1,361,.25]) assert.equal(a.select(i,0),false);
  assert.ok(a.select(0,1));assert.ok(a.select(2,2));
  for(const i of [19,18,20,3]) assert.equal(a.select(i,3),false);
  assert.equal(a.confirm(4),false);assert.ok(a.select(1,5));
  assert.deepEqual(a.markers,[0,2,1]); assert.ok(a.select(2,6));
  assert.deepEqual(a.markers,[0,1]);a.select(2,7);a.select(26,8);
  assert.deepEqual(a.markers,[26]);a.select(26,9);assert.deepEqual(a.markers,[]);
  a.board[1]=1;a.select(0,10);assert.ok(!a.canSelect(2) && !a.canSelect(1));
});
test('invalid, forged, late and reordered selections never replace a confirmed triple',()=>{
  const [a,b]=pair();const pkt={r:1,cells:[2,0,1],pickMs:19};
  assert.ok(!a.receive(pkt,1));b.board[180]=1;
  for(const cells of [[0,1],[1,2,2],[1,3,4],[18,19,20],[0,1,20],[178,179,180],[0,,2],[359,360,361]])
    assert.ok(!b.receive({...pkt,cells},b.started));
  for(const pickMs of [undefined,NaN,Infinity,-1,90001]) assert.ok(!b.receive({...pkt,pickMs},b.started));
  assert.ok(b.receive(pkt,b.started+125));assert.equal(b.deadline,1_090_125);
  assert.ok(!b.receive({...pkt,cells:[0,1,2]},b.started+1));
  assert.deepEqual(b.cells,[2,0,1]);assert.ok(!b.receive(pkt,b.started+2));
});
test('integer minimum and natural carry maximum, no forced spend',()=>{
  for(const v of [[],[1,1],[0,2,1],[1,1,-1],[8,1,2],[2.5,1,1],[1,,1],[1,2,3,4],['1',1,1],null]) assert.ok(!validBid(v,10));
  for(const v of [[8,1,1],low,[3,3,3],[3,2,1]]) assert.ok(validBid(v,10));
  let budget=10;
  for(const expected of [13,15,16,16,16]) {budget=nextBudget(budget-total(low));assert.equal(budget,expected);}
  assert.ok(validBid([14,1,1],budget));assert.ok(!validBid([15,1,1],budget));
});
test('blinded comparison matches every reachable pair of amounts for both selectors',async()=>{
  for(const selector of [1,2]) for(let a=1;a<=14;a++) for(let b=1;b<=14;b+=3) {
    const black=[a,a,a],white=[b,b+1,Math.min(14,b+2)];
    const [x,y]=await Promise.all([seal(black,1,selector),seal(white,2,selector)]);
    assert.ok(validSet(x.offer) && validSet(y.offer));
    const [r,s]=await Promise.all([x.reply(y.offer),y.reply(x.offer)]);
    assert.deepEqual(colors(r,s), white.map(v=>a===v?3-selector:a>v?1:2));
  }
});
test('single-use replies, fresh blinds per cell and round; no raw amounts or balances in replay',async()=>{
  const [x,y]=await Promise.all([seal(low,1,1),seal(low,1,1)]);
  assert.equal(new Set([...x.offer.flat(),...y.offer.flat()]).size,30);
  assert.ok(!validSet([x.offer[0],[],[]]));
  await x.reply(y.offer);await assert.rejects(x.reply(y.offer));
  const [a,b]=pair();await play([a,b],[2,1,0],[4,3,1],[2,3,2]);
  assert.deepEqual(Array.from(a.board.slice(0,3)),[2,2,1]);
  for(const p of [a,b]) {
    assert.deepEqual(Object.keys(p.previous).sort(),['cells','dirty','offer','pickMs','r','reply','result']);
    assert.equal(typeof p.budget,'number');assert.deepEqual(p.packet(),{r:2});
  }
});
test('both pay winning and losing bids; ties switch with the selector across rounds',async()=>{
  const [a,b]=pair();await play([a,b],[0,1,2],[8,1,1],[1,1,1]);
  assert.deepEqual([a.budget,b.budget],[10,13]);assert.ok(b.picking && !a.picking);
  await play([a,b],[19,20,21],low,low);
  assert.deepEqual(Array.from(a.board.slice(0,3)),[1,2,2]);
  assert.deepEqual(Array.from(a.board.slice(19,22)),[1,1,1]);
  assert.deepEqual([a.budget,b.budget],[13,15]);assert.ok(a.picking && !b.picking);
});
test('90s per phase, timeout always submits minimum and preserves valid partial picks',async()=>{
  const [a,b]=pair();a.select(180,1);
  assert.equal(a.deadline,90000);assert.ok(!a.autoConfirm(89999));assert.ok(!a.select(179,90000));
  assert.ok(a.autoConfirm(90000));assert.equal(a.cells[0],180);assert.equal(a.deadline,180000);
  assert.ok(b.receive(a.packet(),1_090_014));assert.equal(b.deadline,1_180_014);
  for(const p of [a,b]) {
    p.bids=[4,3,3];assert.ok(!p.confirm(p.deadline));assert.ok(p.autoConfirm(p.deadline));
    assert.deepEqual(p.bids,low);assert.ok(p.dirty);assert.ok(!p.autoConfirm(p.deadline+2));
  }
  await finish([a,b]);assert.equal(a.budget,13);assert.equal(b.budget,13);
  assert.ok(a.last.every(i=>a.board[i]===2));assert.ok(b.autoConfirm(b.deadline));
  a.receive(b.packet(),a.deadline);a.autoConfirm(a.deadline);b.autoConfirm(b.deadline);
  await finish([a,b]);assert.equal(a.round,3);assert.equal(a.outcome,0);assert.ok(a.dirty && b.dirty);
});
test('lost selection recovered in bid message, own lock is immutable and stale replays are ignored',async()=>{
  const [a,b]=pair();[0,1,2].forEach(i=>a.select(i,1));a.confirm(2);
  const draft=[8,1,1];a.bids=draft;a.confirm(3);draft[0]=1;await sync([a,b]);
  assert.ok(b.receive(a.packet(),b.started+6));assert.ok(b.peerReady);assert.equal(b.deadline,1_090_006);
  assert.ok(!b.receive({...a.packet(),offer:[]},b.started+10));
  b.bids=[2,1,1];b.confirm(b.started+15);await sync([a,b]);
  a.receive(b.packet(),28);await sync([a,b]);b.receive(a.packet(),b.started+30);await sync([a,b]);
  assert.equal(b.round,2);assert.equal(a.round,1);assert.ok(a.receive(b.previous,41));await sync([a,b]);
  assert.equal(a.round,2);assert.equal(a.budget,10);assert.equal(a.board[0],1);
  assert.ok(!a.receive(b.previous,45));assert.deepEqual(a.board,b.board);
});
test('malformed or disagreeing results cannot move the board',async()=>{
  const [a,b]=pair();pick([a,b],[5,6,7]);a.confirm(5);b.confirm(b.started+1);
  await step([a,b]);await step([a,b]);await sync([a,b]);
  assert.ok(!a.receive({...b.packet(),result:[1,2,null]},100));
  assert.ok(a.receive({...b.packet(),result:[1,1,1]},101));await a.exchange.busy;
  assert.ok(a.failed);assert.equal(a.round,1);assert.deepEqual(a.board,empty());
});
test('clock follows local phase, then waits for comparison without leaking amounts',async()=>{
  const [a,b]=pair(), el={clock:{classList:{toggle(_,v){el.urgent=v;}}}};
  pointClock(el,a,0);assert.equal(el.clock.textContent,'내 선택 90초');
  pointClock(el,a,80000);assert.ok(el.urgent);pick([a,b],[0,1,2]);
  pointClock(el,b,b.started);assert.equal(el.clock.textContent,'내 배분 90초');
  a.confirm(5);b.confirm(b.started+10);await step([a,b]);pointClock(el,a,55);
  assert.equal(el.clock.textContent,'세 자리 결과 확인 중');await sync([a,b]);
});
test('all three stones land first: temporary five becomes six or seven, no win',async()=>{
  for(const n of [3,4]) {
    const players=pair();for(const p of players) p.board.fill(2,0,n);
    await play(players,[n,n+1,n+2],low,low);
    assert.equal(players[0].outcome,0);assert.equal(players[0].round,2);
  }
});
test('simultaneous exact fives counted independently; positive ties draw',async()=>{
  for(const extra of [0,1,2]) {
    const players=pair();for(const p of players) for(let k=1;k<=4;k++) {
      p.board[180-k*19]=1;p.board[181-k*19]=2;
      if(extra===1) p.board[180-k]=1;
      if(extra===2 && k<=3) p.board[182+k]=2;
    }
    await play(players,[180,181,182],[3,1,1],low);
    assert.equal(players[0].outcome,extra || 3);
  }
});
test('overline does not mask crossing exact five; keep regular 15-board overline win',()=>{
  const board=empty();board.fill(1,177,183);
  for(let i=-2;i<=2;i++)board[180+i*19]=1;
  assert.deepEqual(lines(board),[{color:1,start:142,end:218}]);
  assert.equal(lines(new Uint8Array(225).fill(1,0,6)).length,1);
  for(const d of [1,19,-18,20]) {
    const b=empty();for(let i=-2;i<=2;i++)b[180+d*i]=2;
    assert.equal(judge(b).outcome,2);b[180+d*3]=2;assert.equal(judge(b).outcome,0);
  }
  assert.equal(lines(empty().fill(1,17,22)).length,0);
});
test('no remaining legal triple draws even if isolated intersections remain',()=>{
  const board=empty().fill(1);board[0]=board[18]=board[342]=board[360]=0;
  // Full diagonals of length five must also be broken.
  for(const i of [4,14,346,356]) board[i]=2;
  assert.equal(choices(board).length,0);assert.equal(judge(board).outcome,3);
});
