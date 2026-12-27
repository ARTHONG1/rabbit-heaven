import test from 'node:test';
import assert from 'node:assert/strict';
import {lambMeshes,lambStep} from '../src/lamb.js';
import {meadowAvatar} from '../src/meadow-avatar.js';

globalThis.location=new URL('http://localhost/?solo&season=winter');
const noop=()=>{};
globalThis.matchMedia=()=>({matches:false,addEventListener:noop});
globalThis.addEventListener=noop;
const storage=new Map([['rabbit-heaven-look','128'],['rabbit-heaven-growth','10']]);
globalThis.localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v))};
const {lambSeason}=await import('../src/season.js');
const {P,LOOK,initPlayer,poseRabbit,poseOne,setRabbitCount,changeCostume,CAM}=await import('../src/player.js');

test('New Year lasts past snow season, with KST boundary and preview overrides',()=>{
  const end=Date.UTC(2027,11,31,15);
  assert.equal(lambSeason('',Date.UTC(2026,11,27)),true);
  assert.equal(lambSeason('',end-1),true);
  assert.equal(lambSeason('',end),false);
  assert.equal(lambSeason('?season=winter',end),true);
  assert.equal(lambSeason('?season=off',end-1),false);
});

for(const detail of [false,true]) test(`lamb topology and normals, detail=${detail}`,()=>{
  const meshes=lambMeshes(detail);
  assert.deepEqual(meshes.head.v,lambMeshes(detail).head.v);
  for (const [part,m] of Object.entries(meshes)) {
    assert(m.v.every(Number.isFinite));
    assert(m.i.every(i=>Number.isInteger(i)&&i>=0&&i<m.count));
    assert(m.count<(detail?26000:3000));
    // A flipped surface can disappear on mobile. Fine fibres and poles have a zero dot.
    const v=m.v;
    for(let j=0;j<m.i.length;j+=3){
      const a=m.i[j]*10,b=m.i[j+1]*10,c=m.i[j+2]*10;
      let dot=0;
      for(let k=0;k<3;k++){
        const l=(k+1)%3,h=(k+2)%3;
        dot+=((v[b+l]-v[a+l])*(v[c+h]-v[a+h])-(v[b+h]-v[a+h])*(v[c+l]-v[a+l]))*(v[a+k+3]+v[b+k+3]+v[c+k+3]);
      }
      assert(dot>=-1e-9,part);
    }
  }
  const mats=new Set(meshes.head.v.filter((_,i)=>i%10===9));
  assert(mats.has(17)&&mats.has(46),'eyes and red fleece');
});

function renderer(){
  const batches=[];
  return {gl:true,quality:1,batches,addDynamic(mesh,n){
    const batch={arr:new Float32Array(n*8),count:0};batches.push(batch);return batch;
  }};
}
test('mixed herds share near limit, preserve identity and clear batches on switch and glass view',()=>{
  const R=renderer();initPlayer(R,{addEventListener:noop});
  assert.equal(LOOK,128); assert.equal(P.level,10); assert.equal(P.lamb,false);
  poseRabbit(0);setRabbitCount(1);assert.equal(R.lambs,undefined);
  changeCostume();assert.equal(storage.get('rabbit-heaven-lamb-2027'),'1');
  Object.assign(CAM,{x:0,y:1,z:0});
  poseRabbit(1);
  for(let i=1;i<=99;i++)poseOne(i,0,0,0,Math.PI,3,1,false,64,1,{id:i,ex:7,exAt:500,level:0,lamb:i%2===0});
  setRabbitCount(100);
  assert.deepEqual([...R.rabbits,...R.lambs].map(p=>p.head.count),[2,48,2,48]);
  for(const b of R.batches){assert(b.arr.every(Number.isFinite));assert(b.count*8<=b.arr.length);}
  const head=R.lambs[0].head;
  assert(Math.abs(head.arr[4]-6.6)<1e-5);
  poseRabbit(2,true);setRabbitCount(1);
  assert.deepEqual([...R.rabbits,...R.lambs].map(p=>p.ear.count),[0,0,2,0]);
  setRabbitCount(0);assert(R.batches.every(b=>!b.count));
  for(let i=0;i<9;i++){changeCostume();poseRabbit(3+i);setRabbitCount(1);}
  assert.equal(R.batches.length,20);assert.equal(R.bodies.length,4);
  assert.equal(P.lamb,false);assert.equal(head.count,0);assert.equal(R.rabbits[0].head.count,1);
  assert.equal(storage.get('rabbit-heaven-look'),'128');assert.equal(P.level,10);
});

test('meadow lamb has two drooping ears and no leftover rabbit scarf',()=>{
  const R=renderer(),pose=meadowAvatar(R,true,64,true);
  pose({x:0,y:0,z:0,yaw:0,speed:3,hop:1,ground:false},1);
  assert.deepEqual(R.batches.map(b=>b.count),[1,1,2,2,2]);
  const ear=R.batches[2].arr;
  assert(ear[0]<-.29&&ear[8]>.29);assert(R.batches.every(b=>b.arr.every(Number.isFinite)));
});


test('양의 대각선 발걸음과 발굽 접지, 점프할 때는 다리 접기',()=>{
  const {front,back}=lambMeshes(true);
  const sole=mesh=>{
    const points=[];
    for(let i=0;i<mesh.v.length;i+=10) if(mesh.v[i+1]<-.45) points.push([mesh.v[i+1],mesh.v[i+2]]);
    return points;
  };
  const feet=[sole(front),sole(back)];
  for(const run of [0,.42,1])for(let i=0;i<48;i++){
    const phase=i*Math.PI/24,bob=.029*run*Math.sin(2*phase);
    const a={...lambStep(-1,phase,run,true)},b=lambStep(1,phase,run,true);
    assert.equal(a.front,b.back);assert.equal(a.by,b.fy);
    for(const step of [a,b]){
      const height=(n,y,r)=>y+bob+Math.min(...feet[n].map(([h,z])=>h*Math.cos(r)-z*Math.sin(r)));
      const f=height(0,step.fy,step.front),h=height(1,step.by,step.back);
      assert(Math.min(f,h)>-.005 && Math.min(f,h)<.005,`support: ${f}, ${h}`);
    }
  }
  const jump=lambStep(-1,0,1,false);
  assert(jump.front<-.5&&jump.back>.5);
});
