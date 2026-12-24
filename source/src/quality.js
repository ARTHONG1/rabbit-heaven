// 사양별 품질 단계: 시작 시 측정 → 단계 선택, 실행 중 해상도·단계 자동 조절
// 단계: 0 가벼움, 1 보통, 2 높음, 3 최고
export const TIERS = [
  { name: '가벼움', scale: 0.62, petals: 250, grass: 0.35, far: 0.55 },
  { name: '보통', scale: 0.8, petals: 600, grass: 0.6, far: 0.8 },
  { name: '높음', scale: 1.0, petals: 1200, grass: 1.0, far: 1.0 },
  { name: '최고', scale: 1.0, petals: 2400, grass: 1.4, far: 1.3 },
];
// 그리는 방식: 0 WebGPU, 1 WebGL, 2 3D 장치 없이 직접 계산
export const VIEW_NAMES = ['', '경량', '초경량'];
const KEY = 'rabbit-heaven-tier', VIEW_KEY = 'rabbit-heaven-view', KEEP = 7 * 864e5;

// cool: 판정을 쉬는 시간(ms), limit: 이보다 느린 프레임(ms)이 이어지면 slow, slow: 화질을 끝까지 낮춰도 느림
// floor: 25fps에도 못 미칠 때 단계 해상도의 몇 배까지 낮출지
// frame: 마지막 판정의 평균 프레임 간격(ms), judged: 판정 횟수
export const Q = { tier: 2, scale: 1, pinned: false, budget: 14, cool: 0, limit: 40, floor: 0.85, slow: false, frame: 0, judged: 0 };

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

// 느려서 바꾼 방식은 일주일 동안 기억한다. 일시적으로 느렸던 PC는 그 뒤 원래 방식부터 다시 시도한다.
export function savedView(now = Date.now()) {
  try {
    const [view, at] = (localStorage.getItem(VIEW_KEY) || '').split(':').map(Number);
    return (view === 1 || view === 2) && now - at >= 0 && now - at < KEEP ? view : 0;
  } catch { return 0; }
}
export function keepView(view, now = Date.now()) {
  try { if (view) localStorage.setItem(VIEW_KEY, view + ':' + now); else localStorage.removeItem(VIEW_KEY); } catch {}
}

// GPU 정보와 화면 크기로 시작 단계 추정 (측정 전 초기값)
export function guessTier(adapterInfo) {
  const s = savedTier();
  if (s >= 0) { Q.pinned = true; return s; }
  const v = ((adapterInfo && (adapterInfo.vendor + ' ' + adapterInfo.architecture + ' ' + (adapterInfo.description || ''))) || '').toLowerCase();
  const px = innerWidth * innerHeight * Math.min(devicePixelRatio, 2) ** 2;
  if (/intel|mali|adreno|powervr|swiftshader/.test(v)) return px > 2.5e6 ? 0 : 1;
  // 고해상도 화면은 한 단계 낮게 시작하고, 여유가 측정되면 올린다.
  if (/apple|nvidia|amd|radeon/.test(v)) return px > 3.5e6 ? 1 : 2;
  return 1;
}

// 해상도를 이보다 더 낮추면 눈에 띄게 흐려진다. 여기까지 부족하면 단계를 바꾼다.
const FLOOR = 0.85, N = 60, LATE = 1000 / 60 * 1.4, CRAWL = 40;
let gpu = 0, span = 0, late = 0, seen = 0, clock = 0;
let ceiling = Infinity, ceilingAt = 0, retry = 60000, before = 0, origin = null, stuck = false, crawl = 0;

const clear = () => { gpu = span = late = seen = 0; };
// 로딩·세계 전환 직후의 튀는 프레임은 판정에서 뺀다.
export function settle(ms = 1500) { Q.cool = Math.max(Q.cool, ms); clear(); }
// 그리는 방식을 바꾸면 이전 방식에서 얻은 판단을 버린다.
export function restart(limit) {
  ceiling = Infinity; retry = 60000; origin = null; stuck = false; crawl = 0; Q.slow = false; Q.judged = 0; Q.limit = limit; settle();
}
const change = (tier, scale, cool) => { const moved = tier !== Q.tier; Q.tier = tier; Q.scale = scale; Q.cool = cool; clear(); return moved; };

