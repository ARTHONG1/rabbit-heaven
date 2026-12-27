import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { WINTER, UNTIL, winterOn } from '../src/season.js';
import { yearVisible } from '../src/winter-fx.js';
import { treeLights, christmasTree } from '../src/winter-tree.js';
import { winterCommonCode, winterAlb, winterPatch, winterPost } from '../src/shaders/winter.js';
import { BASE, HEAVEN } from '../src/shaders/common.js';
import { TERRAIN } from '../src/shaders/terrain.js';
import { OBJECT, CHERRY } from '../src/shaders/object.js';
import { SKY, GRASS } from '../src/shaders/sky-grass.js';
import { WATER, POST } from '../src/shaders/water-post.js';
import { FX } from '../src/shaders/fx.js';
import * as W from '../src/heaven-world.js';

test('한국 시각 종료 경계와 새해 첫 1분, 명시적 미리보기', () => {
  assert.equal(WINTER,false);
  assert.equal(UNTIL,Date.parse('2027-01-04T00:00:00+09:00'));
  assert.ok(winterOn('',UNTIL-1));
  assert.ok(!winterOn('',UNTIL));
  assert.ok(!winterOn('',UNTIL-1,false));
  assert.ok(!winterOn('?solo&season=off',UNTIL-1));
  assert.ok(winterOn('?season=winter',UNTIL+1));
  const midnight=Date.parse('2027-01-01T00:00:00+09:00');
  assert.deepEqual([-1,0,59999,60000].map(t=>yearVisible(midnight+t)),[false,true,true,false]);
});

test('정미년 양털이 추가된 천국 셰이더와 겨울 치환', () => {
  const shaders = (c,alb) => [TERRAIN(c,alb),OBJECT(c),CHERRY(c),SKY(c,'heaven'),GRASS(c),WATER(c,W),FX(c),POST];
  const digest = () => createHash('sha256').update(shaders(BASE+HEAVEN).join('\0')).digest('hex');
  // 계절 공통의 동공·털결과 지면 텍스처 바인딩을 포함하는 비겨울 기준.
  const hash='0adfb01433e1566b80ed6cb1951aa37e944c61f8a3503a5833b7aa6cbbc305e6';
  for (const s of shaders(BASE+HEAVEN)) assert.doesNotMatch(s,/fn aurora|fn snowfall|let snowLoad/);
  assert.equal(digest(),hash);
  const src=shaders(winterCommonCode(),winterAlb([[1,2]]));
  for(const [i,name] of ['terrain','object','cherry','sky','grass','water','fx','post'].entries()) {
    const code=name==='post'?winterPost(src[i]):winterPatch(name,src[i]);
    assert.doesNotMatch(code,/undefined|NaN/);
    if(name!=='post') assert.match(code,/fn aurora/);
    if(name==='cherry') assert.match(code,/let snowLoad/);
    if(name==='fx') assert.match(code,/fn snowfall/);
    if(name==='object') {
      assert.match(code,/case 6u, 14u, 15u, 16u, 46u, 47u:/);
      assert.match(code,/let pupil = length\(uv\*select\(.+i.c.z > 1.5/);
      assert.match(code,/let iris = smoothstep/);
      assert.match(code,/pow\(glint,mix\(/);
      assert.match(code,/pow\(point,420\./);
      assert.match(code,/let fibre = vnoise/);
      assert.match(code,/let strand = vnoise/);
      assert.match(code,/let curl = vnoise/);
      assert.match(code,/if \(i.mat == 46u\) \{\s+alb = i.c;/);
    }
  }
  assert.equal(digest(),hash);
});

test('트리 거리별 메시와 점등 순서 데이터', () => {
  let previous=Infinity;
  for(const lod of [0,1,2]) {
    const {v,i}=christmasTree(lod);
    assert.ok(i.length>0 && i.length<previous && v.every(Number.isFinite));
    assert.ok(i.every(k=>k>=0 && k<v.length/10)); previous=i.length;
  }
  const bulbs=treeLights();
  assert.ok(bulbs.length>100 && bulbs.every(b=>b.every(Number.isFinite) && b[6]>0 && b[6]<1));
});
