import test from 'node:test';
import assert from 'node:assert/strict';
import * as lodge from '../src/lodge-world.js';
import * as garden from '../src/heaven-world.js';
import { buildLodge } from '../src/build-lodge.js';
import { buildWorld } from '../src/build-world.js';
import { multiplier, rabbitScale, hopRate } from '../src/growth.js';
import { vistas, overlookCamera } from '../src/overlook.js';

test('the garden spawn has an unobstructed walk to the lodge portal', () => {
  garden.bakeHeights(); buildWorld(.6);
  const a=garden.SPAWN, b=garden.LODGE_GATE;
  let prev=garden.groundY(a.x,a.z);
  for (let i=0;i<=100;i++) {
    const x=a.x+(b.x-a.x)*i/100, z=a.z+(b.z-a.z)*i/100;
    assert.ok(!garden.blocked(x,z));
    assert.ok(garden.OBSTACLES.every(([u,v,r])=>Math.hypot(x-u,z-v)>r+.45));
    const y=garden.groundY(x,z);
    assert.ok(y-prev<.45); prev=y;
  }
  assert.ok(garden.blocked(b.x+5,b.z-3));
  assert.ok(!garden.blocked(b.x,b.z+8));
});

test('the glass, lounge, dining, kitchen, both bedrooms and exit share walkable space', () => {
  const queue=[[lodge.SPAWN.x,lodge.SPAWN.z]], seen=new Set(['0,15']);
  for (const [x,z] of queue) {
    for (const [u,v] of [[x+.5,z],[x-.5,z],[x,z+.5],[x,z-.5]]) {
      if (seen.has(`${u},${v}`) || lodge.blocked(u,v)) continue;
      assert.ok(Math.abs(u)<18 && Math.abs(v)<21);
      seen.add(`${u},${v}`); queue.push([u,v]);
    }
  }
  for (const point of [[0,9],[2.5,-5],[-8,5],[8,5],[0,-17],[-13,-12],[13,-12],[0,lodge.PORTAL.z]])
    assert.ok(seen.has(String(point)),`unreachable: ${point}`);
  assert.ok(lodge.blocked(0,-5) && lodge.blocked(13,-17));
  const v=vistas.lodge, cam={}; overlookCamera(cam,v,.42);
  assert.equal(v.plane,lodge.groundY(0,9)); assert.equal(v.z,9);
  assert.equal(v.below,'hell'); assert.ok(!lodge.cameraBlocked(cam.x,cam.y,cam.z));
});

test('both detail levels build indexed furniture with six procedural materials', () => {
  for (const q of [.6,1]) {
    let triangles=0; const materials=new Set();
    for (const {mesh,inst} of buildLodge(q)) {
      assert.ok(mesh.v.every(Number.isFinite) && inst.every(Number.isFinite));
      assert.ok(mesh.i.every(i=>Number.isInteger(i) && i>=0 && i<mesh.count));
      assert.equal(inst.length%8,0);
      for (let j=9;j<mesh.v.length;j+=10) materials.add(mesh.v[j]);
      triangles+=mesh.i.length/3*inst.length/8;
    }
    assert.ok(triangles>0 && triangles<(q<.7?120000:200000));
    assert.deepEqual(materials,new Set([21,22,23,24,25,26]));
  }
});

test('indoor growth scales movement without changing the saved streak or outdoor size', () => {
  for (let n=0;n<=10;n++) {
    assert.equal(multiplier(n,true),1+.1*n);
    assert.equal(rabbitScale(64,n,true),multiplier(n,true));
    assert.equal(hopRate(7.5*multiplier(n,true),n,true),hopRate(7.5,0));
    assert.equal(rabbitScale(64,n),1+.5*n);
  }
});

test('the follow camera stays inside at the walls, furniture, ceiling and door',async()=>{
  globalThis.matchMedia=()=>({matches:false}); globalThis.location={hostname:'localhost',search:'?solo'};
  const {P,CAM,updateCamera}=await import('../src/player.js');
  const {CUR}=await import('../src/realm.js'); CUR.W=lodge;
  for (const [x,z] of [[0,15],[0,18],[17,-3],[-13,-12],[7.5,-14],[2,-5],[0,-18]]) {
    assert.ok(!lodge.blocked(x,z), `blocked camera test position: ${x},${z}`);
    Object.assign(P,{x,y:0,z,level:10});
    for (let i=0;i<12;i++) for(const pitch of [-.15,.3,1.25]) {
      Object.assign(CAM,{yaw:i*Math.PI/6,dist:22,pitch}); updateCamera(1);
      assert.ok(!lodge.cameraBlocked(CAM.x,CAM.y,CAM.z),JSON.stringify(CAM));
      assert.ok(Math.hypot(CAM.x-x,CAM.z-z)>0);
    }
  }
});
