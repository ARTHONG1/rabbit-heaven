// 한국교육시설안전원, 전국초중등학교위치표준데이터 (2026-10-01 기준)
// https://www.data.go.kr/data/15021148/standard.do
// https://www.data.go.kr/cmm/cmm/fileDownload.do?atchFileId=FILE_000000007704570&fileDetailSn=1&insertDataPrcus=N
// 학교급구분=초등학교, 운영상태=운영(분교 포함). 학교명·지역 순으로 정렬.
// [학교ID의 B 뒤 숫자(행 번호 아님), 학교명, 도로명주소의 시도·시군구]
import rows from './schools-data.json' with { type: 'json' };

export const schools = rows.map(([id, name, region]) => ({
  id, name, region, short: name.replace('초등학교', '초').replace(/분교장$/, '분교'),
}));
export const byId = new Map(schools.map(school => [school.id, school]));

const initials = text => text.replace(/[가-힣]/g, ch =>
  'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'[Math.floor((ch.charCodeAt(0) - 0xac00) / 588)]);
const compact = text => text.replace(/\s+/g, '');
const provinces = { 충청북도: '충북', 충청남도: '충남', 경상북도: '경북', 경상남도: '경남' };
const index = schools.map(school => {
  const name = compact(school.name), short = compact(school.short);
  const region = compact(school.region);
  const alias = provinces[school.region.split(' ')[0]] || '';
  const names = [name, short, initials(name), initials(short)];
  return { school, names, keys: names.join(' '), area: `${region} ${initials(region)} ${alias}` };
});

// 같은 이름의 학교는 지역으로 좁힌다. 예: '청주 서경초', 'ㅊㅈ ㅅㄱㅊ'.
export function searchSchools(query, limit = 30) {
  const text = typeof query === 'string' ? query.normalize().trim() : '';
  if (!text || !(limit > 0)) return [];
  const q = compact(text), terms = text.split(/\s+/);
  const exact = [], prefix = [], partial = [], regional = [];
  for (const { school, names, keys, area } of index) {
    if (names.includes(q)) exact.push(school);
    else if (names.some(name => name.startsWith(q))) prefix.push(school);
    else if (keys.includes(q)) partial.push(school);
    else if (area.includes(q) || (terms.length > 1 && terms.every(t => keys.includes(t) || area.includes(t)))) {
      regional.push(school);
    }
  }
  return exact.concat(prefix, partial, regional).slice(0, limit);
}
