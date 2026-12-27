// 천국도 계절 스위치. 되돌리는 방법은 셋이다.
//  1) 가만히 두면 until 시각 이후 새로 접속할 때 원래 천국도가 열린다.
//  2) ENABLED를 false로 바꾸고 빌드·배포한다.
//  3) 주소에 ?season=off / ?season=winter 를 붙여 비교한다.
export const ENABLED = true;
export const UNTIL = Date.UTC(2027, 0, 3, 15); // 한국 시각 2027년 1월 3일(일) 밤 12시

export function winterOn(search = '', now = Date.now(), enabled = ENABLED) {
  const want = new URLSearchParams(search).get('season');
  if (want === 'off') return false;
  if (want === 'winter') return true;
  return enabled && now < UNTIL;
}

// 화면이 없는 자동 테스트에서는 원래 천국도를 기준으로 한다.
export const WINTER = typeof location !== 'undefined' && winterOn(location.search);

// 설경이 끝난 뒤에도 정미년 동안은 변신을 선택할 수 있다.
export function lambSeason(search='', now=Date.now()) {
  const mode=new URLSearchParams(search).get('season');
  if(mode==='off') return false;
  return winterOn(search,now) || (now>=Date.UTC(2026,11,31,15) && now<Date.UTC(2027,11,31,15));
}
export const LAMB_SEASON=typeof location!=='undefined' && lambSeason(location.search);
