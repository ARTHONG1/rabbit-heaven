// 사양별 품질 단계: 시작 시 측정 → 단계 선택, 실행 중 해상도·단계 자동 조절
// 단계: 0 가벼움, 1 보통, 2 높음, 3 최고
export const TIERS = [
  { name: '가벼움', scale: 0.62, petals: 250, grass: 0.35, far: 0.55 },
  { name: '보통', scale: 0.8, petals: 600, grass: 0.6, far: 0.8 },
  { name: '높음', scale: 1.0, petals: 1200, grass: 1.0, far: 1.0 },
  { name: '최고', scale: 1.0, petals: 2400, grass: 1.4, far: 1.3 },
];
const KEY = 'rabbit-heaven-tier';

export const Q = { tier: 2, scale: 1, pinned: false, budget: 14, hist: new Float32Array(60), hn: 0, cool: 0 };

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

// 프레임 GPU 시간(ms)을 받아 해상도/단계를 조절. 반환: 단계가 바뀌었으면 true
export function adapt(gpuMs, frameMs) {
  const ms = gpuMs > 0 ? gpuMs : frameMs * 0.8;
  Q.hist[Q.hn++ % 60] = ms;
  if (Q.cool > 0) { Q.cool--; return false; }
  if (Q.hn < 60) return false;
  let avg = 0; for (let i = 0; i < 60; i++) avg += Q.hist[i]; avg /= 60;
  const T = TIERS[Q.tier];
  // 1) 해상도 먼저 (작은 단계)
  if (avg > Q.budget * 0.85 && Q.scale > T.scale * 0.7) { Q.scale = Math.max(T.scale * 0.7, Q.scale * 0.9); Q.cool = 30; return false; }
  if (avg < Q.budget * 0.55 && Q.scale < T.scale) { Q.scale = Math.min(T.scale, Q.scale * 1.05); Q.cool = 90; return false; }
  if (Q.pinned) return false;
  // 2) 해상도로 부족하면 단계 변경 (히스테리시스)
  if (avg > Q.budget * 0.95 && Q.tier > 0) { Q.tier--; Q.scale = TIERS[Q.tier].scale; Q.cool = 180; Q.hn = 0; return true; }
  if (avg < Q.budget * 0.4 && Q.tier < 3 && Q.scale >= T.scale) { Q.tier++; Q.scale = TIERS[Q.tier].scale * 0.9; Q.cool = 240; Q.hn = 0; return true; }
  return false;
}
