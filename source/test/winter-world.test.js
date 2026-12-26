import test from 'node:test';
import assert from 'node:assert/strict';
import * as W from '../src/heaven-world.js';

// 각 테스트 파일은 별도 프로세스다. grove.test.js 쪽은 계절을 끈 원본을 검사한다.
globalThis.location = { search: '?season=winter' };
const { buildWorld } = await import('../src/build-world.js');
W.bakeHeights();
test('겨울 마을: 10명, 중앙 통행 반경, 문과 시작 길, 재생성', () => {
  const world = buildWorld(1);
  const bodies = world.filter(p=>p.name.startsWith('snowman'));
  assert.equal(bodies.reduce((n,p)=>n+p.inst.length/8,0),10);
  assert.deepEqual(world.filter(p=>p.name==='bigFir').map(p=>p.lod).sort(),[0,1,2]);
  assert.ok(!world.some(p=>p.name==='fountain'));
  assert.ok(W.OBSTACLES.some(([x,z,r])=>!x && !z && r===4.6));
  for (const p of bodies) for(let k=0;k<p.inst.length;k+=8) {
    const x=p.inst[k],z=p.inst[k+2];
    const obstacle=W.OBSTACLES.find(([u,v])=>Math.hypot(u-x,v-z)<.01);
    assert.ok(obstacle,`충돌체 ${x}, ${z}`);
    const pad=obstacle[2]+.5;
    assert.ok(W.pathDist(x,z)>pad,`길 ${x}, ${z}`);
    for(const [u,v] of [[W.SPAWN.x,W.SPAWN.z],[W.LODGE_GATE.x,W.LODGE_GATE.z],...W.winterDoors])
      assert.ok(Math.hypot(u-x,v-z)>pad+1,`문 ${x}, ${z}`);
  }
  assert.ok(W.winterLights.length>0 && W.winterLights.every(p=>p.every(Number.isFinite)));
  const before=JSON.stringify([W.OBSTACLES,W.winterLights,W.winterDoors]);
  buildWorld(1);
  assert.ok(JSON.stringify([W.OBSTACLES,W.winterLights,W.winterDoors])===before);
});
