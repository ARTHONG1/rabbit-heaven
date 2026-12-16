import test from 'node:test';
import assert from 'node:assert/strict';
import {camera,coord,overlay} from '../src/omok-view.js';

test('both camera angles round-trip every intersection, including their stone tops',()=>{
  for(const n of [15,19])for(const steep of [false,true])for(const [w,h] of [[320,325],[375,497],[379,375],[771,780],[1400,1103]]) {
    const {at,pick,step,sin}=camera(w,h,steep,n);
    for(let i=0;i<n*n;i++){
      assert.equal(pick(...at(i)),i);assert.equal(pick(...at(i,.193)),i);
      const [x,y]=at(i);assert.equal(pick(x+step*.49,y-step*sin*.49),i);
    }
    const [x,y]=at(0),[r,b]=at(n*n-1);
    assert.ok(x<r&&y<b);
    for(const [a,c] of [[x-.51*step,y],[r+.51*step,b],[x,y-.51*sin*step],[r,b+.51*sin*step]])assert.equal(pick(a,c),-1);
  }
  assert.equal(coord(0),'1행 1열');assert.equal(coord(224),'15행 15열');
  assert.equal(coord(180,19),'10행 10열');assert.equal(coord(360,19),'19행 19열');
});
test('fallback paints a full 225 stone board, including three last-move rings',()=>{
  let stones=0,arcs=0;
  const g={save(){},restore(){},clearRect(){},fillRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},fill(){},arc(){arcs++;},
    createLinearGradient:()=>({addColorStop(){}}),createRadialGradient(){stones++;return this.createLinearGradient();}};
  overlay(g,camera(375,492),{board:Array.from({length:225},(_,i)=>1+i%2),last:[1,2,3],markers:[],lines:[],cursor:-1,lens:-1,ghost:-1},true);
  assert.equal(stones,225);assert.equal(arcs,225+5+3);
});

test('point fallback draws 19 lines each way, two opposing seats, and magnifies the last corner',()=>{
  const cam=camera(375,458,false,19),moves=[],ends=[],seats=[],labels=[],stars=[],sides=[];
  const g={save(){},restore(){},clearRect(){},fillRect(){},beginPath(){},closePath(){},stroke(){},fill(){},clip(){},ellipse(){},setLineDash(){},
    moveTo:(...p)=>moves.push(p),lineTo:(...p)=>ends.push(p),scale:(x,y)=>sides.push(y),translate:(...p)=>seats.push(p),
    fillText:t=>labels.push(t),arc:(x,y)=>stars.push([x,y]),createLinearGradient:()=>({addColorStop(){}})};
  const state={board:new Uint8Array(361),me:1,last:[],markers:[358,360,359],confirmed:3,lines:[],cursor:-1,lens:360,ghost:-1};
  overlay(g,cam,state,true);
  for(let i=0;i<19;i++) {
    assert.deepEqual(moves[2*i],cam.at(i));assert.deepEqual(ends[2*i],cam.at(342+i));
    assert.deepEqual(moves[2*i+1],cam.at(i*19));assert.deepEqual(ends[2*i+1],cam.at(i*19+18));
  }
  assert.deepEqual(stars.slice(0,9),[60,66,72,174,180,186,288,294,300].map(i=>cam.at(i)));
  assert.ok(seats[0][1]>cam.at(360)[1]&&seats[1][1]<cam.at(0)[1]);
  assert.equal(sides[0],-sides[1]);assert.deepEqual(labels,['A','B','C','C','B']);
  assert.deepEqual(seats.slice(2,5),state.markers.map(i=>cam.at(i)));
});
