import test from 'node:test';
import assert from 'node:assert/strict';
import { tableModels, omokStone, pointPlayers, pointSeat } from '../src/omok-models.js';
import { chessBunny, chessSeat } from '../src/chess-bunny.js';
import { Mesh } from '../src/mesh.js';
import { camera, PITCH, pitchFor } from '../src/omok-view.js';

test('procedural table meshes are finite with in-range triangle indices',()=>{
  for(const m of Object.values(tableModels())) {
    assert.ok(m.count>0 && m.v.every(Number.isFinite));
    assert.equal(m.i.length%3,0);
    assert.ok(m.i.every(i=>Number.isInteger(i)&&i>=0&&i<m.count));
  }
});
test('lenticular stones leave a 12% gap and sit on the surface',()=>{
  for(const size of [15,19])for(const c of [1,2]) {
    const {v}=omokStone(c,size), heights=v.filter((_,i)=>i%10===1);
    const r=Math.max(...v.filter((_,i)=>i%10===0));
    assert.ok(Math.abs(2*r/pitchFor(size)-.88)<.01);
    assert.ok(Math.min(...heights)>=0 && Math.max(...heights)<r);
  }
});
test('detaching one paw preserves the entire garden rabbit, both face inwards',()=>{
  const paw=new Mesh(),body=chessBunny(paw);
  assert.ok(paw.count>0);assert.equal(body.count+paw.count,chessBunny().count);
  for(const steep of [false,true])for(const [w,h] of [[320,340],[375,490],[780,780]]){
    const {sin,cos,room}=camera(w,h,steep);
    for(const near of [true,false])for(const look of [0,149,191]) {
      const [x,y,z,yaw,scale,paint]=chessSeat(near,look,sin,cos,0,room);
      assert.equal(paint,look);assert.equal(x,0);assert.ok(z*Math.cos(yaw)<0);
      for(let i=0;i<body.v.length;i+=10){
        const projected=(z+Math.cos(yaw)*body.v[i+2]*scale)*sin-(y+body.v[i+1]*scale)*cos;
        assert.ok(Math.abs(projected)>7.45*PITCH*sin);
      }
    }
  }
});

test('point players face inward, stay in frame and keep the outer intersections clear when reaching',()=>{
  const {bunny,paw,lightSeat,darkSeat}=pointPlayers();
  assert.ok(lightSeat.count>0&&darkSeat.count>0);
  for(const steep of [false,true])for(const [w,h] of [[320,250],[375,490],[900,680]]) {
    const cam=camera(w,h,steep,19),{sin,cos,room,unit,pitch}=cam;
    for(const near of [true,false])for(const look of [0,191])for(const reach of [0,room]) {
      const [x,y,z,yaw,scale,paint]=pointSeat(near,look,cam,reach);
      assert.equal(paint,look);assert.equal(x,0);assert.ok(z*Math.cos(yaw)<0);
      for(const model of [bunny,paw]) {
        const {v}=model,move=model===paw?reach:0;
        let low=Infinity,high=-Infinity;
        for(let i=0;i<v.length;i+=10) {
          const depth=z+Math.cos(yaw)*(v[i+2]*scale+.22*move),height=y+v[i+1]*scale+.12*move;
          const distance=Math.abs(depth*sin-height*cos);
          low=Math.min(low,distance);high=Math.max(high,distance);
        }
        assert.ok(low>9.45*pitch*sin,`inner edge: ${low}`);
        assert.ok(high*unit<h/2,`outer edge: ${high*unit}`);
      }
    }
  }
});
