import test from 'node:test';
import assert from 'node:assert/strict';
import {seatActor,seatModels} from '../src/duel-actor.js';

function fleece(mesh){
  for(let i=9;i<mesh.v.length;i+=10) if(mesh.v[i]===46)return true;
  return false;
}

test('대결 좌석: 기본 토끼, 양 혼합과 양끼리, 복귀 후 종별 한 번씩 업로드',()=>{
  for(const pair of [undefined,[true,false],[false,true],[true,true],[false,false]]) {
    const kinds=pair??[false,false];
    let uploads=0;
    const drawn=seatModels({upload(mesh){uploads++;return fleece(mesh);}},pair);
    assert.deepEqual(drawn,kinds);
    assert.equal(uploads,new Set(kinds).size);
  }
});
for(const point of [false,true])test(`${point?'포인트 오목':'일반 대결'}: 양의 좌우 발굽 접지와 움직이는 앞발`,()=>{
  const {body,paw}=seatActor(true,true,point);
  assert(fleece(body));assert(!fleece(paw));
  for(const mesh of [body,paw]){
    assert(mesh.v.every(Number.isFinite));
    assert(mesh.i.every(i=>i>=0&&i<mesh.count));
    let floor=Infinity;
    for(let i=1;i<mesh.v.length;i+=10)floor=Math.min(floor,mesh.v[i]);
    assert(Math.abs(floor)<.003);
  }
  assert(paw.count>0&&paw.count<body.count);
  assert.equal(seatActor(true).body.count,body.count+paw.count);
});
