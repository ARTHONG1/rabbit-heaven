import test from 'node:test';
import assert from 'node:assert/strict';
import { Mesh } from '../src/mesh.js';
import { chessPiece } from '../src/chess-models.js';

const heights = { P: .68, R: .82, N: .96, B: 1.04, Q: 1.17, K: 1.30 };
const vertices = mesh => Array.from({length: mesh.count}, (_, j) => mesh.v.slice(10*j, 10*j+10));

for (const [letter, height] of Object.entries(heights)) {
  test(`${letter}: same playable mesh in ivory and obsidian`, () => {
    const white = chessPiece(letter), black = chessPiece(letter.toLowerCase());
    assert.ok(white instanceof Mesh && black instanceof Mesh);
    assert.ok(white.count > 0 && white.count < 10000);
    assert.equal(white.count, black.count);
    assert.deepEqual(white.i, black.i);
    assert.ok(white.v.every(Number.isFinite) && black.v.every(Number.isFinite));
    const points = vertices(white), dark = vertices(black);
    const ys = points.map(p => p[1]);
    assert.equal(Math.min(...ys), 0);
    assert.equal(Math.max(...ys), height);
    assert.ok(points.some(p => p[6] > .96) && dark.some(p => p[8] === .19));
    for (const [j, p] of points.entries()) {
      const [x,y,z,nx,ny,nz] = p;
      assert.ok(Math.hypot(x,z) <= (y < .2 ? .36 : .45));
      assert.ok(Math.abs(Math.hypot(nx,ny,nz) - 1) < 1e-6);
      assert.deepEqual(p.slice(0,6), dark[j].slice(0,6));
      for (let k = 6; k < 9; k++) assert.ok(0 < dark[j][k] && dark[j][k] < p[k] && p[k] <= 1);
      assert.equal(p[9], 1);
      assert.equal(dark[j][9], 1);
    }
    // A zero-area triangle or an inverted winding gives a non-positive dot product.
    assert.ok(white.i.length > 0 && white.i.length % 3 === 0);
    assert.ok(white.i.every(i => Number.isInteger(i) && i >= 0 && i < points.length));
    for (let j = 0; j < white.i.length; j += 3) {
      const [a,b,c] = white.i.slice(j,j+3).map(i => points[i]);
      const [x,y,z] = b.slice(0,3).map((v,k) => v - a[k]);
      const [u,v,w] = c.slice(0,3).map((value,k) => value - a[k]);
      const cross = [y*w-z*v, z*u-x*w, x*v-y*u];
      const dot = cross.reduce((sum,n,k) => sum + n*(a[k+3]+b[k+3]+c[k+3]), 0);
      assert.ok(dot > 0, `bad face ${j / 3}`);
    }
  });
}

test('rook crenels, queen points and king cross have distinct footprints from above', () => {
  function tips(letter, minY, minR) {
    const angles = vertices(chessPiece(letter)).filter(([x,y,z]) => y > minY && Math.hypot(x,z) > minR)
      .map(([x,,z]) => Math.atan2(z,x)).sort((a,b) => a-b);
    angles.push(angles[0] + Math.PI * 2);
    return angles.filter((a,i) => a - angles[i-1] > .28).length;
  }
  assert.equal(tips('R', .79, .15), 6);
  assert.equal(tips('Q', 1.03, .16), 8);
  const cross = vertices(chessPiece('K')).filter(([,y]) => y > 1);
  for (const sign of [-1,1]) {
    assert.ok(cross.some(([x,,z]) => sign*x > .17 && Math.abs(z) < .05));
    assert.ok(cross.some(([x,y,z]) => Math.abs(x) < .07 && y > 1.2 && sign*z > .08));
  }
});

test('knight faces +Z with a tucked neck, mane and two pointed ears', () => {
  const points = vertices(chessPiece('N'));
  assert.ok(points.some(([,y,z]) => y > .5 && z > .36));
  assert.ok(points.some(([,y,z]) => y > .4 && z < -.3));
  assert.ok(!points.some(([,y,z]) => y > .37 && y < .47 && z > .12));
  for (const side of [-1,1]) assert.ok(points.some(([x,y]) => y > .94 && x*side > .08));
});

test('bishop mitre has two facing cut surfaces, not a painted stripe', () => {
  const cut = vertices(chessPiece('B')).filter(([,y,,,,,r]) => y > .75 && y < .88 && r < .6);
  for (const side of [-1,1]) assert.ok(cut.some(([,,,nx,ny]) => nx*side > .55 && ny*side < -.4));
});
