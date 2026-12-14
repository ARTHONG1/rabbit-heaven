import test from 'node:test';
import assert from 'node:assert/strict';
import * as W from '../src/prison-world.js';
import { LO, atSeal, HALL, beds } from '../src/exile-hall.js';
import { buildPrison } from '../src/build-prison.js';

W.bakeHeights();
const {z} = HALL;
const clear = (x,z) => !W.blocked(x,z) && !W.OBSTACLES.some(([u,v,r])=>Math.hypot(x-u,z-v)<r+.45);

test('exile hall stays complete in all tiers; rebuilding does not stack obstacles',()=>{
  let count;
  for (const q of [.6,1,1.3,.6]) {
    const parts = buildPrison(q);
    assert.equal(W.CELL.tiers,q<.7?1:q<1.2?2:3);
    if(q===.6){ count??=W.OBSTACLES.length; assert.equal(W.OBSTACLES.length,count); }
    for(const [name,n] of Object.entries({sleepMat:4,breadWindow:1,exileHall:1,eclipse:1,fresco0:2,fresco1:2,fresco2:2,fresco3:2})) {
      const {inst,mesh}=parts.find(p=>p.name===name);
      assert.equal(inst.length,n*8);
      assert.ok(mesh.v.every(Number.isFinite) && inst.every(Number.isFinite));
      assert.ok(mesh.i.length && mesh.i.every(i=>i>=0 && i<mesh.count));
    }
    assert.ok(clear(W.ARRIVE.x,W.ARRIVE.z));
    for(let x=-14;x<=14;x+=.2) assert.ok(clear(x,z),`exit ${x}`);
    assert.ok(clear(W.TABLET.x,W.TABLET.z+2));
    assert.equal(W.STAIRS.length,q<.7?0:24);
    for(let i=0;i<W.STAIRS.length;i+=6) {
      const [x,b,dx,dz,l,h]=W.STAIRS.slice(i,i+6);
      // 종점 직전 0.5m에서는 계단과 복도가 겹쳐 발판이 수평이다.
      for(let t=0;t<=l;t+=.25) {
        const expected=W.YARD_Y+(t>=l-.5?h:h*t/l);
        assert.ok(Math.abs(W.floorAt(x+dx*t,b+dz*t,W.YARD_Y+h*t/l)-expected)<.01);
      }
    }
  }
});

test('movement and camera share door openings, bed heights, lintels and walls',()=>{
  for(const s of [-1,1]){
    assert.ok(W.blocked(0,z+s*9.1));
    assert.ok(W.blocked(s*11,z+5));
    assert.ok(!W.cameraBlocked(s*11,4,z));
    assert.ok(W.cameraBlocked(s*11,10,z));
    assert.ok(W.cameraBlocked(0,11.5,z));
    assert.ok(W.indoorsAt(s*11,z) && !W.indoorsAt(s*14,z));
  }
  for(const [x,b] of beds){
    assert.equal(W.floorAt(x,z+b,2),W.YARD_Y+.68);
    assert.ok(!W.blocked(x,z+b));
  }
  assert.equal(W.groundY(0,z),W.YARD_Y+HALL.slab);
  assert.ok(W.blocked(0,0) && W.blocked(54,0));
});

test('follow camera cannot cross the reliefs and roof at maximum zoom',async()=>{
  globalThis.matchMedia=()=>({matches:false}); globalThis.location={hostname:'localhost',search:'?solo'};
  const {P,CAM,updateCamera}=await import('../src/player.js');
  const {CUR}=await import('../src/realm.js'); CUR.W=W;
  for(const [x,b] of [[0,W.ARRIVE.z],[0,21.6],[0,38.4],[9,37.3],[11,30],[-10,25]]) {
    assert.ok(!W.blocked(x,b));
    for(const level of [0,10]) for(let i=0;i<12;i++) for(const pitch of [-.15,.3,1.25]) {
      Object.assign(P,{x,y:W.groundY(x,b),z:b,level});
      Object.assign(CAM,{yaw:i*Math.PI/6,dist:22,pitch}); updateCamera(1);
      assert.ok(!W.cameraBlocked(CAM.x,CAM.y,CAM.z),JSON.stringify(CAM));
    }
  }
});

test('hall duels still lead to Hell on a win and stop play on a loss',async t=>{
  globalThis.matchMedia=()=>({matches:true});
  globalThis.location={hostname:'localhost',search:'?solo'};
  const {fate}=await import('../src/fate.js');
  const {P}=await import('../src/player.js');
  const {CUR}=await import('../src/realm.js');
  const {NET}=await import('../src/net.js');
  CUR.W=W;
  const warps=[];
  globalThis.window={__warp:realm=>warps.push(realm)};
  t.mock.timers.enable({apis:['setTimeout']});
  fate(true); t.mock.timers.tick(1800);
  assert.deepEqual(warps,['hell']);
  const button={focus(){}};
  let dialog;
  globalThis.document={getElementById:()=>null,createElement:()=>({style:{},setAttribute(){},querySelector:()=>button}),body:{appendChild:d=>dialog=d}};
  P.travel=false; fate(false); t.mock.timers.tick(1800);
  assert.ok(P.out && P.lock && P.lock2);
  assert.equal(NET.state,'게임 아웃');
  assert.match(dialog.innerHTML,/다시 도전하기/);
  assert.deepEqual(warps,['hell']);
});

test('central inscription is a walkable magic square, not triggered on spawn',()=>{
  assert.deepEqual([...LO].sort(),[1,2,3,4,5,6,7,8,9]);
  assert.equal(LO[4],5);
  for(const [a,b,c] of [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]]){
    assert.equal(LO[a]+LO[b]+LO[c],15);
  }
  assert.equal(atSeal(W.ARRIVE.x,W.ARRIVE.z),false);
  assert.equal(atSeal(0,z),true);
  assert.equal(atSeal(1.3,z),false);
  for(let x=-2;x<=2;x+=.25) for(let d=-2;d<=2;d+=.25) assert.ok(clear(x,z+d));
});
