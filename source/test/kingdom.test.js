import {test} from 'node:test';
import assert from 'node:assert/strict';
import {start,move,area,territoryWinner} from '../src/prism-rules.js';
import {parts,coords} from '../src/prism-pieces.js';
import {view} from '../src/moon-view.js';
import {KingdomGame,kingdomText} from "../src/kingdom-game.js";

function play(...moves){
  return moves.reduce((p,at)=>{
    const q=move(p,at);assert.equal(q.error,undefined,'move '+at+' '+q.error);return q.position;
  },start());
}
function setup(blue,orange=[]){
  const p=start();for(const i of blue)p.board[i]=1;for(const i of orange)p.board[i]=2;return p;
}
test('81 squares, only neutral E5, forty per player and blue first',()=>{
  const p=start();assert.equal(p.board.length,81);assert.equal(p.board[40],3);
  assert.equal(p.board.filter(Boolean).length,1);assert.equal(p.turn,1);
  assert.deepEqual(p.stock,[0,40,40]);assert.deepEqual(area(p).total,[0,0,0]);
  for(const at of [40,-1,81,1.2,'0',NaN])assert.ok(move(p,at).error);
  const q=play(8);assert.equal(q.turn,2);assert.ok(move(q,8).error);
  assert.deepEqual(q.stock,[0,39,40]);assert.equal(q.board[9],0);
  assert.ok(move({...p,stock:[0,0,40]},0).error);assert.ok(move({...p,stock:[0,0,40]},null).position);
});
test('first corner capture ends play; previous board is intact',()=>{
  const p=play(1,0),q=move(p,9).position;
  assert.equal(p.board[0],2);assert.equal(q.board[0],0);assert.deepEqual(q.captured,[0]);
  assert.equal(q.winner,1);assert.equal(q.result,'capture');assert.ok(move(q,50).error);assert.ok(move(q,null).error);
  assert.equal(play(8,7,80,17).winner,2);
});
test('connected castles share liberties, diagonal ones do not',()=>{
  const p=play(9,0,10,1);assert.equal(p.result,null);assert.deepEqual(move(p,2).position.captured.sort(),[0,1]);
  assert.deepEqual(play(1,0,80,10,9).captured,[0]);
});
test('simultaneous siege awards the mover; self-only safeguard does not apply',()=>{
  const p=play(1,9,18,10,11,2,19,null,0);assert.equal(p.winner,1);
  assert.equal(p.board[1],1);assert.deepEqual(p.captured.sort((a,b)=>a-b),[9,10]);
  assert.match(move(setup([1],[2,9,10]),0).error,/내 성/);
});
test('completed territory takes priority even over an otherwise winning siege',()=>{
  const p=setup([2,10,18],[1,9]);assert.equal(area(p).owners[0],2);
  assert.match(move(p,0).error,/상대 영토/);
  assert.ok(move(play(1,80,9),0).error);assert.ok(move(play(1,80,9,null),0).position);
});
test('single, multi-cell, contested and four-edge regions',()=>{
  assert.deepEqual(area(play(1)).total,[0,0,0]);
  assert.deepEqual(area(setup([1,3,11])).total,[0,1,0]);
  assert.deepEqual(area(setup([2,9,10])).total,[0,2,0]);
  assert.deepEqual(area(setup([2,9,10],[0])).total,[0,0,0]);
  assert.equal(area(setup([3,12,21,30,39,48,57,66,75],[80])).total[1],27);
  assert.equal(area(setup([8])).owners[9],0);
});
test('neutral blocks siege and territory, scores only if enclosed',()=>{
  const p=setup([22,30,32]);assert.equal(area(p).owners[31],1);assert.equal(area(p).owners[40],0);
  assert.equal(move(setup([22,30],[31]),32).position.winner,1);
  assert.deepEqual(area(setup([31,39,41,49])).total,[0,1,0]);
  assert.deepEqual(area(setup([22,30,32,39,41,49])).total,[0,2,0]);
  assert.equal(area(setup([31,39,41],[49])).owners[40],0);
});
test('pass streak resets, score excludes castles, blue needs three more',()=>{
  assert.equal(play(null).result,null);assert.equal(play(null,0,null).result,null);
  assert.equal(play(null,null).winner,2);assert.equal(play(2,80,9,null,10,null,null).winner,2);
  const p=play(2,80,10,null,18,null,null);assert.equal(p.result,'area');
  assert.deepEqual(area(p).total,[0,3,0]);assert.equal(p.winner,1);
  for(let o=16;o<=21;o++)assert.equal(territoryWinner(20,o),o<=17?1:2);
});
test('each 9x9 cell projects to the centre of its button at both angles',()=>{
  for(const [w,h] of [[1366,660],[320,410],[390,688],[844,302]])for(const top of [true,false]){
    const {project,unit,sin}=view(w,h,w>h,top,[97,69]);
    for(let i=0;i<81;i++){
      const [x,z]=coords(i);const [u,v]=project(x,0,z);
      assert.ok(Math.abs((u-w/2)/unit*9/8+4-i%9)<1e-6);
      assert.ok(Math.abs((v-h/2)/unit/sin*9/8+4-Math.floor(i/9))<1e-6);
    }
  }
});
test('glass, inlay and ceramic geometry has valid triangles and normals',()=>{
  for(const m of Object.values(parts())){
    assert.ok(m.v.every(Number.isFinite)&&m.i.length%3===0&&m.i.every(i=>i>=0&&i<m.count));
    for(let i=3;i<m.v.length;i+=10)assert.ok(Math.hypot(m.v[i],m.v[i+1],m.v[i+2])>.5);
  }
});

