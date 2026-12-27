import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { page, encode, decode, inPlaza, PLAZA_MS, snowScale, plazaSpots, plazaDisplay, loadSnow, queueSnow, waiting, sendSnow } from '../src/snow-store.js';
globalThis.matchMedia=()=>({matches:false}); const { drawFigures }=await import('../src/snow-figures.js');

test('720 distinct decorations survive storage and use a bounded pool',()=>{
  const batch=[];
  const R={gl:true,addDynamic(m,n){assert(m.i.length>0);const b={arr:new Float32Array(n*8),count:0}; batch.push(b);return b;}};
  const all=new Set();
  for(let s=0;s<720;s++) {
    const style=decode(s);
    assert.equal(encode(style),s);all.add(style.join(''));
    drawFigures(R,[{x:0,y:1,z:2,style,wave:true}],s);
  }
  assert.equal(all.size,720);
  drawFigures(R,Array(32).fill({x:0,y:0,z:0,style:decode(719)}));
  assert(batch.length<=21 && batch.every(d=>d.count*8<=d.arr.length && d.arr.every(Number.isFinite)));
  drawFigures(R,[]);assert(batch.every(d=>!d.count));
  assert.throws(()=>decode(720));assert.throws(()=>encode([3,5,3,2,2]));
});
test('10 minutes is an exclusive plaza boundary, not an archive deadline',()=>{
  const t=Date.UTC(2026,11,26),data={first:{n:5,t,q:1,s:1},second:{n:5,t:t+1,q:2,s:1}};
  const rows=page(data).items;
  assert.equal(PLAZA_MS,600000);
  assert.equal(rows.filter(a=>inPlaza(a,t+PLAZA_MS-1)).length,2);
  assert.deepEqual(rows.filter(a=>inPlaza(a,t+PLAZA_MS)).map(o=>o.id),['second']);
  assert.equal(rows.filter(a=>inPlaza(a,t+PLAZA_MS+1)).length,0);
  assert.deepEqual(page(data).items,rows);
});
test('one active work per rabbit across pages, timestamp ties, rotations and retries',()=>{
  const t=1e9, plaza=plazaDisplay();
  const data=Array.from({length:53},(_,i)=>['id'+i,{n:i%26+1,q:i+1,t,s:i}]);
  const read=end=>page(Object.fromEntries(data.slice(0,end).slice(-25)));
  plaza.receive(read(53),t);
  assert.equal(plaza.cursor,29);
  plaza.receive(read(29),t);assert.equal(plaza.cursor,5);
  plaza.restart();plaza.receive(read(53),t);assert.equal(plaza.cursor,29);
  plaza.receive(read(29),t);plaza.receive(read(5),t);
  const all=[...plaza.visible(t),...plaza.visible(t,true)];
  assert.equal(plaza.cursor,null);assert.equal(new Set(all.map(a=>a.n)).size,26);
  assert.deepEqual(all.map(a=>a.q),Array.from({length:26},(_,i)=>53-i));
  const newest={id:'new',q:54,n:1,t:t+300000,style:decode(710)};
  plaza.publish(newest,newest.t);plaza.receive(read(53),newest.t);
  assert.equal(plaza.visible(newest.t)[0],newest);assert.equal(plaza.cursor,null);
  assert.deepEqual(plaza.visible(t+600000),[newest]);
  assert.deepEqual(plaza.visible(t+900000),[]);
  assert.equal(read(53).items[0].q,53);
});
test('duplicate-only pages and offline reads do not lose distinct older rabbits',()=>{
  const p=plazaDisplay(), t=1e9;
  const batch=Array.from({length:25},(_,i)=>['id'+i,{n:9,q:i+2,t,s:i}]);
  const r=page(Object.fromEntries(batch));
  p.receive({...r,offline:true},t);p.receive(r,t);assert.equal(p.cursor,2);
  p.receive(page({a:{n:9,q:2,t,s:0},b:{n:7,q:1,t:t-20,s:1}}),t);
  assert.deepEqual(p.visible(t).map(a=>a.q),[26,1]);
  assert.deepEqual(p.visible(t+PLAZA_MS-10).map(a=>a.q),[26]);
});
test('same timestamp, newest insertion between pages: all older works exactly once',()=>{
  const list=Array.from({length:73},(_,i)=>['x'+i,{n:1,t:123,q:i+1,s:i}]);
  let end=73;const seen=[];
  do {
    const result=page(Object.fromEntries(list.filter(([,r])=>r.q<=end).slice(-25).reverse()));
    seen.push(...result.items.map(o=>o.q));end=result.next;
    list.push(['new',{n:1,t:124,q:74,s:1}]);
  }while(end);
  assert.deepEqual(seen,Array.from({length:73},(_,i)=>73-i));
});
test('a lost response retries the same ID; offline archive exposes only cached rows',async t=>{
  const memory=new Map(),old=globalThis.localStorage;
  globalThis.localStorage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)};
  t.after(()=>{globalThis.localStorage=old;});
  let online=true,first=true,id,row;
  t.mock.method(globalThis,'fetch',async(url,opts)=>{
    if(!online)throw Error('offline');
    if(url.includes('signUp'))return Response.json({localId:'example',idToken:'token',expiresIn:3600});
    if(url.includes('snowHead.json'))return Response.json(row?{id,q:1}:null);
    if(opts.method==='PATCH') {
      const data=JSON.parse(opts.body);
      if(first){first=false;id=data.snowHead.id;row={...data['snowmen/'+id],t:10000};online=false;throw Error('lost');}
      assert.equal(data.snowHead.id,id);return new Response(null,{status:401});
    }
    if(url.endsWith('/'+id+'.json'))return Response.json(row);
    assert.equal(new URL(url).searchParams.get('limitToLast'),'25');
    return Response.json({[id]:row});
  });
  const made=queueSnow(9,decode(555),128,10);
  await assert.rejects(sendSnow());assert.equal(waiting(),1);
  online=true;assert.equal((await sendSnow()).id,made.id);assert.equal(waiting(),0);
  const fresh=await loadSnow();online=false;const cached=await loadSnow();
  assert(cached.offline);assert.deepEqual(cached.items,fresh.items);await assert.rejects(loadSnow(20));
  assert.equal(snowScale(cached.items[0].id),6.6);assert.equal(cached.items[0].n,9);
});
test('a first visit and concurrent snowman completion share one rabbit number',async t=>{
  let calls=0;
  t.mock.method(globalThis,'fetch',async()=>Response.json({value:++calls}));
  const {ensureNick,NICK}=await import('../src/names.js?first-visit');
  assert.deepEqual(await Promise.all([ensureNick(),ensureNick()]),[1,1]);
  assert.equal(NICK.code,1);assert.equal(calls,1);
});

