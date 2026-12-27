import {mips} from '../src/sky-noise.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {stonePixels} from '../src/stone-tile.js';

test('Cycles relief tile: finite tangent vectors, neutral mip normals and varied cavity/roughness',()=>{
  const a=stonePixels();
  assert.equal(a.length,64*64*4);
  for(let i=0;i<a.length;i+=4) assert.ok(Math.hypot(a[i]-127.5,a[i+1]-127.5)<127.5);
  for(let c=0;c<4;c++){
    const plane=a.filter((_,i)=>i%4===c);
    const mean=plane.reduce((x,y)=>x+y)/plane.length/255;
    assert.ok(new Set(plane).size>=7);
    assert.ok(Math.abs(mean-[.5,.5,.95,.808][c])<.015);
    for (const vert of [false,true]) {
      const at=(x,y)=>plane[vert?x*64+y:y*64+x];
      let edges=0,inner=0;
      for(let y=0;y<64;y++){
        edges+=Math.abs(at(0,y)-at(63,y));
        for(let x=1;x<64;x++)inner+=Math.abs(at(x,y)-at(x-1,y));
      }
      assert.ok(edges<1.6*inner/63);
    }
  }
});

test('stone mip chain remains linear with a neutral final texel',()=>{
  const levels=mips({n:64,px:stonePixels()},true);
  assert.deepEqual(levels.map(x=>x.size),[64,32,16,8,4,2,1]);
  for(const {size,data} of levels)assert.equal(data.byteLength,4*size*size);
  const [r,g,b,a]=levels.at(-1).data;
  assert.ok(Math.abs(r-127.5)<1&&Math.abs(g-127.5)<1&&b>230&&a>190);
});
