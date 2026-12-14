import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { buildWorld } from '../src/build-world.js';
import * as W from '../src/heaven-world.js';

// Public 1ad9a664, buildWorld seed 20261211. Each row covers every group,
// including the per-instance seed in float 8, and the ordered collision list.
const heights = 'e3e1a3949f23f1674a7965384c21de5d0330ea586441bbe7b3af886677ce4a6f';
const fullGeometry = '130885925abf398b46b2555fa5228adea5ffbc67e379e98b0b963c0cd56fb00b';
const fixtures = [
  {
    quality: .35,
    instances: 'a33e97d8f50ae997649b49c88ea872b4cc4f55fcd5fd45829152aa7746db18b2',
    obstacles: '50b88285bb44d0396e13b782ae84bc86aef8d5af90a0da0d63823f7aca0d5618',
    geometry: '58fa5b69af5e0838bcd7c5b165b6ca8abfc22ea615483fa6ac32f1035a7d75c9',
  },
  {
    quality: .6,
    instances: '1a9b8ac34e73c9678013437fbc52ebfb74558e509f76056d36ba12856001bc0c',
    obstacles: '79aad90454a0d41c0c6d0e06be9647d6504e0602cf4d89f467555ae414f8b041',
    geometry: fullGeometry,
  },
  {
    quality: 1,
    instances: '7774b30968eba3861992306b68f40e419e38b2d01295f3bc904c82bd2c0a80aa',
    obstacles: '8bc5cdb8619b6906f480fc9e6ec40861eb204e47e032d2dab0c65c277656c35a',
    geometry: fullGeometry,
  },
  {
    quality: 1.3,
    instances: 'af28377110bbb654b1c9850b407b0ad18398c55fb5a17f58a00f98524832ae3d',
    obstacles: 'd5653383bd0b5020cb48d0bd7baa4ff0ac42063a623c91987676ce0b2218916a',
    geometry: fullGeometry,
  },
];
const isCherry = p => /^tree[012]$/.test(p.name);
const digest = data => createHash('sha256').update(data).digest('hex');

W.bakeHeights();
function world(quality) {
  W.OBSTACLES.length = 0;
  return buildWorld(quality);
}

function checkBaseline(protos, expected) {
  const instances = createHash('sha256');
  for (const { name, inst, shadow } of protos) {
    assert.ok(inst instanceof Float32Array && inst.length % 8 === 0, name);
    instances.update(JSON.stringify([name, shadow, inst.length])).update(inst);
  }
  // Group insertion order varies with density. Compare meshes by name at GPU precision.
  const geometry = createHash('sha256');
  const others = protos.filter(p => !isCherry(p)).sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
  for (const { name, mesh } of others) {
    geometry.update(JSON.stringify([name, mesh.v.length, mesh.i.length]));
    geometry.update(new Float32Array(mesh.v)).update(new Uint32Array(mesh.i));
  }
  assert.equal(digest(W.HGRID), heights, 'baked terrain');
  assert.equal(instances.digest('hex'), expected.instances, 'placements, scales, rotations, seeds and shadows');
  assert.equal(digest(JSON.stringify(W.OBSTACLES)), expected.obstacles, 'collision cylinders');
  assert.equal(geometry.digest('hex'), expected.geometry, 'non-cherry vertices and indices');
}

for (const fixture of fixtures) {
  test(`HEAVEN public parity at quality ${fixture.quality}`, () => {
    checkBaseline(world(fixture.quality), fixture);
  });
}

function checkCherryMesh({ v, i }, label) {
  assert.ok(v.length > 0 && v.length % 10 === 0 && v.every(Number.isFinite), `${label} vertices`);
  assert.ok(i.length > 0 && i.length % 3 === 0, `${label} triangles`);
  assert.ok(i.every(k => Number.isInteger(k) && k >= 0 && k < v.length / 10), `${label} indices`);
  const materials = new Set();
  for (let k = 0; k < v.length; k += 10) {
    if (v[k + 9] !== 28) continue;
    const u = v[k + 6], uvY = v[k + 7], brightness = v[k + 8];
    assert.ok(u >= 0 && u <= 1 && uvY >= 0 && uvY <= 1 && brightness > 0, `${label} card UV/brightness at ${k / 10}`);
  }
  for (let k = 0; k < i.length; k += 3) {
    const a = i[k] * 10, b = i[k + 1] * 10, c = i[k + 2] * 10;
    const mat = v[a + 9];
    materials.add(mat);
    assert.ok(mat === v[b + 9] && mat === v[c + 9], `${label} mixed materials at triangle ${k / 3}`);
    if (mat !== 28) continue;
    const area = (v[b + 6] - v[a + 6]) * (v[c + 7] - v[a + 7]) - (v[c + 6] - v[a + 6]) * (v[b + 7] - v[a + 7]);
    assert.ok(Math.abs(area) > 0, `${label} collapsed card UV at triangle ${k / 3}`);
  }
  assert.deepEqual(materials, new Set([28, 29]), `${label} indexed blossom cards and trunk`);
}

test('cherryLevels shares each tree placement across three meshes and leaves everything else intact', async () => {
  const { cherryLevels } = await import('../src/cherry.js');
  const fixture = fixtures.find(f => f.quality === 1);
  const protos = world(fixture.quality);
  const trees = protos.filter(isCherry);
  const others = protos.filter(p => !isCherry(p));
  assert.deepEqual(trees.map(p => p.name).sort(), ['tree0', 'tree1', 'tree2']);
  const result = cherryLevels(protos);
  assert.equal(result.length, others.length + 3 * trees.length);
  for (const p of others) assert.ok(result.includes(p), `${p.name} identity`);
  for (const tree of trees) {
    const levels = result.filter(p => p.inst === tree.inst).sort((a, b) => a.lod - b.lod);
    assert.deepEqual(levels.map(p => p.lod), [0, 1, 2], tree.name);
    for (const p of levels) checkCherryMesh(p.mesh, `${tree.name} LOD ${p.lod}`);
    assert.ok(levels[2].mesh.i.length < levels[0].mesh.i.length, `${tree.name} far LOD saves triangles`);
  }
  // Identity alone would not detect in-place edits to placement buffers or other meshes.
  checkBaseline(protos, fixture);
});

test('cherryLod steps from near through middle to far using squared distance', async () => {
  const { cherryLod } = await import('../src/cherry.js');
  for (const quality of [.35, .55, .6, .8, 1, 1.3]) {
    assert.equal(cherryLod(1, quality), 0, `near at quality ${quality}`);
    assert.equal(cherryLod(1000 ** 2, quality), 2, `far at quality ${quality}`);
    const transitions = [];
    for (let distance = 0; distance <= 1000; distance++) {
      const lod = cherryLod(distance * distance, quality);
      if (lod !== transitions.at(-1)) transitions.push(lod);
    }
    assert.deepEqual(transitions, [0, 1, 2], `quality ${quality}`);
  }
});
