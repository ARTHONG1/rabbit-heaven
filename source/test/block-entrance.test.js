import test from 'node:test';
import assert from 'node:assert/strict';
import * as W from '../src/hell-world.js';
import { buildHell } from '../src/build-hell.js';

W.bakeHeights();
const { x, z } = W.BLOCK_GATE, y = W.groundY(x, z);

test('walk from Hell spawn across the chain bridge to the door and back without jumping', () => {
  const route = [[W.SPAWN.x, W.SPAWN.z], [0, 28], [28, 26], [38, 20], [44, 15],
    [44, -35], [50, -41], [70, -39], [x, -45], [x, z + 8], [x, z], [x, z - 2.55]];
  for (const q of [.6, 1]) {
    W.OBSTACLES.length = 0;
    buildHell(q);
    let prev = W.groundY(...route[0]);
    for (let i = 1; i < route.length; i++) {
      const [ax, az] = route[i - 1], [bx, bz] = route[i];
      const n = Math.ceil(Math.hypot(bx - ax, bz - az) * 4);
      for (let j = 0; j <= n; j++) {
        const u = ax + (bx - ax) * j / n, v = az + (bz - az) * j / n;
        const h = W.groundY(u, v), at = `quality ${q}, (${u}, ${v})`;
        assert.ok(W.onBridge(u, v) >= 0 || (W.land(u, v) > .95 && !W.blocked(u, v)), at);
        assert.ok(h > W.LAVA_Y && Math.abs(h - prev) < .45, at);
        assert.ok(W.OBSTACLES.every(([a, b, r]) => Math.hypot(u - a, v - b) > r + .55), at);
        prev = h;
      }
    }
  }
});

test('trigger region and return are clear; jambs, lintel, round wall and pond are solid', () => {
  assert.equal(W.BLOCK_GATE.ry, 0);
  assert.ok(W.blocked(W.MIRROR.x, W.MIRROR.z));
  for (const dx of [-2.2, 0, 2.2]) for (const dz of [-2.55, -1, 0, .25, 8]) {
    assert.equal(W.groundY(x + dx, z + dz), y);
    assert.ok(!W.blocked(x + dx, z + dz));
    assert.ok(!W.cameraBlocked(x + dx, y + 2, z + dz));
  }
  for (const [dx, dz] of [[-3, 0], [3, 0], [0, -3.6], [8, -9], [-8, -9], [0, -17]]) {
    assert.ok(W.blocked(x + dx, z + dz));
    assert.ok(W.cameraBlocked(x + dx, y + 2, z + dz));
  }
  assert.ok(W.cameraBlocked(x, y + 6, z));
  assert.ok(!W.cameraBlocked(x, y + 13, z - 9));
});

test('entrance mesh sits at the threshold and leaves the illuminated passage open', () => {
  W.OBSTACLES.length = 0;
  const { mesh, inst } = buildHell().find(g => g.name === 'blockEntrance');
  assert.deepEqual([...inst.slice(0, 4)], [x, y, z, 0]);
  assert.ok(mesh.v.every(Number.isFinite));
  assert.ok(mesh.i.every(i => Number.isInteger(i) && i >= 0 && i < mesh.count));
  const materials = new Set();
  for (let i = 9; i < mesh.v.length; i += 10) materials.add(mesh.v[i]);
  for (const mat of [2, 5, 7]) assert.ok(materials.has(mat));
  // Also catch a visible wall spanning the opening even if its vertices are all outside.
  for (let i = 0; i < mesh.i.length; i += 3) {
    const vertices = mesh.i.slice(i, i + 3).map(k => k * 10);
    const overlaps = (axis, lo, hi) => vertices.some(k => mesh.v[k + axis] > lo) && vertices.some(k => mesh.v[k + axis] < hi);
    assert.ok(!(overlaps(0, -2.2, 2.2) && overlaps(1, .12, 4) && overlaps(2, -2.55, 8)), `triangle ${i / 3}`);
  }
});
