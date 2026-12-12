// 랜덤 닉네임: "형용사 + 이름" 32×32 = 1024가지. 코드(1–1024)만 보내므로 패킷 크기 그대로
const ADJ = ['용감한', '깡충깡충', '반짝이는', '씩씩한', '졸린', '신난', '수줍은', '똑똑한',
  '날쌘', '포근한', '명랑한', '엉뚱한', '느긋한', '행복한', '꼬마', '상냥한',
  '재빠른', '궁금한', '다정한', '튼튼한', '말랑한', '빛나는', '배고픈', '노래하는',
  '춤추는', '꿈꾸는', '웃는', '부지런한', '차분한', '든든한', '설레는', '동글동글'];
const NOUN = ['당근', '별똥별', '구름', '보름달', '삼각형', '동그라미', '육각형', '분수',
  '소수', '무지개', '솜사탕', '도토리', '꿀떡', '풍선', '나침반', '각도기',
  '정육면체', '피라미드', '눈송이', '해바라기', '조약돌', '반딧불', '찐빵', '연필',
  '자석', '돋보기', '종이배', '바람개비', '나선', '대칭', '거울', '물방울'];

export const nickText = (code) => { const c = (code - 1) | 0; return c >= 0 && c < 1024 ? ADJ[c >> 5] + ' ' + NOUN[c & 31] : ''; };
const KEY = 'rabbit-heaven-nick';
const roll = () => 1 + ((Math.random() * 1024) | 0);
export const NICK = { code: (() => { const v = Number(localStorage.getItem(KEY)); if (v >= 1 && v <= 1024) return v; const r = roll(); try { localStorage.setItem(KEY, r); } catch {} return r; })() };
export function reroll() { NICK.code = roll(); try { localStorage.setItem(KEY, NICK.code); } catch {} return nickText(NICK.code); }

// 머리 위 이름표: 미리 만든 div 풀을 카메라 행렬로 화면에 투영 (가까운 토끼만, 30m)
const POOL = [];
export function createLabels(n) {
  const css = document.createElement('style');
  css.textContent = '.nm{position:fixed;left:0;top:0;pointer-events:none;white-space:nowrap;font-size:12px;padding:2px 8px;border-radius:999px;background:#14121ab3;color:#f6ecd8;will-change:transform;display:none}.nm.me{color:#ffd98a}';
  document.head.appendChild(css);
  for (let i = 0; i < n; i++) { const d = document.createElement('div'); d.className = 'nm' + (i ? '' : ' me'); document.body.appendChild(d); POOL.push({ d, code: -1, on: false, x: 0, y: 0 }); }
}
// i번째 이름표를 (x,y,z) 위에 놓는다. vp: 열 우선 뷰·투영 행렬
export function placeLabel(i, vp, x, y, z, code, cx, cy, cz) {
  const L = POOL[i]; if (!L) return;
  const dx = x - cx, dy = y - cy, dz = z - cz, d2 = dx * dx + dy * dy + dz * dz;
  const w = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
  let show = code > 0 && w > 0.1 && d2 < 900;
  if (show) {
    const sx = ((vp[0] * x + vp[4] * y + vp[8] * z + vp[12]) / w * 0.5 + 0.5) * innerWidth;
    const sy = (0.5 - (vp[1] * x + vp[5] * y + vp[9] * z + vp[13]) / w * 0.5) * innerHeight;
    show = sx > -100 && sx < innerWidth + 100 && sy > -30 && sy < innerHeight + 30;
    if (show && (Math.abs(sx - L.x) > 0.4 || Math.abs(sy - L.y) > 0.4)) {
      L.x = sx; L.y = sy; L.d.style.transform = `translate(-50%,-100%) translate(${sx | 0}px,${sy | 0}px)`;
    }
  }
  if (show && L.code !== code) { L.code = code; L.d.textContent = nickText(code); }
  if (show !== L.on) { L.on = show; L.d.style.display = show ? 'block' : 'none'; }
}
export function hideLabelsFrom(i) { for (; i < POOL.length; i++) if (POOL[i].on) { POOL[i].on = false; POOL[i].d.style.display = 'none'; } }
