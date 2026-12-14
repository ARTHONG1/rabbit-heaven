import {test} from 'node:test';
import assert from 'node:assert/strict';
import {missions,squareName} from '../src/chess-missions.js';
import {checkingPieces,legalMoves,playMove,status} from '../src/chess-rules.js';
import {chessBoard,chessMarkers} from '../src/chess-board.js';
import {rabbitBody,rabbitHead,rabbitEar,rabbitLeg} from '../src/rabbit.js';
import {chessBunny,chessSeat} from '../src/chess-bunny.js';

test('five lessons have reachable objectives, including every legal check evasion',()=>{
  const answers=missions.map(m=>{
    const p=m.start();
    assert.equal(status(p).result,null);
    return legalMoves(p).filter(v=>m.accepts(v,playMove(p,v))).map(v=>squareName(v.from)+squareName(v.to)).sort();
  });
  assert.deepEqual(answers,[['e2e4'],['g1f3'],['a2d5'],['c1e3','e1d1','e1d2','e1f1','e1f2'],['g5g7']]);
  const p=missions[3].start();
  assert.deepEqual(checkingPieces(p),[60]);
  p.board[25]='b';
  assert.deepEqual(checkingPieces(p).sort(),[25,60]);
});

test('shared player mesh, board orientations and markers are finite indexed triangles',()=>{
  for(const mesh of [chessBunny(),chessBoard(false),chessBoard(true),...Object.values(chessMarkers())]){
    assert.ok(mesh.count>0 && mesh.v.every(Number.isFinite));
    assert.ok(mesh.i.length>0 && mesh.i.length%3===0 && mesh.i.every(i=>i>=0 && i<mesh.count));
  }
});


test('chess uses all detailed garden parts, including the original scarf and eyes',()=>{
  const m=chessBunny();
  assert.equal(m.count,rabbitBody(true).count+rabbitHead(true).count+
    2*(rabbitEar(true).count+rabbitLeg(false,true).count+rabbitLeg(true,true).count));
  const materials=new Set();
  for(let i=9;i<m.v.length;i+=10) materials.add(m.v[i]);
  assert.deepEqual(materials,new Set([6,10,14,15,16,17,18,19]));
});

test('both players face down their pawn files without covering squares or clipping at either angle',()=>{
  const {v}=chessBunny();
  for(const angle of [60,74]) for(const near of [true,false]) for(const look of [0,64,191]) {
    const sin=Math.sin(angle*Math.PI/180),cos=Math.cos(angle*Math.PI/180);
    const [x,y,z,yaw,k,id]=chessSeat(near,look,sin,cos);
    const forward=near?-1:1;
    assert.equal(x,0); assert.equal(id,look); assert.ok(z*forward < -4.47);
    assert.equal(Math.cos(yaw),forward);
    let min=Infinity,max=-Infinity;
    for(let i=0;i<v.length;i+=10) {
      const projected=-forward*((z+forward*v[i+2]*k)*sin-(y+v[i+1]*k)*cos);
      min=Math.min(min,projected); max=Math.max(max,projected);
    }
    assert.ok(min-.09*sin>4.30*sin);
    assert.ok(max<4.5*sin+2.60);
  }
});
