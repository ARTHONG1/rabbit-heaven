import test from 'node:test';
import assert from 'node:assert/strict';
import * as W from '../src/block-world.js';
import { buildBlock } from '../src/build-block.js';

function walk(ax,az,bx,bz) {
  const n=Math.ceil(Math.hypot(bx-ax,bz-az)*12);
  for(let j=0;j<=n;j++) {
    const x=ax+(bx-ax)*j/n, z=az+(bz-az)*j/n;
    assert.equal(W.blocked(x,z),false,`walk (${x}, ${z})`);
    assert.equal(W.groundY(x,z),0);
  }
}
test('walk between exit, dormitory, tunnel and both sides of the game table',()=>{
  const d=W.DUEL;
  walk(0,W.PORTAL.z,0,d+3);
  for(const s of [-1,1]) {
    walk(0,d+3,s*5,d+3); walk(s*5,d+3,s*5,d-3); walk(s*5,d-3,0,d-3);
    walk(s*1.9,-8,s*1.9,d+3);
  }
  assert.equal(W.blocked(W.SPAWN.x,W.SPAWN.z),false);
  assert.equal(W.blocked(0,d+1.65),true);
});
test('rotated cots and furnishings are solid and the camera can clear their tops',()=>{
  for(const [name,x,z,a,w,d,h] of W.PLAN) {
    assert.ok(W.blocked(x,z));
    assert.ok(W.cameraBlocked(x,h-.1,z));
    assert.ok(!W.cameraBlocked(x,h+.5,z));
    if(name==='cot' || name==='rations') {
      const r=d/2+.6;
      walk(0,0,x+r*Math.sin(a),z+r*Math.cos(a));
      assert.ok(W.blocked(x+.47*w*Math.cos(a),z-.47*w*Math.sin(a)));
    }
  }
});
test('wall, jambs and ceiling stop the camera without closing the doorways',()=>{
  for(const [x,z] of [[0,11],[10,0],[3,-10],[-2.7,-22],[7,W.DUEL],[0,W.DUEL-7]]) {
    assert.ok(W.blocked(x,z)); assert.ok(W.cameraBlocked(x,2,z));
  }
  for(const z of [0,-10,-22,W.END,W.DUEL]) {
    assert.ok(!W.cameraBlocked(0,3,z)); assert.ok(W.cameraBlocked(0,7,z));
  }
});
test('both quality levels use finite procedural meshes, valid indices and shared instances',()=>{
  for(const q of [.6,1]) {
    const parts=buildBlock(q), mats=new Set();
    for(const {mesh,inst} of parts) {
      assert.ok(inst.length && inst.length%8===0 && inst.every(Number.isFinite));
      assert.ok(mesh.v.every(Number.isFinite));
      assert.ok(mesh.i.length && mesh.i.length%3===0 && mesh.i.every(i=>Number.isInteger(i)&&i>=0&&i<mesh.count));
      for(let j=9;j<mesh.v.length;j+=10) mats.add(mesh.v[j]);
    }
    assert.ok(mats.has(25) && mats.has(27));
    assert.equal(parts.find(p=>p.name==='block-cot').inst.length/8,W.PLAN.filter(p=>p[0]==='cot').length);
  }
});