const place=at=>({type:'place',at}),pass={type:'pass'};
function peers(...moves){
  const blue=new KingdomGame(1,0),orange=new KingdomGame(2,0);
  let t=0;
  for(const at of moves){
    const [a,b]=blue.mine?[blue,orange]:[orange,blue];
    t+=1000;
    assert.ok(a.move(at===null?pass:place(at),t));
    const packet=JSON.parse(JSON.stringify(a.packet(t)));
    assert.ok(b.receive(packet,t));
    assert.equal(b.receive(packet,t),false);
    assert.deepEqual(a.position,b.position);
    assert.equal(a.key,b.key);
    assert.deepEqual(a.outcome,b.outcome);
    assert.equal(a.confirmed,false);
    assert.ok(a.receive(b.packet(t),t));
    assert.equal(a.confirmed,!!a.outcome);
    assert.equal(b.confirmed,!!a.outcome);
  }
  return [blue,orange];
}
test('peers confirm captures for either side, including a pass followed by a placement at zero',()=>{
  const [a]=peers(1,0,9);assert.deepEqual(a.outcome,{result:'capture',winner:1});
  assert.match(kingdomText(a.position),/파랑.*1개/);
  assert.equal(a.move(pass,4000),false);
  const [b]=peers(8,7,80,17);assert.equal(b.verdict,'capture:2');
  assert.equal(peers(1,9,18,10,11,2,19,null,0)[0].verdict,'capture:1');
});
test('both peers require actual placements by both colors before scoring passes',()=>{
  for(const moves of [[null,null],[0,null,null],[null,0,null,null],[0,null,1,null,null]]){
    const [a]=peers(...moves);assert.deepEqual(a.outcome,{result:'empty',winner:null});
    assert.match(kingdomText(a.position),/승패 없이/);
  }
  const [b]=peers(2,80,10,null,18,null,null);
  assert.equal(b.verdict,'area:1');assert.match(kingdomText(b.position),/파랑 3칸.*주황 0칸/);
  assert.equal(peers(0,80,null,null)[0].verdict,'area:2');
});
test('illegal moves, wrong turn, tampered packets and stale replay do not advance the board',()=>{
  const [a,b]=peers();const original=b.position;
  for(const m of [null,0,{},place('0'),place(40),place(null),place(81),{type:'pass',at:0},{type:'undo'}])assert.equal(a.move(m,500),false);
  assert.equal(b.move(pass,500),false);assert.ok(a.move(place(0),500));
  const data=a.packet(510);
  for(const change of [{move:pass},{move:place(40)},{spent:1},{key:0},{ply:2}]){
    assert.equal(b.receive({...data,...change},510),false);assert.equal(b.position,original);
  }
  assert.ok(b.receive(a.packet(520),520));assert.equal(b.receive(data,530),false);
  assert.equal(b.move(place(0),540),false);assert.ok(b.move(pass,550));
  assert.ok(a.receive(b.packet(555),555));assert.equal(a.position.passes,1);
});
test('timeouts after pass-only play are idle, ranked play times out, resignations synchronize',()=>{
  for(const moves of [[],[null],[1,null],[1,0]]){
    const [a,b]=peers(...moves),[current,other]=a.mine?[a,b]:[b,a],t=moves.length*1000+90000;
    assert.equal(current.expire(t-1),false);assert.equal(current.move(pass,t),false);
    assert.ok(current.expire(t));assert.ok(other.receive(current.packet(t),t));
    assert.ok(current.receive(other.packet(t),t));assert.equal(current.confirmed,true);
    assert.equal(current.verdict,moves.includes(0)?'time:2':'idle:null');assert.equal(other.verdict,current.verdict);
  }
  const [a,b]=peers(0,80);assert.ok(b.resign(2300));assert.ok(a.receive(b.packet(2300),2300));
  assert.ok(b.receive(a.packet(2300),2300));assert.equal(a.verdict,'resign:1');assert.ok(b.confirmed);
});