test('reload sends valid pending works in creation order and recovers a partial cache',async t=>{
  const {databaseURL}=await import('../src/ranking.js');
  const prefix='rabbit-snow-'+databaseURL.split('/').pop()+'-', queue=prefix+'waiting-';
  const disk={},old=globalThis.localStorage;
  globalThis.localStorage=Object.assign(disk,{
    getItem:key=>disk[key]??null,setItem:(key,value)=>{disk[key]=value;},removeItem:key=>{delete disk[key];}
  });
  t.after(()=>{globalThis.localStorage=old;});
  const row=(c,time,style)=>({id:c.repeat(32),t:time,n:41,style});
  const a=row('a',1200,decode(50)),b=row('b',1500,decode(232)),broken=row('c',1000,[9]);
  for(const item of [broken,b,a])disk[queue+item.id]=JSON.stringify(item);
  disk[prefix+'last']=JSON.stringify(broken);
  disk[prefix+'recent']=JSON.stringify([null,broken,{...a,q:1}]);
  const store=await import('../src/snow-store.js?reload');
  assert.equal(store.waiting(),2);assert.equal(store.lastSnow(),null);
  let q=1,mode='offline';
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    if(url.includes('signUp'))return Response.json({localId:'fixture',idToken:'fixture',expiresIn:3600});
    if(url.includes('snowHead.json'))return Response.json({q});
    if(options.method==='PATCH'){
      const data=JSON.parse(options.body),key='snowmen/'+data.snowHead.id;
      data[key].t=3000+(++q);return Response.json(data);
    }
    if(mode==='stale')return Response.json({x:{q:1,n:41,t:1200,s:50}});
    throw Error('offline');
  });
  assert.deepEqual((await store.loadSnow()).items,[{...a,q:1}]);
  assert.equal((await store.sendSnow()).id,a.id);assert.equal((await store.sendSnow()).id,b.id);
  mode='stale';await store.loadSnow();mode='offline';
  const recent=await store.loadSnow();
  assert.deepEqual(recent.items.map(item=>item.q),[3,2,1]);
  const plaza=plazaDisplay();plaza.receive(recent,3200);
  assert.deepEqual(plaza.visible(3200).map(item=>item.id),[b.id]);
  t.mock.method(Date,'now',()=>4000);
  const first=store.queueSnow(41,a.style),second=store.queueSnow(41,b.style);
  assert.ok(second.t>first.t);
});

