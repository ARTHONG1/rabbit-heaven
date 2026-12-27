// 구름과 물결의 바탕 무늬. 시작할 때 코드로 한 번만 굽고 이음매 없이 반복해서 쓴다.
// 픽셀마다 난수 무늬를 여러 겹 계산하던 것을 텍스처 읽기 한두 번으로 바꾼다.

function random(seed) {
  return () => {
    seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// 경사 무늬 한 겹. cells = 한 변의 칸 수, fold면 골을 접어 능선처럼 만든다.
function gradient(out, n, cells, amp, rnd, fold = false) {
  const gx = new Float32Array(cells * cells), gy = new Float32Array(cells * cells);
  for (let i = 0; i < gx.length; i++) { const a = rnd() * Math.PI * 2; gx[i] = Math.cos(a); gy[i] = Math.sin(a); }
  for (let y = 0, o = 0; y < n; y++) {
    const v = y * cells / n, y0 = v | 0, fy = v - y0, sy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
    const r0 = y0 * cells, r1 = (y0 + 1) % cells * cells;
    for (let x = 0; x < n; x++, o++) {
      const u = x * cells / n, x0 = u | 0, x1 = (x0 + 1) % cells, fx = u - x0, sx = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
      const a = gx[r0 + x0] * fx + gy[r0 + x0] * fy, b = gx[r0 + x1] * (fx - 1) + gy[r0 + x1] * fy;
      const c = gx[r1 + x0] * fx + gy[r1 + x0] * (fy - 1), d = gx[r1 + x1] * (fx - 1) + gy[r1 + x1] * (fy - 1);
      const k = a + (b - a) * sx + (c - a + (a - b - c + d) * sx) * sy;
      out[o] += amp * (fold ? 0.35 - Math.abs(k) : k);
    }
  }
}

// 뭉게뭉게한 둥근 덩어리: 가장 가까운 씨앗까지의 거리를 뒤집는다.
function billow(out, n, cells, amp, rnd) {
  const px = new Float32Array(cells * cells), py = new Float32Array(cells * cells);
  for (let i = 0; i < px.length; i++) { px[i] = rnd(); py[i] = rnd(); }
  for (let y = 0, o = 0; y < n; y++) {
    const v = y * cells / n, cy = v | 0;
    for (let x = 0; x < n; x++, o++) {
      const u = x * cells / n, cx = u | 0;
      let best = 9;
      for (let j = -1; j < 2; j++) {
        const row = (cy + j + cells) % cells * cells;
        for (let i = -1; i < 2; i++) {
          const k = row + (cx + i + cells) % cells, dx = cx + i + px[k] - u, dy = cy + j + py[k] - v, d = dx * dx + dy * dy;
          if (d < best) best = d;
        }
      }
      out[o] += amp * (1 - Math.sqrt(best));
    }
  }
}

// 평균 0.5, 표준편차 0.2로 맞춰 셰이더의 문턱값을 무늬와 무관하게 정할 수 있게 한다.
function level(a) {
  let m = 0, s = 0;
  for (const v of a) m += v;
  m /= a.length;
  for (const v of a) s += (v - m) * (v - m);
  s = 0.2 / Math.sqrt(s / a.length);
  for (let i = 0; i < a.length; i++) a[i] = Math.min(1, Math.max(0, 0.5 + (a[i] - m) * s));
  return a;
}

const f32 = new Float32Array(1), u32 = new Uint32Array(f32.buffer);
export function half(v) {
  f32[0] = v;
  const b = u32[0], sign = b >>> 16 & 0x8000, e = b >>> 23 & 255;
  return e < 113 ? sign : sign | (b & 0x7fffffff) - 0x38000000 >>> 13;
}

// 채널 넷을 한 장(실수 RGBA)으로 묶는다.
function pack(n, channels) {
  const px = new Float32Array(n * n * 4);
  channels.forEach((c, k) => { for (let i = 0; i < c.length; i++) px[i * 4 + k] = c[i]; });
  return { n, px };
}

// WebGPU용 축소본: [{ size, data(Uint16Array, half float) }, ...]
export function mips({ n, px }, normalizedBytes = false) {
  const levels = [];
  for (;;) {
    const data = normalizedBytes ? new Uint8ClampedArray(px) : new Uint16Array(px.length);
    if (!normalizedBytes) for (let i = 0; i < px.length; i++) data[i] = half(px[i]);
    levels.push({ size: n, data });
    if (n === 1) return levels;
    const m = n >> 1, next = new Float32Array(m * m * 4), row = n * 4;
    for (let y = 0, o = 0; y < m; y++) for (let x = 0; x < m; x++) for (let k = 0; k < 4; k++, o++) {
      const i = y * 2 * row + x * 8 + k;
      next[o] = (px[i] + px[i + 4] + px[i + row] + px[i + row + 4]) * 0.25;
    }
    px = next; n = m;
  }
}

// 경량판용 8비트 한 장
export function bytes({ px }) {
  const out = new Uint8Array(px.length);
  for (let i = 0; i < px.length; i++) out[i] = Math.min(1, Math.max(0, px[i])) * 255 + 0.5;
  return out;
}

// r = 뭉게구름 몸통, g = 솜털 같은 잔결, b = 부드러운 굴곡, a = 바람에 쓸린 결
export function cloudNoise(n = 512) {
  const rnd = random(20261222), make = () => new Float32Array(n * n);
  const body = make(), fluff = make(), soft = make(), wisp = make();
  gradient(body, n, 5, 1, rnd); gradient(body, n, 11, .5, rnd); gradient(body, n, 23, .24, rnd);
  billow(body, n, 9, .55, rnd); billow(body, n, 19, .28, rnd);
  billow(fluff, n, 15, .55, rnd); billow(fluff, n, 31, .3, rnd); billow(fluff, n, 63, .16, rnd);
  for (let k = 0, a = 1; k < 6; k++, a *= .52) gradient(soft, n, [4, 9, 18, 37, 73, 146][k], a, rnd);
  for (let k = 0, a = 1; k < 4; k++, a *= .55) gradient(wisp, n, [5, 11, 23, 47][k], a, rnd, true);
  return pack(n, [body, fluff, soft, wisp].map(level));
}

// 물결: 방향과 길이가 다른 파도 46개의 합. rg = 기울기, b = 높이, a = 마루의 뾰족함
export function rippleField(n = 256) {
  const rnd = random(77), T = 4096, table = new Float32Array(T);
  for (let i = 0; i < T; i++) table[i] = Math.sin(i / T * Math.PI * 2);
  const [sx, sz, h] = [0, 0, 0].map(() => new Float32Array(n * n));
  for (let w = 0; w < 46; w++) {
    const len = 3 + 27 * Math.pow(w / 45, 1.35), turn = (rnd() + rnd() + rnd() - 1.5) * 1.5 + .62;
    const kx = Math.round(Math.cos(turn) * len), kz = Math.round(Math.sin(turn) * len), k = Math.hypot(kx, kz) || 1;
    // 짧은 파도일수록 낮다. 기울기는 파장과 무관하게 비슷해져 잔물결이 살아난다.
    const amp = Math.pow(k, -1.18) * (.6 + .8 * rnd()), phase = rnd() * T | 0, step = T / n;
    for (let y = 0, o = 0; y < n; y++) for (let x = 0; x < n; x++, o++) {
      const i = (kx * x + kz * y) * step + phase, c = table[i + T / 4 & T - 1] * amp;
      sx[o] += c * kx; sz[o] += c * kz; h[o] += table[i & T - 1] * amp;
    }
  }
  let m = 0; for (let i = 0; i < h.length; i++) m += sx[i] * sx[i] + sz[i] * sz[i];
  m = 1 / Math.sqrt(m / h.length);
  for (let i = 0; i < h.length; i++) { sx[i] *= m; sz[i] *= m; }
  level(h);
  return pack(n, [sx, sz, h, h.map(v => v * v * v)]);
}
