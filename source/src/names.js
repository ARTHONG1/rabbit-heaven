import { byId } from './schools.js';
// 닉네임 = 접속 번호: 처음 들어온 브라우저마다 공용 카운터를 1 올려 받은 번호 ("12번 토끼"), 브라우저에 저장
import { icons, titles } from './expression-art.js';
const COUNTER = 'https://abacus.jasoncameron.dev/hit/arthong1-rabbit-heaven/visitors';
const KEY = 'rabbit-heaven-no';
export const nickText = (code) => (code > 0 ? code + '번 토끼' : '');
export const NICK = { code: (() => { try { const v = Number(localStorage.getItem(KEY)); return v >= 1 && v < 1e7 ? v | 0 : 0; } catch { return 0; } })() };
// 번호가 없으면 받아 온다. 실패하면 이번 접속만 임시 번호(저장 안 함, 다음 접속에 다시 시도)
export async function ensureNick() {
  if (NICK.code) return NICK.code;
  try {
    const r = await fetch(COUNTER, { cache: 'no-store' }); const v = Number((await r.json()).value);
    if (v >= 1 && v < 1e7) { NICK.code = v | 0; try { localStorage.setItem(KEY, NICK.code); } catch {} return NICK.code; }
  } catch {}
  NICK.code = 900000 + ((Math.random() * 99999) | 0); NICK.temp = true; return NICK.code;
}

// 머리 위 이름표: 미리 만든 div 풀을 카메라 행렬로 화면에 투영 (가까운 토끼만, 30m)
const POOL = [];
export function createLabels(n) {
  const css = document.createElement('style');
  css.textContent = '.nm{position:fixed;left:0;top:0;pointer-events:none;white-space:nowrap;font-size:12px;padding:2px 8px;border-radius:999px;background:#14121ab3;color:#f6ecd8;will-change:transform;display:none}.nm.me{color:#ffd98a}';
  document.head.appendChild(css);
  for (let i = 0; i < n; i++) {
    const d = document.createElement('div'); d.className = 'nm' + (i ? '' : ' me'); document.body.appendChild(d);
    const name=document.createElement('span'), bubble=document.createElement('span');
    bubble.className='ex-bubble'; bubble.hidden=true; d.append(name,bubble);
    POOL.push({ d, name, bubble, sticker:0, code: -1, on: false, x: 0, y: 0 });
  }
}
// i번째 이름표를 (x,y,z) 위에 놓는다. vp: 열 우선 뷰·투영 행렬
let visibleStickers=0;
export function placeLabel(i, vp, x, y, z, code, cx, cy, cz, ex, schoolId = 0) {
  if (i===0) visibleStickers=0;
  const L = POOL[i]; if (!L) return;
  const dx = x - cx, dy = y - cy, dz = z - cz, d2 = dx * dx + dy * dy + dz * dz;
  const w = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
  let show = (code > 0 || ex>0) && w > 0.1 && d2 < 900;
  if (show) {
    const sx = ((vp[0] * x + vp[4] * y + vp[8] * z + vp[12]) / w * 0.5 + 0.5) * innerWidth;
    const sy = (0.5 - (vp[1] * x + vp[5] * y + vp[9] * z + vp[13]) / w * 0.5) * innerHeight;
    show = sx > -100 && sx < innerWidth + 100 && sy > -30 && sy < innerHeight + 30;
    if (show && (Math.abs(sx - L.x) > 0.4 || Math.abs(sy - L.y) > 0.4)) {
      L.x = sx; L.y = sy; L.d.style.transform = `translate(-50%,-100%) translate(${sx | 0}px,${sy | 0}px)`;
    }
  }
  if (show && (L.code !== code || L.school !== schoolId)) {
    L.code = code; L.school = schoolId;
    const badge = byId.get(schoolId)?.short;
    L.name.textContent = (badge ? badge + ' · ' : '') + nickText(code);
  }
  // 한 화면에 내 그림 + 친구 그림 6개까지. 외부 문자열은 넣지 않는다.
  const sticker=show && ex>=1 && ex<=6 && (!i || (d2<400 && visibleStickers<6)) ? ex : 0;
  if (sticker && i) visibleStickers++;
  if (sticker!==L.sticker) {
    L.sticker=sticker; L.bubble.hidden=!sticker;
    if(sticker) { L.bubble.innerHTML=icons[sticker-1]; L.bubble.setAttribute('aria-label',titles[sticker-1]); }
  }
  if (show !== L.on) { L.on = show; L.d.style.display = show ? 'block' : 'none'; }
}
export function hideLabelsFrom(i) { for (; i < POOL.length; i++) if (POOL[i].on) { POOL[i].on = false; POOL[i].d.style.display = 'none'; } }
