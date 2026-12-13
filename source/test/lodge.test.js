import test from 'node:test';
import assert from 'node:assert/strict';
import * as lodge from '../src/lodge-world.js';
import * as garden from '../src/heaven-world.js';
import { buildLodge } from '../src/build-lodge.js';
import { buildWorld } from '../src/build-world.js';
import { multiplier, rabbitScale, hopRate } from '../src/growth.js';
import { vistas, overlookCamera } from '../src/overlook.js';

test('the hidden lodge is off the paths but reachable on foot in both directions', () => {
  garden.bakeHeights();
  const a=garden.SPAWN, b=garden.LODGE_GATE;
  assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>120);
  assert.ok(garden.pathDist(b.x,b.z)>8 && garden.pathDist(-9,47)>8);
  assert.ok(!garden.blocked(-10,40) && garden.blocked(b.x+5,b.z-3));
  // Terrain alone should hide the lit entrance, even without trees.
  for(const [x,z] of [[a.x,a.z],[-48,-82],[-40,-90]]) {
    const eye=garden.groundY(x,z)+4, door=garden.height(b.x,b.z)+5;
    let hidden=false;
    for(let t=0;t<1;t+=.005) {
      if(garden.height(x+(b.x-x)*t,z+(b.z-z)*t)>eye+(door-eye)*t) { hidden=true; break; }
    }
    assert.ok(hidden);
  }
  // Check a continuous walk via the plaza and bridge, including the outdoor return point.
  const route=[[a.x,a.z],[5,44],[1,32],[0,21],[-9,9],[-13,-11],[-17,-12],[-30,-6],[-46,3],
    [-58,4],[-61.25,0],[-61.25,-51],[-60,-62],[-48,-82],[-48,-88],[-53,-91],[-58,-95],
    [b.x,b.z+8],[b.x,b.z]];
  for (const quality of [.6,1]) {
    garden.OBSTACLES.length=0;
    buildWorld(quality);
    let prev=garden.groundY(a.x,a.z);
    for(let i=1;i<route.length;i++) {
      const [x0,z0]=route[i-1], [x1,z1]=route[i];
      const n=Math.ceil(4*Math.hypot(x1-x0,z1-z0));
      for(let j=1;j<=n;j++) {
        const x=x0+(x1-x0)*j/n, z=z0+(z1-z0)*j/n, y=garden.groundY(x,z);
        assert.ok(garden.land(x,z)>.95 && (garden.onBridge(x,z)>=0 || !garden.blocked(x,z)));
        assert.ok(garden.OBSTACLES.every(([u,v,r])=>Math.hypot(x-u,z-v)>r+.55));
        assert.ok(Math.abs(y-prev)<.45);
        prev=y;
      }
    }
  }
});

test('the glass, lounge, dining, kitchen, open bed rows, treadmill and exit share walkable space', () => {
  const queue=[[lodge.SPAWN.x,lodge.SPAWN.z]], seen=new Set(['0,15']);
  for (const [x,z] of queue) {
    for (const [u,v] of [[x+.5,z],[x-.5,z],[x,z+.5],[x,z-.5]]) {
      if (seen.has(`${u},${v}`) || lodge.blocked(u,v)) continue;
      assert.ok(Math.abs(u)<18 && Math.abs(v)<21);
      seen.add(`${u},${v}`); queue.push([u,v]);
    }
  }
  for (const point of [[0,9],[-7.5,-7],[-8,5],[8,5],[0,-17],[-13,-14],[11.5,-12],[9,-4],[0,-18.5],[0,lodge.PORTAL.z]])
    assert.ok(seen.has(String(point)),`unreachable: ${point}`);
  assert.ok(lodge.blocked(-10.6,-6.75) && lodge.blocked(9,-8));
  for(const [x,z,yaw] of lodge.BEDS) {
    const entry=[x+3.6*Math.sin(yaw),z+3.6*Math.cos(yaw)].map(n=>Math.round(n*2)/2);
    assert.ok(seen.has(String(entry)),`bed foot unreachable: ${entry}`);
    assert.ok(lodge.blocked(x,z) && !lodge.cameraBlocked(x,2.4,z));
  }
  const v=vistas.lodge, cam={}; overlookCamera(cam,v,.42);
  assert.equal(v.plane,lodge.groundY(0,9)); assert.equal(v.z,9);
  assert.equal(v.below,'hell'); assert.ok(!lodge.cameraBlocked(cam.x,cam.y,cam.z));
});

