import test from 'node:test';
import assert from 'node:assert/strict';
import {applyResult, hopRate, RUN_SPEED, MAX_SPEED, loadLevel, multiplier, rabbitScale, validLevel} from '../src/growth.js';

test('ten additive steps with a cap and neutral draws', () => {
  const p = {level:0};
  for (let n=0;n<=10;n++) {
    assert.equal(p.level,n);
    assert.equal(multiplier(n),(2+n)/2);
    assert.equal(hopRate(RUN_SPEED*multiplier(n),n),hopRate(RUN_SPEED,0));
    for (const look of [0,64,191]) assert.equal(rabbitScale(look,n),rabbitScale(look,0)*multiplier(n));
    applyResult(p,true);
  }
  assert.equal(MAX_SPEED,45);
  assert.equal(p.level,10);
  applyResult(p,null);
  applyResult(p,undefined);
  assert.equal(p.level,10);
});

test('one loss clears every streak and the next win starts at one', () => {
  for (let level=0;level<=10;level++) {
    const p={level};
    applyResult(p,false);
    assert.equal(p.level,0);
    assert.equal(multiplier(p.level),1);
    applyResult(p,true);
    assert.equal(p.level,1);
  }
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
  applyResult(p,false); assert.equal(loadLevel(),0);
  applyResult(p,true); assert.equal(loadLevel(),1);
  Object.defineProperty(globalThis,'localStorage',{get(){ throw Error('blocked'); }});
  assert.equal(loadLevel(),0); applyResult(p,false); assert.equal(p.level,0);
});

test('max sprint moves 2.25m per slow frame without skipping a small obstacle', async t => {
  const globals = {location:{hostname:'localhost',search:'?solo'}, matchMedia:()=>({matches:false})};
  for (const [key,value] of Object.entries(globals)) {
    const original = Object.getOwnPropertyDescriptor(globalThis,key);
    t.after(()=>{ if(original) Object.defineProperty(globalThis,key,original); else delete globalThis[key]; });
    Object.defineProperty(globalThis,key,{value,configurable:true});
  }
  const {P,touch,updatePlayer} = await import('../src/player.js');
  const {CUR} = await import('../src/realm.js');
  const world = CUR.W;
  t.after(()=>{ CUR.W=world; });
  CUR.W={groundY:()=>0, FLOOR_Y:0, onBridge:()=>-1, blocked:()=>false, OBSTACLES:[]};
  Object.assign(P,{level:10,speed:45,x:0,y:0,z:0,ry:Math.PI});
  touch.z=1;
  updatePlayer(.05);
  assert.equal(P.z,-2.25);
  P.z=0;
  CUR.W.OBSTACLES.push([0,-1,.1]);
  updatePlayer(.05);
  assert.ok(Math.abs(P.z+.45)<1e-6);
});
