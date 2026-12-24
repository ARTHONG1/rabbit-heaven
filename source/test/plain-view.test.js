import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlain, faces, simplify, flood, hallLight } from '../src/plain-view.js';
import * as heaven from '../src/heaven-world.js';
import * as hell from '../src/hell-world.js';
import { buildWorld } from '../src/build-world.js';
import { buildHell } from '../src/build-hell.js';

// 반지름 1인 공 (정점: 위치3 법선3 색3 재질1)
function ball(n = 16) {
  const v = [], i = [];
  for (let a = 0; a <= n; a++) for (let b = 0; b <= n; b++) {
    const u = a / n * Math.PI, w = b / n * Math.PI * 2, x = Math.sin(u) * Math.cos(w), y = Math.cos(u), z = Math.sin(u) * Math.sin(w);
    v.push(x, y, z, x, y, z, 1, 0, 0, 0);
    if (a < n && b < n) { const o = a * (n + 1) + b; i.push(o, o + 1, o + n + 1, o + 1, o + n + 2, o + n + 1); }
  }
  return { v, i };
}
let shown;
const canvas = { getContext: () => ({
  createImageData: (width, height) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }),
  putImageData: (image) => { shown = image; },
}) };
const room = { NAME: 'lodge', INDOORS: true, CLOUD_Y: -20, floorAt: () => -5, groundY: () => -5 };
const cam = { x: 0, y: 0, z: 6, tx: 0, ty: 0, tz: 0, fov: .95 };
const sun = [0, 1, 0, 1];

test('초경량: 앞에 있는 물체는 가운데에, 배경은 가장자리에 그린다', () => {
  const R = createPlain(canvas);
  R.w = 120; R.h = 80;
  R.realm = R.createRealm(room, [{ name: 'ball', mesh: ball(), inst: new Float32Array([0, 0, 0, 0, 1, 1, 1, .5]) }], { name: 'lodge' });
  R.draw(cam, sun, [0, 0, 0, 0], 1, new Float32Array(16));
  const at = (x, y) => [...shown.data.subarray((y * 120 + x) * 4, (y * 120 + x) * 4 + 4)];
  const [r, g, b, a] = at(60, 40);
  assert.ok(r > 80 && g < 40 && b < 40 && a === 255, `가운데 ${[r, g, b, a]}`);
  const edge = at(2, 2);
  assert.ok(edge[0] < 60 && edge[3] === 255, `가장자리 ${edge}`);
  assert.ok(R.stats.tris > 0);
});

test('초경량: 물체가 카메라를 감싸거나 뒤에 있어도 오류 없이 화면을 채운다', () => {
  const R = createPlain(canvas);
  R.w = 60; R.h = 40;
  R.realm = R.createRealm(room, [{ name: 'ball', mesh: ball(), inst: new Float32Array([0, 0, 6, 0, 1, 1, 1, .5, 0, 0, 30, 0, 1, 1, 1, .5]) }], { name: 'lodge' });
  R.draw(cam, sun, [0, 0, 0, 0], 1, new Float32Array(16));
  for (let k = 3; k < shown.data.length; k += 4) assert.equal(shown.data[k], 255);
});

test('초경량: 멀리서 쓰는 메시는 작아지되 크기를 지킨다', () => {
  const full = faces(ball(60)), small = simplify(full, 7);
  assert.ok(small.mat.length < full.mat.length / 2);
  assert.equal(small.radius, full.radius);
  const top = (m) => Math.max(...m.pos.filter((_, k) => k % 3 === 1));
  assert.ok(Math.abs(top(small) - top(full)) < .2);
  assert.ok(small.idx.every((k) => k < small.pos.length / 3));
});

test('초경량: 투광등은 여섯 방향으로 같고 실내 빛은 유한하다', () => {
  // 등은 셰이더와 같은 28.6도 기울기에서 60도마다 있다.
  const light = Array.from({ length: 6 }, (_, k) => { const a = k * Math.PI / 3 + .5; return flood(34 * Math.sin(a), 34 * Math.cos(a)); });
  for (const l of light) assert.ok(Math.abs(l - light[0]) < 1e-3, light.join());
  assert.ok(light[0] > flood(0, 0) && flood(0, 0) > flood(120, 0));
  const out = [0, 0, 0];
  for (const t of [30, 31, 33, 35]) for (let x = -11; x <= 11; x += 5.5) { hallLight(t, x, 3, 30 + x, 1, out); assert.ok(out.every((c) => c > 0 && c < 6), out.join()); }
});

test('그리는 방식을 바꿔 세계를 다시 만들어도 장애물이 늘지 않는다', () => {
  for (const [W, build] of [[heaven, buildWorld], [hell, buildHell]]) {
    W.bakeHeights();
    build(1); const once = W.OBSTACLES.map((o) => ({ ...o }));
    build(1);
    assert.deepEqual(W.OBSTACLES.map((o) => ({ ...o })), once);
  }
});
