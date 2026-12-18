import test from 'node:test';
import assert from 'node:assert/strict';
import {setSchool,school,loadRanking,standings,prepareRank,reportWin} from '../src/ranking.js';
import {schools} from '../src/schools.js';
const [a,b,c] = schools.slice(0,3).map(s=>s.id);
test('shared ranks only show verified school IDs and positive wins',()=>{
  const scores = {['s'+a]:8,['s'+b]:8,['s'+c]:3, other:40, s0:9, losses:8};
  const rows=standings(scores);
  assert.deepEqual(rows.map(x=>[x.rank,x.wins]),[[1,8],[1,8],[3,3]]);
  assert.deepEqual(standings(null),[]);
  assert.deepEqual(standings({['s'+b]:-1,['s'+a]:1.5}),[]);
});
test('private and same school have no Firebase traffic',async t=>{
  const fetch=t.mock.method(globalThis,'fetch',async()=>{throw Error('network');});
  setSchool(0,true); assert.equal(school.public,false);
  setSchool(a,false); assert.equal(await prepareRank(),'');
  setSchool(a,true);assert.equal(await reportWin({mySchool:a,opSchool:a,op:'other',me:'one',win:true}),false);
  assert.equal(fetch.mock.callCount(),0);
});
test('on demand only, shared in-flight request, 5 minute cache, stale fallback and retry cooldown',async t=>{
  let now = Date.now();t.mock.method(Date,'now',()=>now);
  const fetch=t.mock.method(globalThis,'fetch',async()=>({ok:true,json:async()=>({['s'+a]:2})}));
  const views=await Promise.all([loadRanking(),loadRanking()]);assert.equal(views[0].rows[0].wins,2);
  now+=299999;await loadRanking();assert.equal(fetch.mock.callCount(),1);
  fetch.mock.mockImplementation(async()=>({ok:false}));now+=2;
  assert.equal((await loadRanking()).stale,true);await loadRanking();assert.equal(fetch.mock.callCount(),2);
});
test('chess and baduk accept a confirmed inter-school ticket only once',async t=>{
  const me='a'.repeat(28), op='b'.repeat(28);
  let expected=op;
  setSchool(a,true);
  const fetch=t.mock.method(globalThis,'fetch',async (_url,request)=>{
    if(request.method==='PATCH') {
      const ticket=JSON.parse(request.body)['tickets/'+expected];
      assert.equal(ticket.by,me); assert.equal(ticket.s,'s'+b); assert.equal(ticket.o,'s'+a);
    }
    return {ok:true,json:async()=>({localId:me,idToken:'test',refreshToken:'refresh',expiresIn:'3600'})};
  });
  assert.equal(await prepareRank(),me);
  const match={match:crypto.randomUUID(),mySchool:a,opSchool:b,kind:'chess',op,me,win:false,reason:'mate'};
  for (const reason of ['time','idle','resign','repetition',undefined]) {
    assert.equal(await reportWin({...match,reason}),false);
  }
  assert.equal(await reportWin(match),true);
  assert.equal(await reportWin(match),false);
  assert.equal(fetch.mock.callCount(),2);
  const go={...match,op:'c'.repeat(28),kind:'baduk',match:crypto.randomUUID()};
  expected=go.op;
  for (const reason of ['time','idle','empty','resign',undefined,'mate']) {
    assert.equal(await reportWin({...go,reason}),false);
  }
  assert.equal(await reportWin({...go,reason:'score'}),true);
  assert.equal(await reportWin({...go,reason:'score'}),false);
  assert.equal(fetch.mock.callCount(),3);
  const kingdom={...match,op:'d'.repeat(28),kind:'kingdom',match:crypto.randomUUID()};
  expected=kingdom.op;
  for (const reason of ['time','idle','empty','resign',undefined,'score','mate']) {
    assert.equal(await reportWin({...kingdom,reason}),false);
  }
  assert.equal(await reportWin({...kingdom,reason:'capture'}),true);
  assert.equal(await reportWin({...kingdom,reason:'capture'}),false);
  assert.equal(fetch.mock.callCount(),4);
  const baseball={...match,op:'e'.repeat(28),kind:'baseball',match:crypto.randomUUID()};
  expected=baseball.op;
  for (const reason of ['forfeit','idle','resign','draw_hr','draw_9','void',undefined]) {
    assert.equal(await reportWin({...baseball,reason}),false);
  }
  assert.equal(await reportWin({...baseball,reason:'homerun'}),true);
  assert.equal(await reportWin({...baseball,reason:'homerun'}),false);
  assert.equal(fetch.mock.callCount(),5);
  setSchool(0,false);
});
