import test from 'node:test';
import assert from 'node:assert/strict';
import { lanternField } from '../src/lantern-field.js';
import * as W from '../src/hell-world.js';
import { buildHell } from '../src/build-hell.js';

test('lantern masks use the lamp arm, fade out locally and do not sum overlapping pools', () => {
  const grid = { n: 21, half: 5, res: .5 };
  const lamp = { name: 'chainPost', inst: [0,0,.42,Math.PI/2,1,1,1,0] };
  const light = lanternField([lamp], grid);
  const at = x => light[10*grid.n+10+x];
  assert.equal(at(0), 1);
  assert.ok(at(0) > at(2) && at(2) > at(6) && at(6) > 0);
  assert.equal(at(8), 0);
  assert.deepEqual(lanternField([lamp, lamp], grid), light);
  assert.ok(lanternField([{...lamp, name:'chain'}], grid).every(x => x === 0));
  const corner = lanternField([{name:'redLantern',inst:[-5,0,-5,0,1,1,1,0]}],grid);
  assert.ok(corner[0] > 0 && corner[20] === 0 && corner[420] === 0);
});

test('hell lights follow all 54 lanterns and 4 bridge posts without altering the layout', () => {
  W.bakeHeights();
  const groups = buildHell(1);
  const original = groups.map(p => p.inst.slice());
  const heights = W.HGRID.slice();
  const light = lanternField(groups, W.HF);
  assert.equal(light.length, W.HGRID.length);
  assert.ok(light.every(x => x >= 0 && x <= 1));
  assert.deepEqual(groups.map(p => p.inst), original);
  assert.deepEqual(W.HGRID, heights);
  assert.deepEqual([W.ISLANDS.length,W.PATHS.length,W.OBSTACLES.length], [7,6,191]);
  for (const [name, count] of Object.entries({redLantern:54, chainPost:4, plank:41, chain:82, mirror:1, blockEntrance:1})) {
    const {inst} = groups.find(p => p.name === name);
    assert.equal(inst.length, count*8);
    if (name !== 'redLantern' && name !== 'chainPost') continue;
    for (let i=0; i<inst.length; i+=8) {
      const x = Math.round(inst[i])+W.HF.half, z = Math.round(inst[i+2])+W.HF.half;
      assert.ok(light[z*W.HF.n+x] > .6, `${name} ${i/8}`);
    }
  }
});
