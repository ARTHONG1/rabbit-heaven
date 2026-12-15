import test from 'node:test';
import assert from 'node:assert/strict';
import {packNick,waitKind,Search} from '../src/match.js';

test('baduk follows every legacy game and recruitment code without renumbering',()=>{
  const kinds = ['', 'omok','gugu','rps','point','memory','carrot'];
  for (const role of ['host','member']) for (let cap=3;cap<=8;cap++) {
    for (let n=1;n<=cap;n++) kinds.push(`${role}:${n}:${cap}`);
  }
  kinds.push('chess','baduk');
  for(const [i,kind] of kinds.entries()) {
    const n=packNick(9999999,kind);
    assert.equal(n, i*10000000 + 9999999);
    assert.equal(waitKind(n),kind);assert.equal(n%10000000,9999999);
  }
  assert.equal(waitKind(0xffffffff),'');
});
test('three-player ties, proximity delay, different choices, stale data and cooldown',()=>{
  const list=[4,2,1].map(id=>({alive:true,wait:'memory',tx:1,tz:0,seen:0,id}));
  const q=new Search('memory',0), pos={x:0,z:0}, cooldown=new Map();
  const seek=t=>q.focus(list,pos,cooldown,t)?.id;
  assert.equal(seek(0),undefined);assert.equal(seek(999),undefined);assert.equal(seek(1000),1);
  list[0].tx=0; assert.equal(seek(1100),undefined);assert.equal(seek(2100),4);
  cooldown.set(4,17100); list[2].wait='point';assert.equal(seek(2200),undefined);assert.equal(seek(3200),2);
  assert.equal(seek(4000),undefined);
  list[1].tx=4.6; for(const r of list)r.seen=15000;
  assert.equal(seek(16000),undefined);assert.equal(seek(17100),undefined);assert.equal(seek(18100),4);
  list[0].seen=179000;assert.equal(seek(180000),undefined);
});
