import test from 'node:test';
import assert from 'node:assert/strict';
import { createStadiumStage } from '../src/baseball-stadium.js';

const noop = () => {};
let frame;
globalThis.window = {devicePixelRatio: 1};
globalThis.requestAnimationFrame = fn => { frame = fn; return 1; };
globalThis.cancelAnimationFrame = noop;
function surface(gl, ctx) {
  const canvas = {
    getContext: type => type === 'webgl2' ? gl : ctx,
    getBoundingClientRect: () => ({width: 500, height: 300}),
  };
  globalThis.document = {createElement: () => canvas};
  return canvas;
}

test('2D 야구장: 공수 교대해도 붉은 양은 원래 참가자를 따라간다', () => {
  const markers = [];
  const ctx = {clearRect: noop, beginPath: noop, moveTo: noop, lineTo: noop, closePath: noop, fill: noop,
    arc(x,y,r) { if (r === 15 || r === 17) markers.push(this.fillStyle); }};
  const stage = createStadiumStage(surface(null, ctx), {lambs: [false, true]});
  frame(0);
  stage.setPlayers({batterIsPlayer: false});
  frame(10);
  assert.deepEqual(markers, ['#d82628', '#fff9ec', '#fff9ec', '#d82628']);
  stage.destroy();
});

test('3D 야구장: 양의 털과 발굽은 공수 교대하고 투구 때 앞발이 움직인다', t => {
  // 실제 메시에서 재질을 읽고, 화면 패스의 모델 행렬만 수집한다.
  const uniforms = {}, calls = [];
  let vao;
  const gl = new Proxy({
    getShaderParameter: () => true, getProgramParameter: () => true,
    getUniformLocation: (_, name) => name, createVertexArray: () => ({}),
    bindVertexArray(v) { vao = v; },
    bufferData(_, data) {
      if (!(data instanceof Float32Array)) return;
      vao.materials = new Set();
      for (let i = 9; i < data.length; i += 10) vao.materials.add(data[i]);
    },
    uniformMatrix4fv(key, _, m) { uniforms[key] = m; },
    uniform1i(key, v) { uniforms[key] = v; },
    drawElements() {
      if (!uniforms.uDepth) calls.push({materials: vao.materials, ...uniforms});
    },
  }, {get: (obj, key) => obj[key] ?? noop});
  const stage = createStadiumStage(surface(gl), {lambs: [true, false]});
  t.after(() => stage.destroy());
  const pose = ms => {
    calls.length = 0;
    frame(ms);
    assert(calls.every(c => c.uModel.every(Number.isFinite)));
    const fleece = calls.filter(c => c.materials.has(46));
    assert.deepEqual(fleece.map(c => c.uLook), [65, 65]);
    assert(calls.some(c => c.materials.has(14) && c.uLook === 19));
    const hooves = calls.filter(c => c.materials.has(47) && c.materials.has(19) && !c.materials.has(46));
    assert.equal(hooves.length, 4);
    return {z: fleece[0].uModel[14], front: hooves.filter(c => c.uModel[14] > fleece[0].uModel[14])};
  };
  assert(pose(0).z > 0);
  stage.setPlayers({batterIsPlayer: false, pitcherLook: 65, batterLook: 19});
  const idle = pose(0);
  assert(idle.z < 0);
  assert.equal(idle.front.length, 2);
  t.mock.method(globalThis, 'setTimeout', noop);
  stage.playPitch('strike');
  const windup = pose(performance.now() + 290);
  assert.equal(windup.front.length, 2);
  assert.notDeepEqual(windup.front[1].uModel.slice(0, 12), idle.front[1].uModel.slice(0, 12));
});
