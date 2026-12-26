import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { page, encode, decode, inPlaza, PLAZA_MS, plazaDisplay, loadSnow, queueSnow, waiting, sendSnow } from '../src/snow-store.js';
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
  const made=queueSnow(9,decode(555));
  await assert.rejects(sendSnow());assert.equal(waiting(),1);
  online=true;assert.equal((await sendSnow()).id,made.id);assert.equal(waiting(),0);
  const fresh=await loadSnow();online=false;const cached=await loadSnow();
  assert(cached.offline);assert.deepEqual(cached.items,fresh.items);await assert.rejects(loadSnow(20));
});
test('archive is authenticated and append only; list size is bounded; unknown fields are forbidden',()=>{
  const {snowmen,snowHead,snowStamp}=JSON.parse(readFileSync(new URL('../../database.rules.json',import.meta.url))).rules.$scope;
  assert.match(snowmen['.read'],/limitToLast <= 25/);assert.match(snowmen.$id['.write'],/!data.exists\(\)/);
  assert.equal(snowmen.$id.$other['.validate'],false);assert.match(snowmen.$id.s['.validate'],/< 720/);
  for(const path of [snowHead,snowStamp.$uid,snowmen.$id])assert.match(path['.write'],/anonymous/);
});
