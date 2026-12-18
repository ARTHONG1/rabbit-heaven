// 숫자 야구 규칙·판정·AI 추리·SHA-256 커밋-리빌 헬퍼

export const PRESETS = {
  intro2: { id: 'intro2', label: '2자리', digits: 2, pool: [0,1,2,3,4,5,6,7,8,9], maxInnings: 9 },
  easy6: { id: 'easy6', label: '1~6 (3자리)', digits: 3, pool: [1,2,3,4,5,6], maxInnings: 9 },
  std3: { id: 'std3', label: '3자리 (0~9)', digits: 3, pool: [0,1,2,3,4,5,6,7,8,9], maxInnings: 9 },
  hard4: { id: 'hard4', label: '4자리', digits: 4, pool: [0,1,2,3,4,5,6,7,8,9], maxInnings: 10 },
};

export const STD = PRESETS.std3;

export function getPreset(id = 'std3') {
  return PRESETS[id] || STD;
}

export function validDigits(digits, preset = STD) {
  if (!Array.isArray(digits) || digits.length !== preset.digits) return false;
  const seen = new Set();
  for (const d of digits) {
    if (!Number.isInteger(d) || !preset.pool.includes(d) || seen.has(d)) return false;
    seen.add(d);
  }
  return true;
}

export function evaluate(secret, guess) {
  let strikes = 0, balls = 0;
  for (let i = 0; i < secret.length; i++) {
    if (guess[i] === secret[i]) strikes++;
    else if (secret.includes(guess[i])) balls++;
  }
  return {
    strikes,
    balls,
    out: strikes === 0 && balls === 0,
    homerun: strikes === secret.length,
  };
}

export function formatScore(res) {
  if (res.homerun) return `${res.strikes}S 홈런!`;
  if (res.out) return 'OUT';
  const parts = [];
  if (res.strikes > 0) parts.push(`${res.strikes}S`);
  if (res.balls > 0) parts.push(`${res.balls}B`);
  return parts.join(' ');
}

export function scoreKind(res) {
  if (res.homerun) return 'homerun';
  if (res.out) return 'out';
  if (res.strikes > 0) return 'strike';
  return 'ball';
}

export function randomSecret(preset = STD, rng = Math.random) {
  const arr = preset.pool.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr.slice(0, preset.digits);
}

export function allCandidates(preset = STD) {
  const out = [], pool = preset.pool, len = preset.digits;
  const cur = new Array(len), used = new Array(10).fill(false);
  function dfs(depth) {
    if (depth === len) { out.push(cur.slice()); return; }
    for (let i = 0; i < pool.length; i++) {
      const d = pool[i];
      if (used[d]) continue;
      used[d] = true; cur[depth] = d; dfs(depth + 1); used[d] = false;
    }
  }
  dfs(0);
  return out;
}

export function filterCandidates(candidates, guess, res) {
  return candidates.filter(c => {
    const r = evaluate(c, guess);
    return r.strikes === res.strikes && r.balls === res.balls;
  });
}

export function chooseAiGuess(candidates, history, preset = STD, level = 'smart', rng = Math.random) {
  const tried = new Set(history.map(h => h.guess.join('')));
  const fresh = candidates.filter(c => !tried.has(c.join('')));
  const list = fresh.length ? fresh : candidates;
  if (!list.length) return randomSecret(preset, rng);
  if (list.length === 1 || history.length === 0) return list[Math.floor(rng() * list.length)].slice();

  if (level === 'easy' && rng() < 0.45) {
    const outSet = new Set();
    for (const h of history) if (h.result.out) h.guess.forEach(d => outSet.add(d));
    const soft = allCandidates(preset).filter(c => !tried.has(c.join('')) && c.every(d => !outSet.has(d)));
    if (soft.length) return soft[Math.floor(rng() * soft.length)].slice();
  }
  if (level !== 'ace' || list.length <= 2) return list[Math.floor(rng() * list.length)].slice();

  const sample = (arr, limit) => {
    if (arr.length <= limit) return arr;
    const step = arr.length / limit, out = [];
    for (let i = 0; i < limit; i++) out.push(arr[Math.floor(i * step)]);
    return out;
  };
  const probes = sample(list, 55), targets = sample(list, 70);
  let best = probes[0], bestScore = Infinity;
  for (const probe of probes) {
    const buckets = new Map();
    let worst = 0;
    for (const target of targets) {
      const r = evaluate(target, probe);
      const key = r.strikes * 10 + r.balls;
      const n = (buckets.get(key) || 0) + 1;
      buckets.set(key, n);
      if (n > worst) worst = n;
    }
    let sq = 0;
    for (const n of buckets.values()) sq += n * n;
    const score = worst * 10000 + sq + rng() * 0.5;
    if (score < bestScore) { bestScore = score; best = probe; }
  }
  return best.slice();
}

const hex = buf => [...new Uint8Array(buf)].map(n => n.toString(16).padStart(2, '0')).join('');

export function randomSalt() {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return hex(bytes);
}

// 서버 없이 비밀 숫자를 숨기고 종료 시 사후 검증하기 위한 SHA-256 커밋.
export async function commitSecret(gameId, side, secret, salt) {
  const text = `rabbit-baseball:v1:${gameId}:${side}:${secret.join('')}:${salt}`;
  return hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
}

export async function verifyReveal(gameId, side, commit, secret, salt, guesses) {
  if (!validDigits(secret, STD) || typeof salt !== 'string' || !/^[a-f0-9]{16,48}$/.test(salt)) return false;
  if (typeof commit !== 'string' || !/^[a-f0-9]{64}$/.test(commit)) return false;
  if (await commitSecret(gameId, side, secret, salt) !== commit) return false;
  for (const item of guesses) {
    if (item.timeout) continue;
    const expected = evaluate(secret, item.guess);
    if (expected.strikes !== item.result.strikes || expected.balls !== item.result.balls) return false;
  }
  return true;
}
