import test from 'node:test';
import assert from 'node:assert/strict';
import {applyResult, loadLevel, multiplier, rabbitScale, validLevel} from '../src/growth.js';

test('ten additive steps, cap without banked wins, neutral draws and reversible losses', () => {
  const p = {level:0};
  for (let n=0;n<=10;n++) {
    assert.equal(p.level,n);
    assert.equal(multiplier(n),(10+n)/10);
    for (const look of [0,64,191]) assert.equal(rabbitScale(look,n),rabbitScale(look,0)*multiplier(n));
    applyResult(p,true);
  }
  assert.equal(p.level,10);
  applyResult(p,false);
  applyResult(p,null);
  applyResult(p,undefined);
  assert.equal(p.level,9);
  for(let i=0;i<12;i++) applyResult(p,false);
  assert.equal(p.level,0);
});

test('invalid levels cannot change scale; optional storage survives reload and fails safely', t => {
  let saved;
  const original = Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  t.after(()=>{ if(original) Object.defineProperty(globalThis,'localStorage',original); else delete globalThis.localStorage; });
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>saved,setItem:(_,v)=>{saved=v;}}});
  for (const value of [-1,1.5,11,255,Infinity,NaN]) {
    assert.equal(validLevel(value),false);
    saved=String(value); assert.equal(loadLevel(),0);
  }
  const p={level:9}; applyResult(p,true); assert.equal(loadLevel(),10);
  Object.defineProperty(globalThis,'localStorage',{get(){ throw Error('blocked'); }});
  assert.equal(loadLevel(),0); applyResult(p,false); assert.equal(p.level,9);
});
