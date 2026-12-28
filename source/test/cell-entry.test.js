import test from 'node:test';
import assert from 'node:assert/strict';
import {CellEntry} from '../src/cell-entry.js';
import {validDigits,PRESETS} from '../src/baseball-rules.js';
import {checkSecret} from '../src/equation-rules.js';

test('baseball: every length accepts the last digit first, including zero, without a premature submit',()=>{
  for(const p of Object.values(PRESETS)) {
    const e=new CellEntry(p.digits);
    e.select(p.digits-1);e.put(p.pool[0]);
    assert.equal(e.empty,false);assert.equal(e.cursor,0);
    assert.equal(validDigits(e.cells,p),false);
    for(const d of p.pool.slice(1,p.digits)) e.put(d);
    assert.ok(e.full && validDigits(e.cells,p));assert.equal(e.put(9),false);
    e.select(0);e.put(p.pool.at(-1));assert.equal(e.cells.at(-1),p.pool[0]);
    assert.ok(validDigits(e.cells,p));e.reset();assert.ok(e.empty);
  }
});
test('select, replace and erase leave neighbors unchanged, even after selecting an empty cell',()=>{
  const e=new CellEntry(4);e.reset([1,2,3,4]);e.select(1);e.put(9);
  assert.deepEqual(e.cells,[1,9,3,4]);e.erase();e.select(1);assert.equal(e.erase(),false);
  assert.deepEqual(e.cells,[1,'',3,4]);e.move(-1);e.move(-1);assert.equal(e.cursor,3);
  e.erase(false);assert.deepEqual(e.cells,[1,'',3,'']);
});
test('equation: enter equals first and skip preset symbols in both directions',()=>{
  const e=new CellEntry(9);e.reset(['','','×','','','','','','']);e.select(5);
  for(const c of '=1561213') e.put(c);
  assert.equal(e.cells.join(''),'12×13=156');assert.ok(!checkSecret(e.cells.join('')));
  while(e.erase()) {} assert.deepEqual(e.cells,['','','×','','','','','','']);
});
test('new selection separates backspace from the previous run and Delete targets only current slot',()=>{
  const e=new CellEntry(4);e.put(1);e.put(2);e.select(3);assert.equal(e.erase(),false);
  e.put(0);assert.equal(e.erase(false),false);e.erase();assert.deepEqual(e.cells,[1,2,'','']);
  assert.equal(e.erase(),false);
});
