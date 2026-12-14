import test from 'node:test';
import assert from 'node:assert/strict';
import { ChessGame } from '../src/chess-game.js';

const pair = () => [new ChessGame('w',0),new ChessGame('b',0)];
const send = (a,b,t) => assert.ok(b.receive(JSON.parse(JSON.stringify(a.packet(t))),t));
function step([w,b],from,to,t,promotion) {
  const [a,r] = w.mine ? [w,b] : [b,w];
  assert.ok(a.move({from,to,promotion},t));
  send(a,r,t); send(r,a,t);
  assert.deepEqual(w.position,b.position);
  assert.equal(w.key,b.key);
}
function settled([w,b],result,winner) {
  for (const game of [w,b]) {
    assert.equal(game.confirmed,true);
    assert.deepEqual(game.outcome,{result,winner});
    assert.equal(game.resign(999999),false);
    assert.equal(game.expire(999999),false);
    assert.equal(game.receive(w.packet(999999),999999),false);
  }
}

test('each turn starts at 90 seconds; last millisecond, retransmission and delayed clock sync',()=>{
  const [w,b] = pair();
  assert.equal(w.view(60_000).remaining,30_000);
  assert.equal(w.view(80_000).remaining,10_000);
  assert.equal(b.move({from:12,to:28},500),false);
  assert.equal(w.move({from:12,to:28},90_000),false);
  assert.ok(w.move({from:12,to:28},89_999));
  const lost = w.packet(89_999);
  assert.equal(b.expire(90_000),false);
  send(w,b,95_000);
  assert.equal(b.receive(lost,95_010),false);
  send(b,w,95_100);
  assert.deepEqual(w.view(97_000),b.view(97_000));
  assert.equal(w.view(97_000).remaining,88_000);
  step([w,b],52,36,100_000);
  assert.equal(w.view(100_000).remaining,90_000);
});

test('malformed input, forged state, replay, sequence gaps and impossible time cannot move a piece',()=>{
  const [w,b] = pair(), initial = b.position;
  const move = {from:12,to:28};
  assert.ok(w.move(move,5000));
  const good = w.packet(5000);
  for (const fields of [{ply:0},{ply:2},{key:undefined},{key:0},{age:1e10},{age:-1},{id:'1'},
    {spent:-1},{spent:1.5},{spent:90_000},{spent:5001},{spent:'5000'},{action:'time'},
    {move:null},{move:{from:-1,to:0}},{move:{from:'12',to:28}},{move:{from:12,to:29}},
    {move:{from:8,to:24}},{move:{...move,promotion:'Q'}},{move:{...move,promotion:'K'}}]) {
    assert.equal(b.receive({...good,...fields},5000),false);
    assert.equal(b.position,initial);
  }
  assert.equal(b.receive(good,500),false);
  assert.equal(b.receive(good,7000),false);
  assert.ok(b.receive({...good,winner:'b',ack:'mate:b'},5100));
  assert.equal(b.outcome,null);
  assert.equal(b.receive(good,5200),false);
  assert.equal(b.receive({...good,id:2,spent:1},5200),false);
  assert.equal(b.position.ply,1);
});

test('promotion choice is reproduced and cannot be changed on the wire',()=>{
  const games = pair();
  for (const [i,[from,to]] of [[8,24],[55,39],[24,32],[39,31],[32,40],[31,23],[40,49],[23,14]].entries()) {
    step(games,from,to,i*1000);
  }
  const [w,b] = games;
  assert.equal(w.move({from:49,to:56},9000),false);
  assert.ok(w.move({from:49,to:56,promotion:'N'},9000));
  const data=w.packet(9000);
  assert.equal(b.receive({...data,move:{...data.move,promotion:'Q'}},9000),false);
  send(w,b,9000);
  assert.equal(b.position.board[56],'N');
});

test('both first turns time out without a reward; no unilateral flag or fake early flag',()=>{
  for (const first of [true,false]) {
    const games = pair();
    if (!first) step(games,12,28,0);
    const [a,r] = first ? games : games.reverse();
    assert.equal(r.receive({...a.packet(50),action:'time'},50),false);
    assert.equal(a.expire(89_999),false);
    assert.ok(a.expire(90_000));
    assert.equal(a.confirmed,false);
    assert.equal(r.expire(91_000),false);
    send(a,r,91_000); send(r,a,91_050);
    settled(games,'idle',null);
  }
});

test('a checked player flags without passing; an opponent with only a king cannot win on time',()=>{
  const games=pair();
  for (const [i,[a,b]] of [[12,28],[53,45],[3,39]].entries()) step(games,a,b,i*1000);
  const [w,b]=games;
  assert.ok(b.expire(92_000));
  send(b,w,92_000); send(w,b,92_100);
  settled(games,'time','w');
  assert.equal(w.position.turn,'b');
  const [x,y]=pair();
  for (const game of [x,y]) {
    const board=Array(64).fill(null);
    board[0]='K'; board[63]='k'; board[2]='R';
    game.position={...game.position,board,ply:22,castling:''};
  }
  x.expire(90_000); send(x,y,90_000); send(y,x,90_000);
  settled([x,y],'time',null);
});

test('both players can spend over eight minutes and still get a full 90 seconds per move',()=>{
  const games=pair(),[w,b]=games;
  let t=0;
  for (let i=0; i<6; i++) {
    step(games,8+i,16+i,t+=89_000);
    step(games,48+i,40+i,t+=89_000);
    for (const game of games) {
      assert.equal(game.outcome,null);
      assert.equal(game.view(t).remaining,90_000);
    }
  }
  assert.equal(w.view(t+89_999).remaining,1);
  assert.equal(w.expire(t+89_999),false);
  assert.ok(w.expire(t+90_000));
  send(w,b,t+90_000); send(b,w,t+90_000);
  settled(games,'time','b');
});

test('a lost mating move or receipt can be recovered, without a second settlement',()=>{
  const games=pair(), [w,b]=games;
  step(games,13,21,100); step(games,52,36,200); step(games,14,30,300);
  assert.ok(b.move({from:59,to:31},400));
  assert.equal(b.confirmed,false);
  send(b,w,2700);
  assert.equal(w.confirmed,true);
  assert.equal(w.receive(b.packet(3000),3000),false);
  send(w,b,3100);
  settled(games,'mate','b');
});

test('threefold repetition is a draw on both clients',()=>{
  const games=pair();
  for (let i=0;i<8;i++) step(games,...[[6,21],[62,45],[21,6],[45,62]][i%4],i*123);
  settled(games,'repetition',null);
});

test('immediate resignation, simultaneous resignation and resignation crossing a move',()=>{
  for (const both of [true,false]) {
    const [w,b]=pair();
    w.resign(500);
    if (both) b.resign(500);
    send(w,b,500); send(b,w,501);
    settled([w,b],'resign',both?null:'b');
  }
  const [w,b]=pair();
  assert.ok(w.move({from:12,to:28},100));
  assert.ok(b.resign(100));
  assert.equal(w.receive(b.packet(100),105),false);
  send(w,b,110); send(b,w,120); send(w,b,130);
  settled([w,b],'resign','w');
});

test('a sub-second retry plus variable network delay does not invalidate the following move',()=>{
  const [w,b]=pair();
  assert.ok(w.move({from:12,to:28},1000));
  assert.ok(b.receive(w.packet(1700),1870));
  assert.ok(w.receive(b.packet(1870),1970));
  assert.ok(b.move({from:52,to:36},2870));
  assert.ok(w.receive(b.packet(2870),3070));
  assert.equal(w.key,b.key);
});
