import test from 'node:test';
import assert from 'node:assert/strict';
import {lambMeshes,lambStep,lambEarPose,lambTilt} from '../src/lamb.js';
import {meadowAvatar} from '../src/meadow-avatar.js';

globalThis.location=new URL('http://localhost/?solo&season=winter');
const noop=()=>{};
globalThis.matchMedia=()=>({matches:false,addEventListener:noop});
globalThis.addEventListener=noop;
const legacyKey='rabbit-heaven-lamb-2027';
const storage=new Map([[legacyKey,'1'],['rabbit-heaven-look','128'],['rabbit-heaven-growth','10']]);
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

test('a new session starts as a rabbit even after a saved lamb or a reload while transformed',async ()=>{
  assert.equal(P.lamb,false);
  storage.delete(legacyKey);
  const session=await import('../src/player.js?another-session');
  session.changeCostume();
  assert.equal(session.P.lamb,true);
  assert.equal(storage.has(legacyKey),false);
  const reload=await import('../src/player.js?reload');
  assert.equal(reload.P.lamb,false);
  assert.equal(reload.LOOK,128);assert.equal(reload.P.level,10);
  session.changeCostume();
  assert.equal(storage.has(legacyKey),false);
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
  changeCostume();assert.equal(P.lamb,true);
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


test('아기 양 양쪽 각막과 짧은 주둥이는 원거리와 근거리에서 같은 위치에 놓인다',()=>{
  for(const detail of [false,true]){
    const {head:{v}}=lambMeshes(detail),eyes=[[],[]],nose=[];
    for(let k=0;k<v.length;k+=10){
      const [x,y,z]=v.slice(k,k+3);
      if(v[k+9]===17){
        assert(v[k+8]>=2 && v[k+8]<=4);
        eyes[Number(x>0)].push([Math.abs(x),y,z]);
      }
      if(v[k+9]===18)nose.push([x,y,z]);
    }
    const mean=(a,k)=>a.reduce((sum,p)=>sum+p[k],0)/a.length;
    for(const eye of eyes){
      assert(Math.abs(mean(eye,0)-.148)<1e-5);
      assert(Math.abs(mean(eye,1)-.045)<1e-5,'blink axis');
      assert(Math.max(...eye.map(p=>p[1]))>.105);
    }
    const tip=Math.max(...nose.map(p=>p[2]));
    assert(tip>.36 && tip<.4);
    assert(nose.every(p=>p[1]<-.04 && p[1]>-.159));
  }
});

test('고개를 기울여도 귀 뿌리의 간격과 높이가 머리 회전을 따른다',()=>{
  for(let i=0;i<64;i++){
    const t=i/5,listen=Math.max(0,Math.sin(t*1.13))**4;
    const ear=s=>({...lambEarPose(s,t,.32*Math.sin(t),.19*Math.cos(t),0,listen,0,0)});
    const a=ear(-1),b=ear(1);
    assert(Math.abs(Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z)-.626)<1e-6);
    assert(Math.abs(b.y-a.y-.626*Math.sin(lambTilt(t,listen)))<1e-6);
  }
});

test('costume follows the player, not the number, including Korean particles', async () => {
  const {nickText, playerName, withPlayer, subject}=await import('../src/names.js');
  assert.equal(nickText(0,true),'');
  assert.equal(playerName({nick:0,lamb:true}),'친구 양');
  for (const lamb of [false,true,false]) {
    const name=playerName({nick:27,lamb});
    assert.equal(name,lamb?'27번 양':'27번 토끼');
    assert.equal(withPlayer(name),lamb?'27번 양과':'27번 토끼와');
    assert.equal(subject(name),lamb?'27번 양이':'27번 토끼가');
  }
});

test('local and remote nameplates refresh when only the costume changes', async t => {
  const {createLabels,placeLabel,finishLabels}=await import('../src/names.js?costumes');
  const labels=[];
  const element=()=>({style:{},dataset:{},append(...children){this.children=children;},setAttribute(){}});
  const doc={createElement:element,head:{appendChild(){}},body:{appendChild:d=>labels.push(d)}};
  for(const [k,v] of Object.entries({document:doc,innerWidth:640,innerHeight:360})) {
    const desc=Object.getOwnPropertyDescriptor(globalThis,k);
    t.after(()=>{if(desc)Object.defineProperty(globalThis,k,desc);else delete globalThis[k];});
    globalThis[k]=v;
  }
  createLabels(2);
  const vp=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
  for(const lamb of [false,true,false]) {
    for(let i=0;i<2;i++)placeLabel(i,vp,0,0,0,27,0,0,0,0,0,'',3,i?!lamb:lamb);
    finishLabels(2);
    assert.deepEqual(labels.map(l=>l.children[1].textContent),lamb?['27번 양','27번 토끼']:['27번 토끼','27번 양']);
    assert.equal(labels[0].children[0].textContent,'👑 3');
  }
});
