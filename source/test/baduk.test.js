import test from 'node:test';
import assert from 'node:assert/strict';
import {newBoard,attempt,score,scoreText} from '../src/baduk-rules.js';
import {BadukGame} from '../src/baduk-game.js';
import {pickPoint} from '../src/baduk-board.js';
const place=at=>({type:'place',at}), mark=at=>({type:'mark',at});
const pass={type:'pass'},accept={type:'accept'},resume={type:'resume'};
function play(p,...moves) {
  for(const m of moves) {
    const next=attempt(p,typeof m==='number'?place(m):m);
    assert.ok(next.position,next.error); p=next.position;
  }
  return p;
}
function setup(black,white) {
  const p=newBoard();
  for(const i of black) p.board[i]=1;
  for(const i of white) p.board[i]=2;
  p.history.key=p.board.join('');
  return p;
}
test('all three boards pick every intersection at arbitrary screen offsets',()=>{
  const canvas={getBoundingClientRect:()=>({width:311,height:311,left:29,top:48})};
  for(const size of [9,13,19]) {
    const p=newBoard(size), start=.048+.44/size;
    const xy=k=>311*(start+(1-2*start)*k/(size-1));
    for(let i=0;i<size*size;i++) assert.equal(pickPoint(canvas,size,29+xy(i%size),48+xy(Math.floor(i/size))),i);
    assert.equal(pickPoint(canvas,size,29,48),-1);
    assert.equal(play(p,size*size-1).board.at(-1),1);
  }
  assert.throws(()=>newBoard(15));
});
test('capture is simultaneous, wraps neither row nor corner, and never mutates history',()=>{
  const p=setup([2,18,10],[1,9]), q=play(p,0);
  assert.deepEqual(q.captures,[0,2,0]); assert.equal(q.board[1]+q.board[9],0);
  assert.equal(p.board[0],0);assert.equal(p.board[1],2);assert.equal(p.captures[1],0);
  assert.equal(play(setup([7],[8,9]),17).captures[1],1);
  assert.equal(play(setup([2,9],[0,1]),10).captures[1],2);
});
test('suicide, occupied points and malformed instructions are rejected without advancing',()=>{
  const p=setup([],[1,9]);
  assert.match(attempt(p,place(0)).error,/자충/);
  for(const m of [undefined,null,{},place(1),place(81),place(-1),place(1.2),place('2'),mark(9),resume,accept]) assert.ok(attempt(p,m).error);
  assert.equal(p.ply,0);
});
test('ko capture is legal before checking liberties; superko survives pass and review',()=>{
  const p=setup([1,9,19],[10,2,12,20]); p.played=3;
  const q=play(p,11);assert.equal(q.captures[1],1);assert.match(attempt(q,place(10)).error,/패 규칙/);
  assert.match(attempt(play(q,pass,pass,mark(1),resume),place(10)).error,/패 규칙/);
  assert.equal(play(q,80,78,10).board[11],0);
});
test('area counts living stones and exclusive territory once, not mixed space or prisoners',()=>{
  const p=setup([1,9],[71,79]);p.captures[1]=23;
  const s=score(p); assert.equal(s.black,3);assert.equal(s.white,9.5);assert.equal(s.owners[0],1);
  assert.equal(s.owners[80],2);assert.equal(s.owners[40],0);assert.equal(s.winner,2);
  assert.match(scoreText(p),/백 6.5점 승/);
});
test('scoring requires agreement on the same groups; resume restores all stones',()=>{
  const p=play(newBoard(),1,79,2,80,pass,pass);
  assert.ok(attempt(p,place(3)).error);assert.ok(attempt(p,mark(3)).error);
  const q=play(p,accept,mark(79));assert.equal(q.approved,false);assert.deepEqual(q.dead,new Set([79,80]));
  assert.equal(score(q).black,81);assert.equal(score(q).white,6.5);
  const r=play(q,resume);assert.equal(r.dead.size,0);assert.equal(r.passes,0);assert.deepEqual(r.board,p.board);
  assert.equal(play(r,3).board[3],r.turn);
  const end=play(q,mark(80),accept,accept);assert.equal(end.winner,2);assert.equal(end.result,'score');assert.ok(attempt(end,resume).error);
});
test('passes with either player missing give no winner',()=>{
  for(const p of [newBoard(),play(newBoard(),40)]) {
    const q=play(p,pass,pass); assert.equal(q.result,'empty');assert.equal(q.winner,null);
  }
});
test('both peers replay captures, dead groups and approvals even after lost packets',()=>{
  const a=new BadukGame(1,0), b=new BadukGame(2,0);let t=0;
  for(const m of [place(1),place(0),place(9),place(80),pass,pass,mark(80),mark(80),accept,accept]) {
    const [p,q]=a.mine?[a,b]:[b,a]; t+=700;
    assert.ok(!q.move(m,t)); assert.ok(p.move(m,t));p.packet(t);
    const msg=JSON.parse(JSON.stringify(p.packet(t+200)));
    assert.ok(!q.receive({...msg,key:msg.key+1},t+210));assert.ok(q.receive(msg,t+210));assert.ok(!q.receive(msg,t+211));
    assert.equal(a.key,b.key);assert.deepEqual(a.position,b.position);
    if (q.outcome) {assert.ok(q.confirmed);assert.ok(!p.confirmed);}
    assert.ok(p.receive(q.packet(t+220),t+230));
  }
  assert.deepEqual(a.outcome,{result:'score',winner:2});assert.equal(b.verdict,a.verdict);assert.ok(a.confirmed&&b.confirmed);
});
test('cannot forge a winner or replace an acknowledged move; resign needs receipt',()=>{
  const a=new BadukGame(1,0),b=new BadukGame(2,0);
  assert.ok(a.move(place(3),20));const m=a.packet(25);
  assert.ok(!b.receive({...m,move:pass},30));assert.ok(b.receive({...m,ack:'score:1'},30));assert.equal(b.outcome,null);
  assert.ok(!b.receive({...a.packet(35),move:place(4)},40));
  assert.ok(b.resign(44));assert.ok(a.receive(b.packet(45),50));assert.ok(b.receive(a.packet(55),58));
  assert.ok(a.confirmed&&b.confirmed);assert.equal(a.verdict,'resign:1');
});
test('90s clock voids idle games and settles established games only with matching peer',()=>{
  const idle=new BadukGame(1,0);assert.ok(!idle.expire(89999));assert.ok(idle.expire(90000));assert.equal(idle.outcome.result,'idle');
  const a=new BadukGame(1,0),b=new BadukGame(2,0);
  a.move(place(0),100);b.receive(a.packet(100),100);b.move(place(1),200);a.receive(b.packet(200),200);
  assert.ok(!a.move(pass,90200));assert.ok(a.expire(90200));assert.equal(a.verdict,'time:2');
  assert.ok(b.receive(a.packet(90201),90210));assert.ok(a.receive(b.packet(90215),90220));assert.ok(a.confirmed&&b.confirmed);
});
