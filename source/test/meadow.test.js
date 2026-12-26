import test from 'node:test';
import assert from 'node:assert/strict';
import {archive,district,stands,SPAN} from '../src/meadow-archive.js';
import {meadowModel} from '../src/meadow-models.js';
import {lookAt,mul,perspectiveRZ} from '../src/math.js';

globalThis.matchMedia=()=>({matches:false});
globalThis.location=new URL('http://localhost/?solo&season=winter');
const {terrain,ground,village,walk,meadowWorld}=await import('../src/meadow-world.js');
const {createCPUMeadow}=await import('../src/meadow-cpu.js');
const {page}=await import('../src/snow-store.js');
const player=()=>({x:0,y:0,z:8,yaw:Math.PI,speed:0,hop:0,ground:true,vy:0});
const work=q=>({q,n:q+9,s:q%720,t:12345});

test('new registrations cannot shift pages mid-walk, including after eviction',async()=>{
  let head=169;
  const calls=[],store=archive(async cursor=>{
    calls.push(cursor);
    const end=cursor??head,rows={};
    for(let q=end;q>0&&q>end-25;q--)rows[q]=work(q);
    return page(rows);
  });
  const ids=[];
  for(let i=0;i<8;i++){
    store.focus(i);
    const [a,b]=await Promise.all([store.get(i),store.get(i)]);
    assert.equal(a,b);assert.ok(store.pages.size<=4);
    for(const w of a.works){ids.push(w.item.q);assert.equal(district(w.z),i);assert.ok(Math.abs(w.x)>2);}
    head++;
  }
  assert.deepEqual(calls,[null,145,121,97,73,49,25,1]);
  assert.equal(store.count,8);assert.deepEqual(ids,Array.from({length:169},(_,i)=>169-i));
  store.focus(1);assert.equal((await store.get(1)).works[0].item.q,145);
  await assert.rejects(store.get(8),RangeError);
});

test('failed reads can retry; cached works are not treated as a complete online archive',async()=>{
  let calls=0;
  const store=archive(async()=>{
    if(++calls===1)throw Error('offline');
    return {items:[work(130)],offline:true};
  });
  await assert.rejects(store.get(0),/offline/);
  assert.equal((await store.get(0)).works.length,1);assert.equal(store.count,1);
  const empty=archive(async()=>page(null));assert.deepEqual((await empty.get(0)).works,[]);
});

test('offline retry restores older districts, then pins the online snapshot',async()=>{
  let online=false, requests=0;
  const store=archive(async cursor=>{
    requests++;
    if(!online)return {items:[work(2)],offline:true};
    const last=cursor??26;
    return page(Object.fromEntries(Array.from({length:Math.min(last,25)},(_,i)=>[last-i,work(last-i)])));
  });
  const cached=await store.get(0);
  assert.equal(store.count,1);assert.equal(cached.offline,true);
  online=true;
  assert.equal(await store.get(0),cached);
  const [a,b]=await Promise.all([store.get(0,true),store.get(0,true)]);
  assert.equal(a,b);assert.equal(a.offline,false);assert.equal(store.count,2);
  assert.equal(await store.get(0,true),a);assert.equal(requests,2);
  assert.deepEqual((await store.get(1)).works.map(w=>w.item.q),[2,1]);
});

test('terrain positions, normals and materials match exactly on both tile edges',()=>{
  for(const step of [2,3])for(const [x,z] of [[-2,-1],[0,0],[1,-42],[123456,-91826]]){
    const n=24/step, a=terrain(x,z,step),b=terrain(x+1,z,step),c=terrain(x,z+1,step);
    const sample=(m,i,j)=>{const k=10*(j*(n+1)+i);return [m.v[k+1],...m.v.slice(k+3,k+10)];};
    assert.equal(a.i.length,6*n*n);
    for(let i=0;i<=n;i++){
      assert.deepEqual(sample(a,n,i),sample(b,0,i));assert.deepEqual(sample(a,i,n),sample(c,i,0));
    }
  }
  assert.deepEqual(village(-122,8),village(-122,8));
  assert.notDeepEqual(village(0,0),village(7,0));
});

test('both model detail levels have finite vertices and valid triangles',()=>{
  for(const name of ['palace','arch','lodge','fir','festive','crystal','dais','lamp','gondola']){
    const full=meadowModel(name),lite=meadowModel(name,true);
    assert.ok(lite.count<=full.count);
    for(const m of [full,lite]){
      assert.ok(m.count>0&&m.v.every(Number.isFinite));assert.equal(m.i.length%3,0);
      assert.ok(m.i.every(i=>Number.isInteger(i)&&i>=0&&i<m.count));
    }
  }
});

