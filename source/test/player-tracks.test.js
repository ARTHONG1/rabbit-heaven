import test from 'node:test';
import assert from 'node:assert/strict';

const noop=()=>{};
globalThis.location=new URL('http://localhost/?solo&season=winter');
globalThis.matchMedia=()=>({matches:false,addEventListener:noop});
globalThis.addEventListener=noop;
globalThis.localStorage={getItem:k=>k==='rabbit-heaven-look'?'64':null,setItem:noop};
const {P,CAM,initPlayer,poseRabbit,poseOne,setRabbitCount,updatePlayer,touch}=await import('../src/player.js');
const {trackSnow,winterFX}=await import('../src/winter-fx.js');
const {CUR}=await import('../src/realm.js');
const height=()=>2;
function setup(lamb=false,level=0) {
  const W=CUR.W={NAME:'heaven',onBridge:()=>-1,blocked:()=>false,OBSTACLES:[],height,groundY:height,
    FLOOR_Y:0,WATER_Y:0,ISLANDS:[],OBS:{x:0,y:0,z:0},PLAZA:{y:2}};
  const R={gl:true,quality:.8,realm:{W},addDynamic(mesh,n){return {mesh,arr:new Float32Array(n*8),count:0}}};
  Object.assign(P,{lamb,level,x:0,y:2,z:60,ry:Math.PI,hop:0,speed:0,ground:true,vy:0,travel:false});
  touch.z=0;
  initPlayer(R,{addEventListener:noop});
  return R;
}
function frame(R,time,dt=1/60) {
  updatePlayer(dt); poseRabbit(time); trackSnow(R,P,time); setRabbitCount(1);
  return R.pawPose;
}
// Decode the actual packed rotation and measure the lowest transformed vertex, not just the anchor.
function sole({mesh,arr},k) {
  const bits=new Uint32Array(arr.buffer)[k+7], angle=((bits&255)-128)*.01;
  let low=Infinity;
  const c=Math.cos(angle)*arr[k+5], s=Math.sin(angle)*arr[k+6];
  for(let j=0;j<mesh.v.length;j+=10) low=Math.min(low,mesh.v[j+1]*c-mesh.v[j+2]*s);
  return low+arr[k+1];
}
for(const lamb of [false,true]) test(`planted ${lamb?'hooves':'paws'} stay fixed and print at contact`,()=>{
  const R=setup(lamb);
  touch.z=1; P.speed=7.5;
  const last=[];
  let pairs=0,held=0;
  for(let i=0;i<60;i++) {
    const p=frame(R,i/30,1/30), parts=(lamb?R.lambs:R.rabbits)[0];
    const contacts=p.feet.filter(f=>f.strike);
    if(contacts.length) {
      assert.equal(contacts.length,2);
      const [a,b]=contacts.map(f=>p.feet.indexOf(f));
      assert(lamb ? a+b===3 : a%2===0 && b===a+1);
      const t=R.realm.tracks;
      for(const f of contacts) assert([pairs*16,pairs*16+8].some(k=>
        Math.abs(f.x-t.data[k])<1e-5 && Math.abs(f.z-t.data[k+2])<1e-5));
      assert.equal(t.index,++pairs);
    }
    p.feet.forEach((f,n)=>{
      if(f.planted) {
        const low=sole(n>=2?parts.back:parts.front,(n&1)*8);
        assert(Math.abs(low-2)<.016,`sole ${n} at ${low}`);
        if(last[n]?.planted){assert.equal(f.z,last[n].z);held++;}
      }
      last[n]={...f};
    });
  }
  assert(pairs>=11 && held>=20);
  const phase=P.hop;
  CUR.W.blocked=()=>true;
  for(let i=0;i<18;i++) frame(R,2+i/30,1/30);
  assert.equal(P.hop,phase); assert.equal(R.realm.tracks.index,pairs);
  frame(R,10); assert.equal(R.snowMarks.count,4,'old tracks expired');
});

