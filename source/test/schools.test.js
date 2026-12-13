import test from 'node:test';
import assert from 'node:assert/strict';
import { schools, byId, searchSchools } from '../src/schools.js';

test('2026-10-01 operating elementary schools have unique 22-bit official IDs', () => {
  assert.equal(schools.length, 6286);
  assert.equal(byId.size, schools.length);
  for (const school of schools) {
    assert.ok(Number.isInteger(school.id) && school.id >= 1 && school.id <= 4194303);
    assert.equal(byId.get(school.id), school);
    assert.ok(school.name && school.region && school.short);
  }
  assert.deepEqual(byId.get(2124), {
    id: 2124, name: '서울가락초등학교', region: '서울특별시 송파구', short: '서울가락초',
  });
  assert.equal(byId.has(8365), false); // 봉은중학교
});

test('full, short and initial names with spaces; exact before partial', () => {
  for (const q of ['서울 가락 초등학교', ' 서울가락초 ', 'ㅅㅇㄱㄹㅊ', '서울가락초'.normalize('NFD')]) {
    assert.equal(searchSchools(q)[0], byId.get(2124));
  }
  assert.equal(searchSchools('가락초', 1)[0].name, '가락초등학교');
  assert.ok(searchSchools('가락초').includes(byId.get(2124)));
  assert.equal(searchSchools('공수전분교')[0].short, '상평초공수전분교');
});

test('distinguish same-name schools by city, district, province or initials', () => {
  assert.deepEqual(searchSchools('서경초등학교').map(s => s.id), [24717, 5274]);
  for (const q of ['청주 서경초', '서경초 흥덕구', '충북 서경초', 'ㅊㅈ ㅅㄱㅊ']) {
    assert.ok(searchSchools(q).includes(byId.get(5274)));
    assert.ok(!searchSchools(q).includes(byId.get(24717)));
  }
  assert.deepEqual(searchSchools('송파구 가락초'), [byId.get(2124)]);
});

test('empty, missing and limited searches', () => {
  for (const q of ['', '  ', null, '검색결과없는학교']) assert.deepEqual(searchSchools(q), []);
  assert.equal(searchSchools('초').length, 30);
  assert.equal(searchSchools('서울', 3).length, 3);
  assert.deepEqual(searchSchools('서울', 0), []);
  assert.deepEqual(searchSchools('서울', -1), []);
});
