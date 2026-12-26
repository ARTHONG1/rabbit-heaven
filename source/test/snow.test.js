import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { page, encode, decode, inPlaza, HOURS, loadSnow, queueSnow, waiting, sendSnow } from '../src/snow-store.js';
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
test('3 hours is an exclusive plaza boundary, not an archive deadline',()=>{
  const t=Date.UTC(2026,11,26),data={first:{n:5,t,q:1,s:1},second:{n:5,t:t+1,q:2,s:1}};
  const rows=page(data).items;
  assert.equal(HOURS,10800000);
  assert.equal(rows.filter(a=>inPlaza(a,t+HOURS-1)).length,2);
  assert.deepEqual(rows.filter(a=>inPlaza(a,t+HOURS)).map(o=>o.id),['second']);
  assert.equal(rows.filter(a=>inPlaza(a,t+HOURS+1)).length,0);
  assert.deepEqual(page(data).items,rows);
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
