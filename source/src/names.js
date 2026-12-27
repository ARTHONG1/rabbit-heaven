import { groups, bellGroups } from './match.js';
import { byId } from './schools.js';
// 닉네임 = 접속 번호: 처음 들어온 브라우저마다 공용 카운터를 1 올려 받은 번호 ("12번 토끼"), 브라우저에 저장
import { icons, titles } from './expression-art.js';
const COUNTER = 'https://abacus.jasoncameron.dev/hit/arthong1-rabbit-heaven/visitors';
const KEY = 'rabbit-heaven-no';
const species = lamb => lamb ? '양' : '토끼';
export const nickText = (code, lamb = false) => code > 0 ? `${code}번 ${species(lamb)}` : '';
export const playerName = ({nick, lamb}) => nickText(nick, lamb) || `친구 ${species(lamb)}`;
export const withPlayer = name => name + (name.endsWith('양') ? '과' : '와');
export const subject = name => name + (name.endsWith('양') ? '이' : '가');
export const NICK = { code: (() => { try { const v = Number(localStorage.getItem(KEY)); return v >= 1 && v < 1e7 ? v | 0 : 0; } catch { return 0; } })() };
// 번호가 없으면 받아 온다. 실패하면 이번 접속만 임시 번호(저장 안 함, 다음 접속에 다시 시도)
let requesting;
export async function ensureNick() {
  if (NICK.code) return NICK.code;
  // The HUD and first snowman can request a number before either has it.
  return requesting ??= requestNumber();
}
async function requestNumber() {
  try {
    const r = await fetch(COUNTER, { cache: 'no-store', signal: AbortSignal.timeout(6500) }); const v = Number((await r.json()).value);
    if (v >= 1 && v < 1e7) { NICK.code = v | 0; try { localStorage.setItem(KEY, NICK.code); } catch {} return NICK.code; }
  } catch {}
  NICK.code = 900000 + ((Math.random() * 99999) | 0); NICK.temp = true; return NICK.code;
}