test('archive is authenticated and append only; list size is bounded; unknown fields are forbidden',()=>{
  const {snowmen,snowHead,snowStamp}=JSON.parse(readFileSync(new URL('../../database.rules.json',import.meta.url))).rules.$scope;
  assert.match(snowmen['.read'],/limitToLast <= 25/);assert.match(snowmen.$id['.write'],/!data.exists\(\)/);
  assert.equal(snowmen.$id.$other['.validate'],false);assert.match(snowmen.$id.s['.validate'],/< 720/);
  for(const path of [snowHead,snowStamp.$uid,snowmen.$id])assert.match(path['.write'],/anonymous/);
});

test('the maker’s build and winning streak are frozen in a compatible work ID',async()=>{
  const {queueSnow}=await import('../src/snow-store.js?sizes');
  const ids=new Set();
  for(const look of [0,63,64,127,128,191])for(let level=0;level<=10;level++){
    const {id}=queueSnow(42,decode(719),look,level);
    assert.match(id,/^[a-f0-9]{32}$/);ids.add(id);
    const {items}=page({[id]:{n:42,s:719,q:1,t:100}});
    assert.equal(snowScale(items[0].id),(9+(look>>6))*(2+level)/20);
    assert.equal(encode(items[0].style),719);
  }
  assert.equal(ids.size,66);
  for(const id of [undefined,'a'.repeat(32),'5a0b1e2a','5a0b1e2b'+'0'.repeat(24),'5a0b1e30'+'0'.repeat(24)])assert.equal(snowScale(id),1);
  assert.throws(()=>queueSnow(42,decode(1),192,0),RangeError);
  assert.throws(()=>queueSnow(42,decode(1),64,11),RangeError);
});

test('plaza rotates mixed-size groups without collisions, duplicates or expired works',()=>{
  const rows=Array.from({length:120},(_,i)=>({id:'5a0b1e'+['2a','00','14','10','2a'][i%5]+i.toString(16).padStart(24,'0'),q:120-i,n:i+1,t:100}));
  const groups=plazaSpots(rows),plaza=plazaDisplay();
  plaza.receive({items:rows,next:null},100);
  assert.deepEqual(groups.flat().map(a=>a.row),rows);
  for(const [i,g] of groups.entries()){
    assert(g.length<=24);assert.deepEqual(plaza.visible(100,!!i,true),g);
    for(const a of g){
      assert(Math.hypot(a.x-9,a.z-15)>1.78+.8*a.scale);
      for(const b of g)if(a!==b)assert(Math.hypot(a.x-b.x,a.z-b.z)>=1.24*(a.scale+b.scale));
    }
  }
  assert.deepEqual(plaza.visible(100+PLAZA_MS),[]);
});

test('number pins follow yaw and scale with bounded near and far digit pools',()=>{
  const batches=[];
  const R={gl:true,addDynamic(m,n){const b={arr:new Float32Array(n*8),count:0};batches.push(b);return b;}};
  const obj={x:2,y:1,z:3,scale:6.6,yaw:Math.PI/2,style:decode(718),n:9999999};
  drawFigures(R,Array.from({length:32},(_,i)=>({...obj,far:!!(i%2)})));
  const [pin,digits]=batches;
  assert.equal(pin.count,32);assert.equal(digits.count,224);
  assert(Math.abs(pin.arr[0]-(2+.763*6.6))<1e-5);assert(Math.abs(pin.arr[1]-(1+.58*6.6))<1e-5);
  assert(batches.every(b=>b.count*8<=b.arr.length&&b.arr.every(Number.isFinite)));
  drawFigures(R,[{...obj,n:1},{...obj,n:197,far:true},{...obj,n:0}]);
  assert.equal(pin.count,2);assert.equal(batches.filter(b=>b.arr.length===224*8).reduce((s,b)=>s+b.count,0),4);
  drawFigures(R,[]);assert(batches.every(b=>!b.count));
});

test('snowmen remember the maker costume without changing size or the one-per-number limit',async()=>{
  const {queueSnow,snowLamb}=await import('../src/snow-store.js?costume');
  const old=queueSnow(42,decode(1),128,10), lamb=queueSnow(42,decode(1),128,10,true);
  const {items}=page({[old.id]:{n:42,s:1,q:1,t:100},[lamb.id]:{n:42,s:1,q:2,t:110}});
  assert.deepEqual(items.map(row=>snowLamb(row.id)),[true,false]);
  assert.deepEqual(items.map(row=>snowScale(row.id)),[6.6,6.6]);
  assert.equal(snowLamb('5a0b1f2a'),false);
  const display=plazaDisplay();display.receive({items,next:null},120);
  assert.deepEqual(display.visible(120),[items[0]]);
});