test('close inspection swaps in a detailed snow body and reuses the wardrobe',async()=>{
  const {drawFigures}=await import('../src/snow-figures.js');
  const meshes=[];
  const R={gl:true,addDynamic(m,n){
    assert.ok(m.v.every(Number.isFinite)&&m.i.every(i=>Number.isInteger(i)&&i>=0&&i<m.count));
    const batch={arr:new Float32Array(n*8),count:0,triangles:m.i.length/3};
    meshes.push(batch);return batch;
  }};
  const item={style:[3,4,3,2,2],x:0,y:0,z:0};
  drawFigures(R,[item]);
  const size=meshes.length;
  drawFigures(R,[{...item,inspect:true}]);
  const old=meshes.find(m=>!m.count),detail=meshes[size];
  assert.ok(old&&detail.triangles>old.triangles&&detail.count===1);
  drawFigures(R,[item]);
  assert.equal(old.count,1);assert.equal(detail.count,0);assert.equal(meshes.length,size+1);
});

test('jump, collision and an unobstructed 11 km path without a world clamp',()=>{
  const p=player(),run={x:0,z:1,run:true};
  walk(p,{...run,jump:true},0,.05,[]);assert.ok(!p.ground&&p.y>0);
  for(let i=0;i<20;i++)walk(p,run,0,.05,[{x:0,z:3,r:1}]);
  assert.ok(p.ground&&p.z>=4.32);const z=p.z;
  for(let i=0;i<20000;i++)walk(p,run,0,.05,[]);
  assert.ok(Math.abs(p.z-z+11000)<.0001);assert.equal(p.y,0);
  assert.equal(district(8-500*SPAN),500);
});

test('stream releases distant meshes; positions stay camera-local far from spawn',()=>{
  const batches=new Set();let freed=0;
  const R={gl:true,addDynamic(m,n){const b={arr:new Float32Array(n*8),count:0};batches.add(b);return b;},
    release(b){assert.ok(batches.delete(b));freed++;}};
  const scene=meadowWorld(R,false,false,2), p=player(), works=stands(0,Array.from({length:24},()=>({style:[0,0,0,0,0]})));
  for(let i=0;i<12;i++){
    p.x=i*200013;p.z=8-i*409605;p.y=ground(p.x,p.z);
    const eye={x:p.x,y:p.y+2,z:p.z+6}, {origin}=scene.populate(p,eye,p,i,works,null);
    assert.ok(Math.hypot(origin[0]-p.x,origin[1]-p.z)<18);
    assert.ok(batches.size<190);
    for(const b of batches){
      assert.ok(b.count*8<=b.arr.length);
      for(let k=0;k<8*b.count;k+=8)assert.ok(Math.abs(b.arr[k])<200&&Math.abs(b.arr[k+2])<200);
    }
  }
  assert.ok(freed>1000);
});

test('software renderer draws real geometry and changes viewpoint without WebGL',()=>{
  let pixels;
  const ctx={createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData:m=>{pixels=m.data.slice();}};
  const R=createCPUMeadow({width:240,height:135,getContext:()=>ctx}),scene=meadowWorld(R,true,true,0),p=player();
  function render(z){
    const camera={x:0,y:2,z},target={x:0,y:1.4,z:8};
    const {origin,shadows}=scene.populate(p,camera,target,2,[],null);
    const vp=new Float32Array(16),proj=vp.slice(),view=vp.slice(),eye=[0,2,z];
    perspectiveRZ(proj,1.175,240/135,.08);lookAt(view,...eye,0,1.4,8);mul(vp,proj,view);
    R.render({vp,eye,origin,shadows});return pixels;
  }
  const a=render(14),b=render(2);
  assert.ok(new Set(new Uint32Array(a.buffer)).size>100);
  assert.ok(a.reduce((n,x,i)=>n+(x!==b[i]),0)>5000);R.dispose();
});

test('giants extend the snowfield without shifting earlier or evicted districts',async()=>{
  const head=122;
  const store=archive(async cursor=>{
    const rows={};
    for(let q=cursor??head;q>0&&q>(cursor??head)-25;q--){
      const code=q<=26?'00000000':q%3?'5a0b1e2a':'5a0b1e00';
      rows[code+q.toString(16).padStart(24,'0')]={q,n:q,t:100,s:12};
    }
    return page(rows);
  });
  const all=[];
  for(let i=0;i<store.count;i++){
    store.focus(i);const {works}=await store.get(i);
    assert.equal(store.at(8-SPAN*store.block(i)),i);
    for(const w of works){
      assert.equal(store.at(w.z),i);assert(Math.abs(w.x)>1.24*w.scale);
      for(const b of all)assert(Math.hypot(b.x-w.x,b.z-w.z)>=1.24*(b.scale+w.scale));
      all.push(w);
    }
  }
  assert.equal(all.length,head);assert.equal(all[0].scale,6.6);assert.equal(all.at(-1).scale,1);
  assert(store.block(1)>1);assert(!store.pages.has(1));
  store.focus(1);assert.deepEqual((await store.get(1)).works,all.slice(24,48));
});
