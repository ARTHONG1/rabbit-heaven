// 사양별 품질 단계: 시작 시 측정 → 단계 선택, 실행 중 해상도·단계 자동 조절
// 단계: 0 가벼움, 1 보통, 2 높음, 3 최고
export const TIERS = [
  { name: '가벼움', scale: 0.62, petals: 250, grass: 0.35, far: 0.55 },
  { name: '보통', scale: 0.8, petals: 600, grass: 0.6, far: 0.8 },
  { name: '높음', scale: 1.0, petals: 1200, grass: 1.0, far: 1.0 },
  { name: '최고', scale: 1.0, petals: 2400, grass: 1.4, far: 1.3 },
];
const KEY = 'rabbit-heaven-tier';

export const Q = { tier: 2, scale: 1, pinned: false, budget: 14, cool: 0 };

// 저장된 고정 단계 (없으면 -1)
export function savedTier() {
  try {
    const saved = localStorage.getItem(KEY), v = Number(saved);
    return saved !== null && Number.isInteger(v) && v >= 0 && v <= 3 ? v : -1;
  } catch { return -1; }
}
export function pinTier(t) {
  try { if (t < 0) localStorage.removeItem(KEY); else localStorage.setItem(KEY, String(t)); } catch {}
  Q.pinned = t >= 0;
}

// GPU 정보와 화면 크기로 시작 단계 추정 (측정 전 초기값)
export function guessTier(adapterInfo) {
  const s = savedTier();
  if (s >= 0) { Q.pinned = true; return s; }
  const v = ((adapterInfo && (adapterInfo.vendor + ' ' + adapterInfo.architecture + ' ' + (adapterInfo.description || ''))) || '').toLowerCase();
  const px = innerWidth * innerHeight * Math.min(devicePixelRatio, 2) ** 2;
  if (/intel|mali|adreno|powervr|swiftshader/.test(v)) return px > 2.5e6 ? 0 : 1;
  if (/apple|nvidia|amd|radeon/.test(v)) return 2;
  return 1;
}

// 해상도를 이보다 더 낮추면 눈에 띄게 흐려진다. 여기까지 부족하면 단계를 바꾼다.
const FLOOR = 0.85, N = 60, LATE = 1000 / 60 * 1.4;
let sum = 0, late = 0, seen = 0, ceiling = Infinity, before = 0, origin = null, stuck = false;

const clear = () => { sum = late = seen = 0; };
// 로딩·세계 전환 직후의 튀는 프레임은 판정에서 뺀다.
export function settle(frames = 90) { Q.cool = Math.max(Q.cool, frames); clear(); }
const change = (tier, scale, cool) => { const moved = tier !== Q.tier; Q.tier = tier; Q.scale = scale; Q.cool = cool; clear(); return moved; };

// GPU 시간을 잴 수 있으면 그 값으로, 없으면 60fps를 놓친 프레임 비율로 조절한다.
// 화면 주사율에 맞춰 기다린 시간은 부하가 아니다. 반환: 단계가 바뀌었으면 true
export function adapt(gpuMs, frameMs) {
  if (Q.cool > 0) { Q.cool--; return false; }
  const timed = gpuMs > 0;
  sum += timed ? gpuMs : frameMs; seen++;
  if (frameMs > LATE) late++;
  if (seen < N) return false;
  const avg = sum / N, missed = late / N; clear();
  const T = TIERS[Q.tier], low = T.scale * FLOOR;
  const heavy = timed ? avg > Q.budget * 0.85 : missed > 0.3;
  const light = timed ? avg < Q.budget * 0.5 : missed < 0.02;
  if (heavy && !stuck) {
    if (!timed && !origin) { origin = { tier: Q.tier, scale: Q.scale }; before = avg; }
    if (!timed) ceiling = Q.tier * 10 + Q.scale; // 이 화질은 버거웠으므로 다시 올리지 않는다
    if (Q.scale > low + 1e-3) return change(Q.tier, Math.max(low, Q.scale * 0.92), 30);
    if (!Q.pinned && Q.tier > 0) return change(Q.tier - 1, TIERS[Q.tier - 1].scale, 120);
    // 끝까지 낮춰도 그대로면 절전 모드처럼 화질과 무관한 제한이다. 원래 화질로 돌린다.
    if (!timed && origin && avg > before * 0.9) { stuck = true; return change(origin.tier, origin.scale, 120); }
    return false;
  }
  if (!light) return false;
  if (Q.scale < T.scale) {
    const next = Math.min(T.scale, Q.scale * 1.06);
    return timed || Q.tier * 10 + next < ceiling ? change(Q.tier, next, 90) : false;
  }
  // 프레임 간격만으로는 남은 여유를 알 수 없어 단계는 GPU 시간을 잴 때만 올린다.
  if (timed && !Q.pinned && Q.tier < 3 && avg < Q.budget * 0.4) return change(Q.tier + 1, TIERS[Q.tier + 1].scale, 240);
  return false;
}