// GPU 시간을 잴 수 있으면 그 값으로, 없으면 60fps를 놓친 프레임 비율로 조절한다.
// 25fps에도 못 미치면 GPU 시간이 짧게 나와도 믿지 않는다 (CPU가 느리거나 측정이 틀린 PC).
// frameMs는 자르지 않은 실제 프레임 간격이다. 반환: 단계가 바뀌었으면 true
export function adapt(gpuMs, frameMs) {
  if (frameMs > 2500) { clear(); return false; } // 다른 탭이나 절전에서 돌아온 공백
  clock += frameMs;
  if (Q.cool > 0) { Q.cool -= frameMs; return false; }
  gpu += gpuMs; span += frameMs; seen++;
  if (frameMs > LATE) late++;
  // 느린 PC일수록 오래 기다리지 않도록 60프레임 또는 1초마다 판정한다.
  if (seen < N && (span < 1000 || seen < 4)) return false;
  const frame = span / seen, timed = gpuMs > 0 && frame <= CRAWL;
  const avg = timed ? gpu / seen : frame, missed = late / seen; clear();
  Q.frame = frame; Q.judged++;
  const T = TIERS[Q.tier], low = T.scale * (frame > CRAWL ? Q.floor : FLOOR);
  // GPU는 한가하면 스스로 느리게 돌아 시간이 길게 나온다. 실제로 프레임을 놓칠 때만 화질을 낮춘다.
  const heavy = timed ? avg > Q.budget * 0.85 && missed > 0.08 : missed > 0.3;
  const light = missed < 0.02 && (!timed || avg < Q.budget * 0.75);
  if (frame <= Q.limit) { crawl = 0; Q.slow = false; }
  if (stuck && frame > CRAWL && frame > before * 1.3) { stuck = false; origin = null; }
  if (heavy && !stuck) {
    if (!timed) {
      if (!origin) { origin = { tier: Q.tier, scale: Q.scale }; before = avg; }
    }
    // 이 화질은 버거웠으므로 바로 다시 올리지 않는다. 다시 올렸다가 또 버거우면 두 배 오래 기다린다.
    const key = Q.tier * 10 + Q.scale;
    if (ceiling < Infinity && key >= ceiling && clock - ceilingAt > retry) retry *= 2;
    ceiling = key; ceilingAt = clock;
    // 크게 느리면 한 칸씩 내려가지 않고 바로 가장 가벼운 화질로 간다.
    if (frame > CRAWL && !Q.pinned && Q.tier > 0) return change(0, TIERS[0].scale, 1000);
    if (Q.scale > low + 1e-3) return change(Q.tier, Math.max(low, Q.scale * Math.min(0.92, 33 / frame)), 500);
    if (!Q.pinned && Q.tier > 0) return change(Q.tier - 1, TIERS[Q.tier - 1].scale, 2000);
    if (!Q.pinned && frame > Q.limit) { Q.slow = ++crawl >= 2; return false; }
    // 끝까지 낮춰도 그대로면 절전 모드처럼 화질과 무관한 제한이다. 원래 화질로 돌린다.
    if (!timed && frame <= CRAWL && origin && avg > before * 0.9) { stuck = true; return change(origin.tier, origin.scale, 2000); }
    return false;
  }
  if (!light) return false;
  // GPU 시간을 재는 PC는 잠깐 버벅인 기록에 묶이지 않도록 1분 뒤부터 다시 올려 본다.
  const allowed = (key) => key < ceiling || (timed && clock - ceilingAt > retry);
  if (Q.scale < T.scale) {
    const next = Math.min(T.scale, Q.scale * 1.06);
    return allowed(Q.tier * 10 + next) ? change(Q.tier, next, 1500) : false;
  }
  // 프레임 간격만으로는 남은 여유를 알 수 없어 단계는 GPU 시간을 잴 때만 올린다.
  if (timed && !Q.pinned && Q.tier < 3 && avg < Q.budget * (Q.tier < 2 ? 0.6 : 0.4)) {
    const next = TIERS[Q.tier + 1].scale;
    return allowed((Q.tier + 1) * 10 + next) ? change(Q.tier + 1, next, 4000) : false;
  }
  return false;
}
