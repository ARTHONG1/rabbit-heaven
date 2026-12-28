import test from 'node:test';
import assert from 'node:assert/strict';
import { CellNotes } from '../src/cell-notes.js';
import { CellEntry } from '../src/cell-entry.js';
import { PRESETS } from '../src/baseball-rules.js';

const symbols = [...'123456789+−×÷='];
test('메모 열기: 첫 터치와 자동 이동은 선택만, 같은 칸을 다시 눌러야 열림', () => {
  const e = new CellEntry(4);
  assert.equal(e.tap(0),false); assert.equal(e.tap(0),true);
  assert.equal(e.tap(0),false); e.put(0);
  assert.equal(e.tap(1),false); assert.equal(e.tap(3),false);
  e.erase(); assert.equal(e.tap(3),false);
  e.reset(); assert.equal(e.tap(0),false);
});
test('칸별 메모는 제출값과 다른 플레이어에게 영향을 주지 않고 0도 기억', () => {
  const e = new CellEntry(4), notes = new CellNotes(PRESETS.hard4.pool), peer = new CellNotes(PRESETS.hard4.pool);
  for (const n of [1,0,2,3]) e.put(n);
  notes.setMark(1,'sure',e.cells[1]); notes.toggle(1,0); notes.toggle(1,7);
  assert.deepEqual(e.cells,[1,0,2,3]); assert.equal(peer.describe(1),'');
  e.reset(); e.select(1); e.put(9);
  assert.equal(notes.describe(1),'0 확정 · 후보 0, 7'); assert.equal(notes.describe(0),'');
  notes.reset(PRESETS.easy6.pool); notes.toggle(1,0); notes.toggle(1,7);
  assert.equal(notes.describe(1),'');
});
test('수식 후보 여러 개, 중복 토글, 기호와 표시 독립 삭제', () => {
  const n = new CellNotes(symbols);
  for (const c of '7252÷×=0^') n.toggle(2,c);
  n.setMark(2,'maybe','='); assert.equal(n.describe(2),'= 의심 · 후보 5, 7, ×, ÷, =');
  n.setMark(2,'out','−'); n.clearCandidates(2); assert.equal(n.describe(2),'− 제외');
  n.toggle(2,'+'); n.setMark(2,'',''); assert.equal(n.describe(2),'후보 +');
  n.reset(); assert.equal(n.describe(2),'');
});
test('빈칸에도 후보와 표시를 남기고 칸별로 지운다', () => {
  const n = new CellNotes(symbols);
  n.setMark(0,'maybe',''); n.toggle(1,'3'); n.toggle(0,'7'); n.clearCandidates(0);
  assert.equal(n.describe(0),'의심'); assert.equal(n.describe(1),'후보 3');
});
