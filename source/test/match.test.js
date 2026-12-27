import test from 'node:test';
import assert from 'node:assert/strict';
import {packNick,waitKind,Search,ticket,elapsed,bellGroups,groups} from '../src/match.js';

test('kingdom follows every legacy game and recruitment code without renumbering',()=>{
  const kinds = ['', 'omok','gugu','rps','point','memory','carrot'];
  for (const role of ['host','member']) for (let cap=3;cap<=8;cap++) {
    for (let n=1;n<=cap;n++) kinds.push(`${role}:${n}:${cap}`);
  }
  kinds.push('chess','baduk','kingdom');
  for(const [i,kind] of kinds.entries()) {
    const n=packNick(9999999,kind);
    assert.equal(n, i*10000000 + 9999999);
    assert.equal(waitKind(n),kind);assert.equal(n%10000000,9999999);
  }
  assert.equal(waitKind(0xffffffff),'');
});
const player = (id,order) => ({id,alive:true,wait:'memory',tx:100,tz:100,seen:0,ticket:{order,nonce:id,seen:0}});
test('each pair mutually selects the two earliest tickets, not the closest or smallest ids',()=>{
  const list=[player(1,3),player(10,2),player(30,1),player(2,3)];
  list[0].tx=list[0].tz=0;
  const target = me => {
    const q=new Search('memory',0), others=list.filter(p=>p.id!==me);
    assert.equal(q.focus(others,new Map(),0),null);
    return q.focus(others,new Map(),500)?.id;
  };
  assert.equal(target(30),10); assert.equal(target(10),30); assert.equal(target(1),30);
  assert.equal(ticket(list,500).order,4);
  list[1].wait=list[2].wait='';
  assert.equal(target(1),2); assert.equal(target(2),1);
});
test('expired, stale, incompatible and cooling peers cannot match; rejoining invalidates the offer',()=>{
  const q=new Search('memory',0), cooldown=new Map([[1,5000]]);
  const list=[1,2,3,4,5,6].map(id=>player(id,id));
  list[1].wait='point'; list[2].ticket=null; list[3].alive=false; list[4].ticket.seen=-5000;
  const seek=t=>q.focus(list,cooldown,t)?.id;
  assert.equal(seek(0),undefined); assert.equal(seek(500),6);
  q.offer={g:1};list[5].ticket.nonce++;assert.equal(seek(600),undefined);assert.equal(q.offer,null);
  assert.equal(seek(1100),6);assert.equal(seek(4000),undefined);
  list[0].seen=list[0].ticket.seen=179000;seek(179000);assert.equal(seek(180000),undefined);
  assert.equal(elapsed(12999),'00:12');assert.equal(elapsed(65000),'01:05');
});

for (const kind of ['omok','gugu','rps','point','memory','chess','baduk','kingdom','baseball','equation']) {
  test(`${kind}: existing and later applicants match while moving, not with a group`,()=>{
    const first = new Search(kind,0), second = new Search(kind,1000), cooldown = new Map();
    const a = {...player(1,1),wait:kind}, b = {...player(2,2),wait:kind};
    const group = {...player(3,1),wait:'host:1:3',tx:0,tz:0};
    assert.equal(first.focus([group],cooldown,0),null);
    assert.equal(first.focus([group],cooldown,900),null);
    first.focus([group,b],cooldown,1000);
    second.focus([group,a],cooldown,1000);
    a.tx=-30;b.tx=30;
    assert.equal(first.focus([group,b],cooldown,1500),b);
    assert.equal(second.focus([group,a],cooldown,1500),a);
  });
}

test('bell wait codes never open a carrot party or renumber a duel',()=>{
  for(const [code,g] of bellGroups){
    const packed=packNick(9999999,code);
    assert(packed>packNick(9999999,'kingdom'));assert.equal(waitKind(packed),code);
    assert(!groups.has(code));assert.equal(g.open,g.role==='host'&&g.n<4);
  }
  const bb = packNick(9999999,'baseball');
  assert(bb > packNick(9999999,'bell:member:4'));
  assert.equal(waitKind(bb),'baseball');
});
