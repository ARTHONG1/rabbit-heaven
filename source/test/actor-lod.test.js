import test from 'node:test';
import assert from 'node:assert/strict';
import { actorList } from '../src/actor-lod.js';
const camera={x:0,y:1,z:0,tx:0,ty:1,tz:-1,fov:Math.PI/2};
test('frustum keeps ears, growth and shadow margins, never changes player records',()=>{
  const list=actorList(8);
  const check=(x,z,size=1,cast=false)=>{
    list.begin(camera,.5,cast);
    list.include(Object.freeze({x,z}),0,size);
    return list.sorted().length;
  };
  assert.equal(check(0,5),0);
  assert.equal(check(6,-10),1);
  assert.equal(check(8,-10),0);
  assert.equal(check(8,-10,1,true),1);
  assert.equal(check(8,-10,3),1);
  assert.equal(check(0,-10),1);
});
test('priority uses projected size, resets on turn',()=>{
  const list=actorList(4);
  list.begin(camera,1.78,false);
  list.include({x:0,z:-5},0,1); list.include({x:0,z:-8},0,3);
  assert.deepEqual(list.sorted().map(a=>a.r.z),[-8,-5]);
  list.begin({...camera,tz:1},1.78,false);
  list.include({x:0,z:-5},0,1);list.include({x:0,z:9},0,1);
  assert.deepEqual(list.sorted().map(a=>a.r.z),[9]);
});