test('slope contacts and a full GL track ring fit one shared batch',()=>{
  const R=setup(), W=R.realm.W;
  W.height=W.groundY=(x,z)=>2+.09*x+.11*(z-60);
  R.quality=1;
  const p=frame(R,0), d=R.snowMarks;
  for(const f of p.feet) {
    assert.equal(f.y,W.height(f.x,f.z));
    const bits=new Uint32Array(new Float32Array([f.tilt]).buffer)[0];
    assert.notEqual(bits&255,128); assert.notEqual((bits>>8)&511,256);
  }
  const t=R.realm.tracks;
  t.born.fill(0);
  for(let k=0;k<t.data.length;k+=8) t.data.set(d.arr.subarray(0,8),k);
  frame(R,.02);
  for(let i=1;i<=8;i++) {
    const actor={lamb:i%2===1,id:i,level:0};
    poseOne(i,CAM.x,W.height(CAM.x,CAM.z),CAM.z,0,0,0,true,64,.02,actor);
  }
  setRabbitCount(9);
  assert.equal(d.count,48+4*4); assert.equal(d.arr.length,d.count*8);
  frame(R,8); assert.equal(d.count,4);
});

test('idle, jump, recovery, scale, photo and tier changes',()=>{
  const R=setup(); frame(R,0);
  const feet=R.rabbits[0].back.arr.slice(), chest=R.rabbits[0].body.arr;
  const sy=chest[5], width=R.snowMarks.arr[4];
  frame(R,.2); assert.notEqual(sy,chest[5]); assert.deepEqual(feet,R.rabbits[0].back.arr);
  P.level=10; frame(R,.22); assert(Math.abs(R.snowMarks.arr[4]-width*6)<1e-6);
  touch.tap=true; frame(R,.24); assert(R.snowMarks.arr[4]<width*6);
  for(let i=1;i<=50;i++) {
    const p=frame(R,.24+i/60);
    if(!P.ground) {
      assert.equal(R.realm.tracks.index,0);
      if(P.y>5) assert.equal(R.snowMarks.count,0);
    } else if(p.landed) {
      assert(chest[5]<5.6); assert.equal(R.realm.tracks.index,2);
    }
  }
  assert(P.ground && chest[5]>5.8); assert.equal(R.realm.tracks.index,2);
  poseRabbit(1.1,true); trackSnow(R,P,1.1); assert.equal(R.snowMarks.count,0);
  R.quality=.55; frame(R,1.2); assert.equal(R.snowMarks.count,0);
  R.quality=1; frame(R,1.3); setRabbitCount(0); assert.equal(R.snowMarks.count,0);
  CUR.W.NAME='hell'; frame(R,1.4); assert.equal(R.snowMarks.count,0);
});

test('WebGPU reuses the reserved pair slots, excluding bridges and travel',async()=>{
  const {initGPU}=await import('../src/gpu.js');
  const writes=[], device={lost:new Promise(noop),addEventListener:noop,
    queue:{writeBuffer:(_,offset,data)=>writes.push({offset,data:data.slice()})}};
  const adapter={features:new Set(),limits:{},requestDevice:async()=>device};
  Object.defineProperty(globalThis,'navigator',{value:{gpu:{requestAdapter:async()=>adapter,getPreferredCanvasFormat:noop}},configurable:true});
  await initGPU({getContext:()=>({configure:noop})});
  const R=setup(false,2), K=R.realm, inst=new Array(16).fill(0);
  winterFX(K,inst,[],noop);
  const sink={gl:false,quality:1,realm:K};
  touch.z=1;
  for(let i=0;i<210;i++) {
    K.W.onBridge=()=>i<40?0:-1;
    P.travel=i>=40 && i<80;
    updatePlayer(1/30); poseRabbit(i/30); sink.pawPose=R.pawPose;
    trackSnow(sink,P,i/30);
    if(i<80) assert.equal(writes.length,0);
  }
  assert(writes.length>24);
  writes.forEach(({offset,data},i)=>{
    assert.equal(offset,K.tracks.offset+i%24*64); assert(offset+64<=inst.length*4);
    assert.equal(data[3],8); assert.equal(data[11],8); assert.equal(data[4],data[12]);
    assert(Math.hypot(data[5],data[6])>1.7); assert(data.every(Number.isFinite));
  });
});
