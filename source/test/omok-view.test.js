import test from 'node:test';
import assert from 'node:assert/strict';
import {camera,coord,overlay} from '../src/omok-view.js';

test('both camera angles round-trip every intersection, including their stone tops',()=>{
  for(const steep of [false,true])for(const [w,h] of [[320,325],[375,497],[379,375],[771,780],[1400,1103]]) {
    const {at,pick,step,sin}=camera(w,h,steep);
    for(let i=0;i<225;i++){
      assert.equal(pick(...at(i)),i);assert.equal(pick(...at(i,.193)),i);
      const [x,y]=at(i);assert.equal(pick(x+step*.49,y-step*sin*.49),i);
    }
    const [x,y]=at(0),[r,b]=at(224);
    assert.ok(x<r&&y<b);
    for(const [a,c] of [[x-.51*step,y],[r+.51*step,b],[x,y-.51*sin*step],[r,b+.51*sin*step]])assert.equal(pick(a,c),-1);
  }
  assert.equal(coord(0),'1행 1열');assert.equal(coord(224),'15행 15열');
});
test('fallback paints a full 225 stone board, including three last-move rings',()=>{
  let stones=0,arcs=0;
  const g={save(){},restore(){},clearRect(){},fillRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},fill(){},arc(){arcs++;},
    createLinearGradient:()=>({addColorStop(){}}),createRadialGradient(){stones++;return this.createLinearGradient();}};
  overlay(g,camera(375,492),{board:Array.from({length:225},(_,i)=>1+i%2),last:[1,2,3],markers:[],lines:[],cursor:-1,lens:-1,ghost:-1},true);
  assert.equal(stones,225);assert.equal(arcs,225+5+3);
});