test('open dormitory has three and two front beds plus a perpendicular pair, each with a vanity', () => {
  const ofType=name=>lodge.PLAN.filter(([id])=>id===name);
  const front=ofType('bed').filter(b=>b[3]===0);
  assert.deepEqual(front.map(b=>Math.sign(b[1])),[-1,-1,-1,1,1]);
  assert.ok(front[3][1]-front[2][1]>2*(front[1][1]-front[0][1]));
  assert.equal(ofType('bed').filter(b=>b[3]===-Math.PI/2).length,2);
  for(const name of ['bed','headboard','vanity','seat']) assert.equal(ofType(name).length,7);
  assert.ok(ofType('bed').every(b=>b[4]<.6*b[5]));
  for(let z=-18.5;z<=15;z+=.25) for(const x of [-1,0,1]) assert.ok(!lodge.blocked(x,z));
  for(let x=-15;x<=11.5;x+=.25) assert.ok(!lodge.blocked(x,-14));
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
  for (const [x,z] of [[0,15],[0,18],[17,-3],[-13,-14],[7.5,-14],[2,-5],[0,-18]]) {
    assert.ok(!lodge.blocked(x,z), `blocked camera test position: ${x},${z}`);
    Object.assign(P,{x,y:0,z,level:10});
    for (let i=0;i<12;i++) for(const pitch of [-.15,.3,1.25]) {
      Object.assign(CAM,{yaw:i*Math.PI/6,dist:22,pitch}); updateCamera(1);
      assert.ok(!lodge.cameraBlocked(CAM.x,CAM.y,CAM.z),JSON.stringify(CAM));
      assert.ok(Math.hypot(CAM.x-x,CAM.z-z)>0);
    }
  }
});

test('entry steps match the floor, the railings stop sideways falls and the entire glass is walkable', () => {
  const {start,width,tread,rise,count}=lodge.ENTRY;
  for(let i=0;i<count;i++) {
    const z=start+tread*i;
    assert.equal(lodge.floorAt(0,z),rise*(i+1));
    assert.equal(lodge.floorAt(0,z-.01),rise*i);
    assert.ok(!lodge.blocked(0,z) && lodge.blocked(width/2,z));
    assert.ok(lodge.cameraBlocked(0,rise*(i+1)+.05,z));
  }
  assert.equal(lodge.height(0,lodge.PORTAL.z),count*rise);
  const {z,rx,rz}=lodge.GLASS;
  const v=vistas.lodge;
  assert.deepEqual([v.z,v.rx,v.rz],[z,rx,rz]);
  for(let x=-rx;x<=rx;x+=.5) for(let k=z-rz;k<=z+rz;k+=.5) {
    assert.ok(!lodge.blocked(x,k));
    assert.equal(lodge.floorAt(x,k),v.plane);
  }
});

test('walk into a solid edge, jump onto rotated beds and sofas, then step off',async()=>{
  globalThis.matchMedia=()=>({matches:false}); globalThis.location={hostname:'localhost',search:'?solo'};
  const {P,CAM,touch,updatePlayer}=await import('../src/player.js');
  const {CUR}=await import('../src/realm.js');
  const block=await import('../src/block-world.js');
  const targets={bed:1.43,cot:.86,sofa:1.24,bench:1.1,board:1.32};
  for(const world of [lodge,block]) {
    CUR.W=world;
    for(const [name,x,z,a,,d] of world.PLAN) {
      if(!(name in targets)) continue;
      for(const fps of [20,60,120]) {
        const run=()=>{for(let i=0;i<fps;i++) updatePlayer(1/fps);};
        const r=d/2+1;
        Object.assign(P,{x:x+r*Math.sin(a),y:0,z:z+r*Math.cos(a),level:0,ground:true,vy:0,ry:a+Math.PI,speed:0});
        CAM.yaw=a;touch.z=.6;run();
        assert.ok(P.ground && P.y===0 && Math.hypot(P.x-x,P.z-z)>d/2);
        touch.tap=true;
        for(let i=0;i<fps;i++) {
          updatePlayer(1/fps);
          if(P.ground) touch.z=0;
        }
        assert.ok(P.ground && P.y===targets[name],`${name} ${fps}fps: ${P.y}`);
        CAM.yaw=a+Math.PI; P.ry=a; touch.z=.6;run();
        assert.ok(P.ground && P.y===0,`step off ${name} ${fps}fps`);
        touch.z=0;
      }
    }
  }
});

test('walls, headboards, backs and tall fixtures remain solid above the seats',async()=>{
  const block=await import('../src/block-world.js');
  for(const [x,z] of [[6.35,-20.2],[-10,-12],[1.1,-20],[18,0]]) assert.ok(lodge.blocked(x,z,4));
  assert.ok(block.blocked(10,0,4) && block.blocked(8.98,0,4));
  assert.equal(lodge.floorAt(-12,5.8),1.6);
  assert.ok(lodge.blocked(-12,5.8,1.59) && !lodge.blocked(-12,5.8,1.6));
  assert.ok(lodge.blocked(-10,-11,1.23) && !lodge.blocked(-10,-11,1.24));
});
