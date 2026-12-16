import test from 'node:test';import assert from 'node:assert/strict';import {Match} from '../src/bell/game.mjs';import {pairs} from '../src/bell/deck.mjs';
test('opening, lockout and independent scoring',()=>{
 const g=new Match(()=>.5);assert.equal(g.tick(60000),undefined);
 for(const p of [[1],[0,0],[1,5]])assert.equal(g.ring(0,p,60000,0),undefined);
 assert.equal(g.ring(0,[0,1],60000,0).type,'miss');assert.equal(g.scores[0],0);
 assert(!g.ready(0,61999));assert(g.ready(0,62000));assert(g.ready(2,60001));
 const old=[...g.cards];assert.equal(g.ring(1,[2,0],60001,0).type,'hit');assert(!g.ring(0,[2,0],62000,0));
 assert.equal(g.tick(61051).replace.length,2);assert(!g.ready(0,61051));assert.equal(g.cards[1],old[1]);assert.equal(g.cards[3],old[3]);assert(!g.ring(0,[0,1],62001,0));
});
test('every valid pair works, only one winner',()=>{
 for(const values of [[1,1,1,8],[9,8,8,9],[2,2,2,2]])for(const p of pairs(values.map(value=>({value})))){
  const g=new Match();g.cards=values.map(value=>({value}));g.scores[0]=14;assert(g.ring(0,p,1,0).final);assert(!g.ring(1,p,1,0));assert.equal(g.tick(1070).type,'finish');assert.deepEqual(g.scores,[15,0,0,0]);
 }
});
test('one card timeout, opponent scores',()=>{
 const g=new Match(()=>0);g.ring(0,[0,2],100,0);g.tick(1200);const old=[...g.cards];assert.equal(g.tick(7200).replace.length,1);assert.equal(g.cards.filter((x,i)=>old[i]===x).length,3);assert.equal(g.tick(10700).player,1);
});