// 머리 위 이름표: 미리 만든 div 풀을 카메라 행렬로 화면에 투영 (가까운 토끼만, 30m)
const POOL = [];
const waitTitles = new Map([
  ['equation','수식 신호등'],
  ['carrot', '🥕 무거운 13'],
  ['omok', '⚫ 오목'], ['gugu', '🧮 19단'], ['rps', '✊ 가위바위보'],
  ['point', '🎯 포인트 오목'], ['memory', '🐾 동물 메모리'], ['chess', '체스'], ['baduk', '바둑'], ['kingdom', '그레이트 킹덤'],
]);
for (const [key,{role,n,cap}] of groups) {
  waitTitles.set(key,`${role==='host'?'👑 ':''}🥕 무거운 13 ${n}/${cap}\n${'●'.repeat(n)}${'○'.repeat(cap-n)}${n+1===cap?' 한 명만 더!':''}`);
}
for (const [key,{role,n}] of bellGroups) {
  waitTitles.set(key,`${role==='host'?'👑 ':''}🔔 할리갈리 ${n}/4\n${'●'.repeat(n)}${'○'.repeat(4-n)}`);
}
const matches = (game,mine) => game === mine || (bellGroups.has(mine) && bellGroups.get(game)?.open) || (mine==='carrot' && groups.get(game)?.open);
// 내 표시는 별도. 나머지는 이번 화면에서 같은 게임 우선, 그 안에서는 가까운 순.
const nearest = new Array(10);
let waitCount = 0, myWait = '';
function selectWait(L, game, d2) {
  // 경계에서 비슷한 거리의 두 토끼가 계속 교대하지 않도록 기존 표시에 약간의 여유를 준다.
  L.score = (matches(game,myWait) ? 0 : 900) + d2 * (L.game === game ? 0.96 : 1);
  let pos = waitCount;
  if (pos === nearest.length) {
    if (nearest[pos - 1].score <= L.score) return;
    nearest[--pos].nextGame = '';
  } else waitCount++;
  while (pos && nearest[pos - 1].score > L.score) {
    nearest[pos] = nearest[pos - 1];
    pos--;
  }
  nearest[pos] = L;
  L.nextGame = game;
}
export function createLabels(n) {
  const css = document.createElement('style');
  css.textContent = '.nm{position:fixed;left:0;top:0;pointer-events:none;white-space:nowrap;font-size:12px;padding:2px 8px;border-radius:999px;background:#14121ab3;color:#f6ecd8;will-change:transform;display:none}.nm.me{color:#ffd98a}';
  css.textContent += `
.nm{--pill-h:27px}
.nm .crown{display:inline-block;margin:0 5px 0 -5px;padding:1px 5px;border-radius:12px;color:#462711;background:linear-gradient(#fff4b9,#ffca55);box-shadow:0 0 5px #ffc33961;font:800 12px/1.2 system-ui,sans-serif}
.nm .crown[hidden]{display:none}
.nm .wait-badge{position:absolute;left:50%;bottom:calc(100% + 5px);transform:translateX(-50%);box-sizing:border-box;height:var(--pill-h);padding:0 9px;border-radius:999px;border:2px solid #fffc;box-shadow:0 2px 5px #180d364d;background:var(--pill);color:var(--text);font:800 13px/1 system-ui,sans-serif}
.nm .wait-badge:not([hidden]){display:flex;align-items:center;gap:5px}
.nm .wait-badge::after{content:'대기';font-size:10px;font-weight:700;opacity:.8}
.nm .wait-badge[data-game=omok]{--pill:#ece0ff;--text:#5a3197}
.nm .wait-badge[data-game=gugu]{--pill:#d7f2ff;--text:#115b8a}
.nm .wait-badge[data-game=rps]{--pill:#ffe4c6;--text:#943d0a}
.nm .wait-badge[data-game=point]{--pill:#c9f8e6;--text:#086352}
.nm .wait-badge[data-game=kingdom]{--pill:#bddfff;--text:#312451}
.nm .wait-badge[data-game=baduk]{--pill:#ffe2a9;--text:#473121}
.nm .wait-badge[data-game=chess]{--pill:#c9ebe9;--text:#114847}
.nm .wait-badge[data-game=memory]{--pill:#ffe0ee;--text:#962659}
.nm .wait-badge[data-game=bell]{--pill:#a3f4df;--text:#123d3b}
.nm .wait-badge:is([data-game=carrot],[data-game=group]){--pill:#ffdaac;--text:#7b370c}
.nm .wait-badge:is([data-game=group],[data-game=bell]){white-space:pre;text-align:center;height:auto;line-height:1.24;padding:4px 8px;border-radius:15px}
.nm .wait-badge:is([data-game=group],[data-game=bell])::after{display:none}
.nm .wait-badge:is([data-game=group],[data-game=bell]):not([hidden]) + .ex-bubble{bottom:calc(100% + 53px)}
.nm .wait-badge.almost{--pill:#ffe65d}
@media(prefers-reduced-motion:no-preference){.nm .wait-badge.almost{animation:goldenSpot 1s ease-in-out alternate infinite}}
@keyframes goldenSpot{to{filter:drop-shadow(0 0 6px #ffd53b) brightness(1.1)}}
.nm .wait-badge.same{border-color:currentColor;box-shadow:0 0 0 2px #fff,0 3px 7px #180d3659}
.nm .wait-badge:not([hidden]) + .ex-bubble{bottom:calc(100% + var(--pill-h) + 11px)}
@media(max-width:600px),(max-height:500px){.nm{--pill-h:24px}.nm .wait-badge{font-size:12px;padding:0 6px}}
`;
  document.head.appendChild(css);
  for (let i = 0; i < n; i++) {
    const d = document.createElement('div'); d.className = 'nm' + (i ? '' : ' me'); document.body.appendChild(d);
    const name=document.createElement('span'), bubble=document.createElement('span');
    const pill = document.createElement('span'); pill.className = 'wait-badge'; pill.hidden = true;
    const crown=document.createElement('span'); crown.className='crown'; crown.hidden=true;
    bubble.className='ex-bubble'; bubble.hidden=true; d.append(crown,name,pill,bubble);
    POOL.push({ d, name, crown, level:0, bubble, pill, game: '', nextGame: '', score: 0, same: false,
      sticker:0, code: -1, show: false, on: false, x: 0, y: 0 });
  }
}
// i번째 이름표를 (x,y,z) 위에 놓는다. vp: 열 우선 뷰·투영 행렬
let visibleStickers=0;
export function placeLabel(i, vp, x, y, z, code, cx, cy, cz, ex, schoolId = 0, wait = '', level = 0, lamb = false) {
  if (!i) { visibleStickers = waitCount = 0; myWait = wait; }
  const L = POOL[i]; if (!L) return;
  L.nextGame = '';
  const dx = x - cx, dy = y - cy, dz = z - cz, d2 = dx * dx + dy * dy + dz * dz;
  const w = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
  const hasName = code > 0 || ex > 0 || level > 0;
  let show = (hasName || waitTitles.has(wait)) && w > 0.1 && (!i || d2 < 900);
  if (show) {
    const sx = ((vp[0] * x + vp[4] * y + vp[8] * z + vp[12]) / w * 0.5 + 0.5) * innerWidth;
    const sy = (0.5 - (vp[1] * x + vp[5] * y + vp[9] * z + vp[13]) / w * 0.5) * innerHeight;
    show = sx > -100 && sx < innerWidth + 100 && sy > -30 && sy < innerHeight + 30;
    if (wait && waitTitles.has(wait) && sx >= 0 && sx <= innerWidth && sy > 20 && sy < innerHeight + 30) {
      if (i) selectWait(L, wait, d2);
      else L.nextGame = wait;
    }
    if (show && (Math.abs(sx - L.x) > 0.4 || Math.abs(sy - L.y) > 0.4)) {
      L.x = sx; L.y = sy; L.d.style.transform = `translate(-50%,-100%) translate(${sx | 0}px,${sy | 0}px)`;
    }
  }
  if (show && L.level !== level) {
    L.level = level; L.crown.hidden = !level;
    L.crown.textContent = level ? `👑 ${level}` : '';
    L.crown.setAttribute('aria-label', `왕관 ${level}단계`);
  }
  if (show && (L.code !== code || L.school !== schoolId || L.lamb !== lamb)) {
    L.code = code; L.school = schoolId; L.lamb = lamb;
    const badge = byId.get(schoolId)?.short;
    L.name.textContent = (badge ? badge + (code > 0 ? ' · ' : '') : '') + nickText(code, lamb);
  }
  // 한 화면에 내 그림 + 친구 그림 6개까지. 외부 문자열은 넣지 않는다.
  const sticker=show && ex>=1 && ex<=6 && (!i || (d2<400 && visibleStickers<6)) ? ex : 0;
  if (sticker && i) visibleStickers++;
  if (sticker!==L.sticker) {
    L.sticker=sticker; L.bubble.hidden=!sticker;
    if(sticker) { L.bubble.innerHTML=icons[sticker-1]; L.bubble.setAttribute('aria-label',titles[sticker-1]); }
  }
  L.show = show && hasName;
}
// 후보 선정이 끝난 뒤 한 번만 반영해, 밀려난 토끼의 이름·표현은 그대로 둔다.
export function finishLabels(count) {
  for (let i = 0; i < POOL.length; i++) {
    const L = POOL[i];
    const game = i < count ? L.nextGame : '';
    const same = i > 0 && !!game && matches(game,myWait);
    if (game !== L.game) {
      L.game = game;
      L.pill.hidden = !game;
      const group = groups.get(game);
      L.pill.dataset.game = group ? 'group' : bellGroups.has(game) ? 'bell' : game;
      L.pill.classList.toggle('almost',!!group && group.n+1===group.cap);
      L.pill.textContent = waitTitles.get(game) || '';
    }
    if (same !== L.same) { L.same = same; L.pill.classList.toggle('same', same); }
    const show = i < count && (L.show || !!game);
    if (show !== L.on) { L.on = show; L.d.style.display = show ? 'block' : 'none'; }
  }
}
