// 초경량: 3D 장치(WebGPU·WebGL) 없이 삼각형을 직접 계산해 2D 캔버스에 찍는다.
// 메시·인스턴스 형식은 다른 렌더러와 같고, 삼각형 하나를 한 가지 색으로 칠한다.
import { lookAt, mul, perspectiveRZ } from './math.js';
import { cloudNoise } from './sky-noise.js';
import { lanternField } from './lantern-field.js';
import { HALL } from './exile-hall.js';
import { WINTER } from './season.js';
import { STAR } from './winter-tree.js';
import { dusk, moon, winterSky, snowSoil, winterScene, snowPaint, facePlayer, winterFX } from './winter-plain.js';

const { min, max, abs, floor, ceil, sqrt, sin, cos, hypot } = Math;
const step = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const NEAR = .08, CHUNK = 20, STEPS = [1, 2, 5];
const COATS = [[.8,.69,.55],[.94,.92,.89],[.36,.35,.345],[.44,.206,.092],[.084,.063,.055],[.74,.404,.153],[.74,.504,.425],[.31,.319,.39]];
const HORIZON = [[1,.84,.74],[.88,.31,.18],[.29,.44,.55],[.12,.19,.29],[.12,.19,.29]];
// 아래에서 받는 빛, 위에서 받는 빛, 해·달빛 (경량판 셰이더와 같은 색조)
const LIGHTS = [
  [[.39,.28,.33],[.65,.75,.95],[.93,.75,.47]],
  [[1.12,.68,.66],[.38,.32,.50],[1,.48,.24]],
  [[.087,.147,.23],[.211,.355,.555],[.33,.46,.56]],
  [[.62,.54,.43],[.84,.86,.83],[.16,.15,.13]],
  [[.34,.30,.33],[.52,.55,.62],[.12,.14,.17]],
];
// 밝기 압축(제곱근)을 표로 만들어 삼각형마다 다시 계산하지 않는다.
const TONE = new Uint8Array(2048);
for (let i = 0; i < 2048; i++) { const c = i / 512; TONE[i] = 255 * min(1, sqrt(c / (.82 + .52 * c))); }
const tone = (c) => TONE[c <= 0 ? 0 : c >= 3.998 ? 2047 : c * 512 | 0];

// 유배지 운동장의 여섯 투광등 중 가장 가까운 등의 세기
export function flood(x, z) {
  const u = abs(.87758 * x - .47943 * z), v = abs(.47943 * x + .87758 * z);
  return 160 / (1272 + u * u + v * v - 68 * max(v, u * .866025 + v * .5));
}
// 유배동 실내 빛: 벽등, 가운데 바닥 조명, 붉은 눈의 반사광
export function hallLight(t, x, y, z, ny, out) {
  y -= 2; z -= HALL.z;
  const u = abs(x), v = abs(z), wall = .36 + .64 * step(0, 1.8, y) * (1 - step(7.4, 9.6, y));
  const side = wall * (.37 + .55 * (1 - step(0, 4.5, abs(u - 7.25))) + .52 * (1 - step(0, 3.7, hypot(u - 10.6, v - 3.1))));
  const eye = 1 - step(1, 7.7, hypot(x, y - 4.23, z + 9.1)), base = .87 + .13 * ny, top = t === 33 ? .4 + max(ny, 0) : 0;
  const floor = t === 35 || (t === 30 && y < .1 && ny > .9), edge = floor ? .45 + .55 * step(0, 1.9, min(11 - u, 10 - v)) : 1, spot = floor ? 1 - step(1.6, 7.6, hypot(x, z)) : 0;
  out[0] = (.36 * base + .93 * side + .44 * eye + .88 * top) * edge + .76 * spot;
  out[1] = (.36 * base + .86 * side + .105 * eye + .82 * top) * edge + .72 * spot;
  out[2] = (.41 * base + .79 * side + .062 * eye + .74 * top) * edge + .66 * spot;
}

const floats = new Float32Array(1), bits = new Int32Array(floats.buffer);

// 삼각형마다 평균 색·법선·재질을 뽑아 둔다.
export function faces(mesh) {
  const v = mesh.v, n = v.length / 10, t = mesh.i.length / 3;
  const pos = new Float32Array(n * 3), idx = Uint32Array.from(mesh.i);
  const col = new Float32Array(t * 3), nrm = new Float32Array(t * 3), mid = new Float32Array(t * 3), mat = new Uint8Array(t);
  let r2 = 0;
  for (let k = 0, j = 0; k < v.length; k += 10, j += 3) {
    pos[j] = v[k]; pos[j + 1] = v[k + 1]; pos[j + 2] = v[k + 2];
    r2 = max(r2, v[k] ** 2 + v[k + 1] ** 2 + v[k + 2] ** 2);
  }
  for (let f = 0; f < t; f++) {
    const a = idx[f * 3] * 10, b = idx[f * 3 + 1] * 10, c = idx[f * 3 + 2] * 10;
    let l = 0;
    for (let k = 0; k < 3; k++) {
      mid[f * 3 + k] = (v[a + k] + v[b + k] + v[c + k]) / 3;
      nrm[f * 3 + k] = v[a + 3 + k] + v[b + 3 + k] + v[c + 3 + k];
      col[f * 3 + k] = (v[a + 6 + k] + v[b + 6 + k] + v[c + 6 + k]) / 3;
      l += nrm[f * 3 + k] ** 2;
    }
    l = 1 / (sqrt(l) || 1);
    for (let k = 0; k < 3; k++) nrm[f * 3 + k] *= l;
    mat[f] = v[a + 9] + .5;
  }
  return { pos, idx, col, nrm, mid, mat, radius: sqrt(r2), looks: null };
}

// 멀리서 볼 메시: 가까운 정점을 격자 한 칸으로 모으고 납작해진 삼각형을 버린다.
export function simplify(m, cells) {
  const size = m.radius / cells, seen = new Map(), at = new Uint32Array(m.pos.length / 3), pos = [];
  for (let i = 0; i < at.length; i++) {
    const [x, y, z] = [0, 1, 2].map((k) => Math.round(m.pos[i * 3 + k] / size) + 512), key = (x * 1024 + y) * 1024 + z;
    let id = seen.get(key);
    if (id === undefined) { seen.set(key, id = pos.length / 3); pos.push(m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]); }
    at[i] = id;
  }
  const idx = [], keep = [], used = new Set(), n = pos.length / 3;
  for (let f = 0; f < m.mat.length; f++) {
    const a = at[m.idx[f * 3]], b = at[m.idx[f * 3 + 1]], c = at[m.idx[f * 3 + 2]];
    if (a === b || b === c || a === c) continue;
    const lo = min(a, b, c), hi = max(a, b, c), key = (lo * n + a + b + c - lo - hi) * n + hi;
    if (used.has(key)) continue;
    used.add(key); idx.push(a, b, c); keep.push(f);
  }
  const pick = (src) => { const out = new Float32Array(keep.length * 3); keep.forEach((f, j) => { for (let k = 0; k < 3; k++) out[j * 3 + k] = src[f * 3 + k]; }); return out; };
  return { pos: Float32Array.from(pos), idx: Uint32Array.from(idx), col: pick(m.col), nrm: pick(m.nrm), mid: pick(m.mid),
    mat: Uint8Array.from(keep, (f) => m.mat[f]), radius: m.radius, looks: null };
}

// 초경량 화면은 면 단위 색상을 미리 계산한다. 각막 좌표로 아기 양의
// 눈동자와 작은 반사광을 남긴다. 토끼의 기존 눈 색은 그대로 둔다.
export function eyeTone(u,v,w,c){
  if(w<1.5) return [.022,.01,.006][c];
  const glint=Math.exp(-30*((u+.22)**2+(v-.33)**2));
  const iris=step(.75,1.1,hypot(u*1.29,v*1.87))*(1-step(.73,.99,hypot(u,v)));
  return [.009,.005,.004][c]+[.13,.055,.018][c]*iris*(.81-.65*v)+glint*1.5;
}

// 토끼의 털색·목도리색 (rabbit.js의 rabbitPaintGL과 같은 식)
function painted(m, look) {
  m.looks ??= new Map();
  let out = m.looks.get(look);
  if (out) return out;
  out = m.col.slice(); m.looks.set(look, out);
  const coat = COATS[look & 7], hue = ((look >> 3) & 7) * .125 + .02;
  for (let f = 0; f < m.mat.length; f++) {
    const t = m.mat[f], k = f * 3, r = m.col[k], g = m.col[k + 1], b = m.col[k + 2];
    for (let c = 0; c < 3; c++) {
      if (t === 10) out[k + c] = r * (.08 + .75 * min(1, max(0, abs((hue + [0, .667, .333][c]) % 1 * 6 - 3) - 1)));
      else if (t === 17) out[k + c] = eyeTone(r,g,b,c);
      else if (t === 6 || (t >= 14 && t <= 16)) {
        const base = coat[c] * (1 + [.08, -.03, -.13][c] * b), tip = (t === 15 ? [.92, .34, .28] : [.94, .87, .76])[c];
        out[k + c] = r * (base + (tip - base) * g);
      }
    }
  }
  return out;
}

export function createPlain(canvas) {
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('2D canvas unavailable');
  const R = { gl: true, plain: true, realms: {}, dyn: [], stats: { gpu: 0, gpuN: 0, tris: 0, below: 0, gpuHist: new Float32Array(600) } };
  const proj = new Float32Array(16), view = new Float32Array(16), A = new Float64Array(9), M = new Float64Array(12);
  let W = 0, H = 0, image, C, Z, tris = 0;
  // 정점 임시 공간: 잘리기 전 좌표(cx, cy, cw)와 화면 좌표(sx, sy, iz)
  let room = 0, cx, cy, cw, sx, sy, iz;
  function reserve(n) {
    if (n <= room) return;
    room = max(n, room * 2, 4096);
    [cx, cy, cw, sx, sy, iz] = Array.from({ length: 6 }, () => new Float32Array(room));
  }
  function size(w, h) {
    if (w === W && h === H && image) return;
    W = w; H = h; image = ctx.createImageData(W, H);
    C = new Uint32Array(image.data.buffer); Z = new Float32Array(W * H);
  }

  // 한 가지 색으로 채운다. shade가 있으면 색 대신 이미 그린 바닥을 어둡게 한다(토끼 그림자).
  function fill(ax, ay, az, bx, by, bz, dx, dy, dz, color, shade) {
    let t;
    if (ay > by) { t = ax; ax = bx; bx = t; t = ay; ay = by; by = t; t = az; az = bz; bz = t; }
    if (by > dy) { t = bx; bx = dx; dx = t; t = by; by = dy; dy = t; t = bz; bz = dz; dz = t; }
    if (ay > by) { t = ax; ax = bx; bx = t; t = ay; ay = by; by = t; t = az; az = bz; bz = t; }
    const y0 = max(0, ceil(ay - .5)), y1 = min(H, ceil(dy - .5));
    if (y0 >= y1) return;
    const area = (bx - ax) * (dy - ay) - (dx - ax) * (by - ay);
    if (area > -1e-6 && area < 1e-6) return;
    const zx = ((bz - az) * (dy - ay) - (dz - az) * (by - ay)) / area, zy = ((dz - az) * (bx - ax) - (bz - az) * (dx - ax)) / area;
    const long = (dx - ax) / (dy - ay), s1 = (bx - ax) / (by - ay), s2 = (dx - bx) / (dy - by);
    for (let y = y0; y < y1; y++) {
      const v = y + .5, e = ax + long * (v - ay), g = v < by ? ax + s1 * (v - ay) : bx + s2 * (v - by);
      const l = area > 0 ? e : g, r = area > 0 ? g : e;
      const x0 = l > .5 ? ceil(l - .5) : 0, x1 = r < W ? ceil(r - .5) : W;
      if (x0 >= x1) continue;
      let z = az + zx * (x0 + .5 - ax) + zy * (v - ay), o = y * W + x0;
      const end = y * W + x1;
      if (shade) {
        for (; o < end; o++, z += zx) if (z > Z[o]) { const p = C[o]; C[o] = 0xff000000 | (((p & 0xff00ff) * 148 >>> 8) & 0xff00ff) | (((p & 0xff00) * 148 >>> 8) & 0xff00); }
      } else for (; o < end; o++, z += zx) if (z > Z[o]) { Z[o] = z; C[o] = color; }
    }
  }
  const px = new Float64Array(5), py = new Float64Array(5), pw = new Float64Array(5);
  // 카메라 뒤로 넘어가는 삼각형은 앞쪽만 남긴다.
  function clipped(a, b, c, color, shade) {
    const ids = [a, b, c]; let n = 0;
    for (let k = 0; k < 3; k++) {
      const p = ids[k], q = ids[(k + 1) % 3], front = cw[p] >= NEAR;
      if (front) { px[n] = cx[p]; py[n] = cy[p]; pw[n++] = cw[p]; }
      if (front !== cw[q] >= NEAR) { const u = (NEAR - cw[p]) / (cw[q] - cw[p]); px[n] = cx[p] + (cx[q] - cx[p]) * u; py[n] = cy[p] + (cy[q] - cy[p]) * u; pw[n++] = NEAR; }
    }
    for (let k = 0; k < n; k++) { px[k] = (px[k] / pw[k] * .5 + .5) * W; py[k] = (.5 - py[k] / pw[k] * .5) * H; pw[k] = 1 / pw[k]; }
    for (let k = 2; k < n; k++) fill(px[0], py[0], pw[0], px[k - 1], py[k - 1], pw[k - 1], px[k], py[k], pw[k], color, shade);
  }
  // 화면에 걸치는 삼각형인가 (0 밖, 1 안, 2 카메라를 가로지름)
  function seen(a, b, c) {
    const wa = cw[a], wb = cw[b], wc = cw[c];
    if (wa < NEAR || wb < NEAR || wc < NEAR) return wa < NEAR && wb < NEAR && wc < NEAR ? 0 : 2;
    const xa = sx[a], xb = sx[b], xc = sx[c], ya = sy[a], yb = sy[b], yc = sy[c];
    return (xa < 0 && xb < 0 && xc < 0) || (xa > W && xb > W && xc > W) || (ya < 0 && yb < 0 && yc < 0) || (ya > H && yb > H && yc > H) ? 0 : 1;
  }
  function draw(a, b, c, how, color, shade) {
    tris++;
    if (how === 1) fill(sx[a], sy[a], iz[a], sx[b], sy[b], iz[b], sx[c], sy[c], iz[c], color, shade);
    else clipped(a, b, c, color, shade);
  }
  function project(j, x, y, w) {
    cx[j] = x; cy[j] = y; cw[j] = w;
    if (w >= NEAR) { const i = 1 / w; iz[j] = i; sx[j] = (x * i * .5 + .5) * W; sy[j] = (.5 - y * i * .5) * H; }
  }

  let winter = false, lights, horizon;
  let id = 0, fogEnd = 185, fogR = 0, fogG = 0, fogB = 0, now = 0;
  const pack = (r, g, b, w) => {
    const f = id > 2 ? 0 : .86 * step(7, fogEnd, w), k = 1 - f;
    return 0xff000000 | (b * k + fogB * f) << 16 | (g * k + fogG * f) << 8 | (r * k + fogR * f);
  };

  const lamp = [0, 0, 0];
  // 인스턴스 하나: s[k..k+7] = 위치, 방향, 크기, 외형 번호
  function instance(p, s, k, m, vp, sun) {
    const yaw = s[k + 3], S = s[k + 7];
    let look = -1, glow = 0, pitch = 0, roll = 0;
    if (S <= -1024) { // player.js가 담은 관절·성장 단계
      floats[0] = -S; const b = bits[0] & 0x7fffff;
      look = b >> 17; glow = ((bits[0] >> 23) - 137) * .1; pitch = ((b & 255) - 128) * .01; roll = (((b >> 8) & 511) - 256) / 80;
    }
    const cp = cos(pitch), sp = sin(pitch), cr = cos(roll), sr = sin(roll), cq = cos(yaw), sq = sin(yaw);
    for (let j = 0; j < 3; j++) { // 기준축을 앞뒤 → 좌우 → 방향 순서로 돌린다
      const x = j === 0 ? 1 : 0, y0 = j === 1 ? 1 : 0, z0 = j === 2 ? 1 : 0;
      const y = cp * y0 - sp * z0, z = sp * y0 + cp * z0, u = cr * x - sr * y;
      A[j] = cq * u + sq * z; A[3 + j] = sr * x + cr * y; A[6 + j] = -sq * u + cq * z;
    }
    for (let r = 0; r < 3; r++) {
      const q = r === 2 ? 3 : r;
      for (let j = 0; j < 3; j++) M[r * 4 + j] = (vp[q] * A[j] + vp[4 + q] * A[3 + j] + vp[8 + q] * A[6 + j]) * s[k + 4 + j];
      M[r * 4 + 3] = vp[q] * s[k] + vp[4 + q] * s[k + 1] + vp[8 + q] * s[k + 2] + vp[12 + q];
    }
    const { pos, idx, nrm, mid, mat } = m, n = pos.length / 3;
    reserve(n);
    for (let j = 0, i = 0; j < n; j++, i += 3) {
      const x = pos[i], y = pos[i + 1], z = pos[i + 2];
      project(j, M[0] * x + M[1] * y + M[2] * z + M[3], M[4] * x + M[5] * y + M[6] * z + M[7], M[8] * x + M[9] * y + M[10] * z + M[11]);
    }
    const col = look >= 0 ? painted(m, look) : m.col, vary = look >= 0 ? 1 : .89 + .22 * (S * 7.31 - floor(S * 7.31));
    const lx = A[0] * sun[0] + A[3] * sun[1] + A[6] * sun[2], ly = A[1] * sun[0] + A[4] * sun[1] + A[7] * sun[2], lz = A[2] * sun[0] + A[5] * sun[1] + A[8] * sun[2];
    const [low, high, key] = lights, sodium = id === 2 ? flood(s[k], s[k + 2]) : 0;
    for (let f = 0, i = 0; f < mat.length; f++, i += 3) {
      const a = idx[i], b = idx[i + 1], c = idx[i + 2], how = seen(a, b, c);
      if (!how) continue;
      const t = mat[f];
      if (t === 13) continue; // 촘촘한 철망은 기둥만 그린다
      const nx = nrm[i], ny = nrm[i + 1], nz = nrm[i + 2];
      const up = .5 + .5 * (A[3] * nx + A[4] * ny + A[5] * nz), sunlit = max(0, lx * nx + ly * ny + lz * nz), w = max(NEAR, (cw[a] + cw[b] + cw[c]) / 3);
      let r = col[i], g = col[i + 1], e = col[i + 2];
      if (winter && t === STAR) {
        const lit = step(.91, 1, R.winterLight ?? 1);
        r = .48 + 3 * lit; g = .18 + 1.52 * lit; e = .025 + .37 * lit;
      } else if (t === 5 || t === 25) { const k2 = t === 5 ? 2.9 : 1.7; r *= k2; g *= k2; e *= k2; }
      else if (t === 12) { // 일렁이는 포털
        const q = hypot(mid[i], mid[i + 1] - 3.2), u = (.5 + .5 * sin(10 * q - 3 * now + sin(mid[i] * 3 + now) * cos(mid[i + 1] * 4))) ** 2, d = id === 0;
        r = (d ? .84 : .09) * (1 - u) + 2 * u; g = (d ? .028 : .42) * (1 - u) + 1.2 * u; e = (d ? .01 : 1) * (1 - u) + .35 * u;
      } else if (look >= 0) {
        const q = .5 + .42 * up + .31 * sunlit + (id > 2 ? .08 : 0), halo = t === 10 || t === 17 ? 0 : glow * .16;
        r = r * q + halo; g = g * q + halo * .64; e = e * q + halo * .22;
      } else if (id === 2 && t >= 30 && t <= 35 && t !== 32) {
        const X = mid[i] * s[k + 4], Y = mid[i + 1] * s[k + 5], V = mid[i + 2] * s[k + 6];
        if (t === 34) { r = .6; g = .06; e = .015; } // 붉은 눈
        else {
          hallLight(t, s[k] + A[0] * X + A[1] * Y + A[2] * V, s[k + 1] + A[3] * X + A[4] * Y + A[5] * V, s[k + 2] + A[6] * X + A[7] * Y + A[8] * V, 2 * up - 1, lamp);
          r *= .915 * lamp[0]; g *= .915 * lamp[1]; e *= .915 * lamp[2];
          const grey = (.2126 * r + .7152 * g + .0722 * e) * .42; r = r * .58 + grey; g = g * .58 + grey; e = e * .58 + grey;
        }
      } else if (id === 2 && t === 32) { r *= 1.6; g *= 1.6; e *= 1.6;
      } else {
        // 실내는 가까울수록 밝게 해 깊이를 알아보기 쉽게 한다.
        const near = id > 2 ? .5 / (1 + w * w * .012) : 0, q = t < 10 ? vary : 1;
        r *= q * (low[0] + (high[0] - low[0]) * up + key[0] * sunlit + near + sodium);
        g *= q * (low[1] + (high[1] - low[1]) * up + key[1] * sunlit + near + sodium * .54);
        e *= q * (low[2] + (high[2] - low[2]) * up + key[2] * sunlit + near + sodium * .21);
      }
      draw(a, b, c, how, pack(tone(r), tone(g), tone(e), w), false);
    }
  }

  // ── 지형: 20m 조각마다 가까우면 1m, 멀면 2m·5m 간격으로 그린다 ──
  function soil(K, k, x, y, z, ny, light, out) {
    const m = abs(x) < 165 && abs(z) < 165 ? K.W.surfaceMask(x, z) : [0, 0, 0, 0];
    const blend = (a, b, t) => { for (let k = 0; k < 3; k++) a[k] += (b[k] - a[k]) * t; return a; };
    if (K.winter) return snowSoil(m, x, z, ny, light, out);
    let c;
    if (K.id === 0) {
      c = blend([.16, .39, .085], [.49, .64, .16], m[3]); blend(c, [.80, .66, .42], m[2]);
      c = blend([.44, .38, .49], c, step(.48, .78, ny)); blend(c, [.95, .88, .78], m[1]); blend(c, [.72, .49, .27], m[0] * .8);
    } else if (K.id === 1) {
      c = blend([.088, .073, .098], [.235, .167, .124], m[0]); blend(c, [.107, .09, .12], m[1]);
      const heat = 1 - step(-14, -5, y);
      const glow = K.lanterns[k] * 1.03, pool = m[2] * 1.2, seam = hypot(x, z - 40) < 40 ? .05 : 0; // 등불, 업경대 못, 계단 틈의 잔열
      for (let a = 0; a < 3; a++) c[a] *= 1.03 * (.42 + .58 * ny);
      c[0] += .35 * heat + .43 * glow + 1.44 * pool + seam; c[1] += .049 * heat + .125 * glow + .23 * pool + seam * .2; c[2] += .008 * heat + .017 * glow + .018 * pool;
      out[0] = c[0]; out[1] = c[1]; out[2] = c[2]; return;
    } else { c = blend([.12, .15, .20], [.35, .395, .43], m[0]); blend(c, [.89, .60, .13], m[1]); blend(c, [.14, .16, .19], m[2]); }
    for (let a = 0; a < 3; a++) out[a] = c[a] * light[a];
  }
  function chunk(K, q, lod, sun) {
    const kept = K.ground[lod][q];
    if (kept) return kept;
    const { n, res, half } = K.W.HF, h = K.W.HGRID, s = STEPS[lod], side = CHUNK / s, row = side + 1;
    const x0 = q % K.span * CHUNK, z0 = floor(q / K.span) * CHUNK, count = row * row + side * 4;
    const pos = new Float32Array(count * 3), tint = new Float32Array(row * row * 3), idx = [], rgb = [];
    const [low, high, key] = lights, c = [0, 0, 0], light = [0, 0, 0];
    for (let j = 0, o = 0; j < row; j++) for (let i = 0; i < row; i++, o += 3) {
      const gx = x0 + i * s, gz = z0 + j * s, k = gz * n + gx;
      let nx = h[k - (gx ? 1 : 0)] - h[k + (gx < n - 1 ? 1 : 0)], nz = h[k - (gz ? n : 0)] - h[k + (gz < n - 1 ? n : 0)], ny = 2 * res;
      const l = hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
      const up = .5 + .5 * ny, d = max(0, nx * sun[0] + ny * sun[1] + nz * sun[2]);
      for (let a = 0; a < 3; a++) light[a] = low[a] + (high[a] - low[a]) * up + key[a] * d + (K.id === 2 ? flood(gx * res - half, gz * res - half) * [1, .54, .21][a] : 0);
      pos[o] = gx * res - half; pos[o + 1] = h[k]; pos[o + 2] = gz * res - half;
      soil(K, k, pos[o], h[k], pos[o + 2], ny, light, c); tint.set(c, o);
    }
    const face = (a, b, d) => {
      const speck = .93 + .14 * ((sin(pos[a * 3] * 12.99 + pos[a * 3 + 2] * 78.23 + (d - b)) * 43758.5) % 1);
      idx.push(a, b, d);
      for (let k = 0; k < 3; k++) rgb.push(tone((tint[a * 3 + k] + tint[b * 3 + k] + tint[d * 3 + k]) / 3 * speck));
    };
    const cut = K.W.CLOUD_Y - 3;
    for (let j = 0; j < side; j++) for (let i = 0; i < side; i++) {
      const a = j * row + i, b = a + 1, d = a + row, e = d + 1;
      if (max(pos[a * 3 + 1], pos[b * 3 + 1], pos[d * 3 + 1], pos[e * 3 + 1]) < cut) continue;
      face(a, d, b); face(b, d, e);
    }
    // 간격이 다른 이웃 조각 사이로 하늘이 비치지 않게 가장자리를 아래로 접는다.
    const last = side * row;
    for (let e = 0, o = row * row; e < 4; e++) for (let i = 0; i < side; i++, o++) {
      const at = (t) => e === 0 ? t : e === 1 ? last + t : e === 2 ? t * row : t * row + side, a = at(i), b = at(i + 1);
      pos[o * 3] = (pos[a * 3] + pos[b * 3]) / 2; pos[o * 3 + 2] = (pos[a * 3 + 2] + pos[b * 3 + 2]) / 2;
      pos[o * 3 + 1] = min(pos[a * 3 + 1], pos[b * 3 + 1]) - 1.5;
      if (idx.length && max(pos[a * 3 + 1], pos[b * 3 + 1]) > cut) { idx.push(a, b, o); for (let k = 0; k < 3; k++) rgb.push(tone((tint[a * 3 + k] + tint[b * 3 + k]) / 2)); }
    }
    let lo = Infinity, hi = -Infinity;
    for (let k = 1; k < pos.length; k += 3) { lo = min(lo, pos[k]); hi = max(hi, pos[k]); }
    return K.ground[lod][q] = { pos, idx: Uint16Array.from(idx), rgb: Uint8Array.from(rgb), y: (lo + hi) / 2, r: hypot(CHUNK * res * .71, (hi - lo) / 2) };
  }
  function visible(dx, dy, dz, r) {
    const depth = -(dx * view[2] + dy * view[6] + dz * view[10]);
    if (depth < -r || abs(dx * view[0] + dz * view[8]) * proj[0] > depth + r * hypot(1, proj[0]) ||
      abs(dx * view[1] + dy * view[5] + dz * view[9]) * proj[5] > depth + r * hypot(1, proj[5])) return -1;
    return max(NEAR, depth);
  }
  function terrain(K, vp, x, y, z, sun) {
    const { res, half } = K.W.HF, q = R.quality ?? .55, one = 9 + 15 * q, two = 30 + 38 * q;
    for (let c = 0; c < K.span * K.span; c++) {
      const mx = (c % K.span + .5) * CHUNK * res - half, mz = (floor(c / K.span) + .5) * CHUNK * res - half;
      const flat = max(0, hypot(mx - x, mz - z) - CHUNK * res * .5), lod = flat < one ? 0 : flat < two ? 1 : 2;
      const rough = K.ground[lod][c], t = rough || (visible(mx - x, 0, mz - z, 60) < 0 ? null : chunk(K, c, lod, sun));
      if (!t || !t.idx.length || visible(mx - x, t.y - y, mz - z, t.r) < 0) continue;
      const { pos, idx, rgb } = t, n = pos.length / 3;
      reserve(n);
      for (let j = 0, i = 0; j < n; j++, i += 3) {
        const X = pos[i], Y = pos[i + 1], V = pos[i + 2];
        project(j, vp[0] * X + vp[4] * Y + vp[8] * V + vp[12], vp[1] * X + vp[5] * Y + vp[9] * V + vp[13], vp[3] * X + vp[7] * Y + vp[11] * V + vp[15]);
      }
      for (let i = 0; i < idx.length; i += 3) {
        const a = idx[i], b = idx[i + 1], d = idx[i + 2], how = seen(a, b, d);
        if (how) draw(a, b, d, how, pack(rgb[i], rgb[i + 1], rgb[i + 2], max(NEAR, cw[a])), false);
      }
    }
  }
  function shadow(K, vp, x, y, z, r) {
    const ground = K.W.floorAt ? K.W.floorAt(x, z, y) : K.W.groundY(x, z);
    if (y - ground > 5) return;
    for (let j = 0; j < 9; j++) {
      const X = j ? x + r * cos(j * Math.PI / 4) : x, V = j ? z + r * sin(j * Math.PI / 4) : z;
      const Y = (K.W.floorAt ? ground : max(ground - .3, min(ground + .3, K.W.groundY(X, V)))) + .06;
      project(j, vp[0] * X + vp[4] * Y + vp[8] * V + vp[12], vp[1] * X + vp[5] * Y + vp[9] * V + vp[13], vp[3] * X + vp[7] * Y + vp[11] * V + vp[15]);
    }
    for (let j = 1; j < 9; j++) { const b = j % 8 + 1, how = seen(0, j, b); if (how) draw(0, j, b, how, 0, true); }
  }

  // ── 하늘과 바다: 8점마다 색을 구하고 사이는 이어서 칠한다 ──
  let noise;
  const cloud = (u, v, k) => { const n = noise.n, a = ((u * n | 0) & n - 1), b = ((v * n | 0) & n - 1); return noise.px[(b * n + a) * 4 + k]; };
  const paint = [0, 0, 0];
  function sky(K, dx, dy, dz, y, x, z, sun) {
    const h = horizon, sea = K.W.CLOUD_Y;
    if (id > 2) { paint[0] = h[0]; paint[1] = h[1]; paint[2] = h[2]; return; }
    let r, g, b;
    if (dy < -.002 && y > sea) {
      const t = (sea - y) / dy, px = x + dx * t, pz = z + dz * t, k = step(.002, .16, -dy);
      const a = cloud(px * .0105 + now * .0016, pz * .0105 + now * .0008, 0), s = step(.35, .75, a);
      if (winter) { r = .57 + .43 * s; g = .76 + .23 * s; b = .96 - .01 * s; }
      else if (id === 0) { r = .62 + .38 * s; g = .62 + .31 * s; b = .80 + .07 * s; }
      else if (id === 1) { const hot = 1 - step(.0, .09, abs(cloud(px * .021 + now * .002, pz * .021, 2) - .5)); r = .30 + .1 * s + .6 * hot; g = .17 + .03 * s + .3 * hot; b = .2 + .02 * s; }
      else { r = .17 + .1 * s; g = .33 + .16 * s; b = .43 + .15 * s; }
      r = h[0] + (r - h[0]) * k; g = h[1] + (g - h[1]) * k; b = h[2] + (b - h[2]) * k;
    } else {
      const up = max(0, dy), s = max(0, dx * sun[0] + dy * sun[1] + dz * sun[2]), k = sqrt(up);
      if (winter) return winterSky(dx, up, dz, s, now, paint, cloud);
      if (id === 0) {
        const a = 1 - Math.exp(-up * 8), c = step(.04, .8, up); r = 1 - .53 * a; g = .84 - .15 * a; b = .74 + .23 * a;
        r += (.13 - r) * c; g += (.38 - g) * c; b += (.84 - b) * c;
        const u = dx / (.13 + up) * .155 + now * .0011, v = dz / (.13 + up) * .155 + now * .0004;
        const cover = step(.56, .74, cloud(u, v, 0) * .7 + cloud(u, v, 2) * .36) * step(.05, .28, up) * .9;
        r += (.99 - r) * cover; g += (.94 - g) * cover; b += (.92 - b) * cover;
      } else if (id === 1) {
        const a = step(0, .39, up); r = .934 - .825 * a; g = .327 - .26 * a; b = .147 + .013 * a;
        const c = step(.4, .8, cloud(dx * 1.6 / (.32 + up) + now * .003, dz * 1.6 / (.32 + up), 0)) * .5; r += (.3 - r) * c; g += (.1 - g) * c; b += (.11 - b) * c;
        const m = hypot(dx + .27, dy - .206, dz + .94) / .112; // 붉은 달
        if (m < 1) { r = 1; g = .5 + .1 * dy; b = .2; } else { const e = .3 / (1 + 6 * (m - 1)); r += e; g += e * .3; }
        const f = step(0, .07, up); r = h[0] + (r - h[0]) * f; g = h[1] + (g - h[1]) * f; b = h[2] + (b - h[2]) * f;
      } else { r = h[0] + (.022 - h[0]) * k; g = h[1] + (.055 - h[1]) * k; b = h[2] + (.14 - h[2]) * k; }
      if (id !== 1) { const e = .38 * s ** 16 + .49 * s ** 220 + (s > .9987 ? 1 : 0); r += e * (id ? .57 : 1); g += e * (id ? .77 : .79); b += e * (id ? 1 : .44); }
    }
    paint[0] = r; paint[1] = g; paint[2] = b;
  }
  const over = (c) => c <= 0 ? 0 : c >= 1 ? 65280 : c * 65280 | 0;
  function backdrop(K, x, y, z, sun) {
    const ax = 1 / proj[0], ay = 1 / proj[5];
    const at = (u, v) => { // 화면 점 → 시선 방향
      const a = (u / W * 2 - 1) * ax, b = (1 - v / H * 2) * ay;
      const dx = view[0] * a + view[1] * b - view[2], dy = view[4] * a + view[5] * b - view[6], dz = view[8] * a + view[9] * b - view[10], l = 1 / hypot(dx, dy, dz);
      sky(K, dx * l, dy * l, dz * l, y, x, z, sun);
    };
    for (let row = 0; row < H; row += 2) for (let from = 0, ready = false, r, g, b; from < W; from += 8) {
      const n = min(8, W - from);
      let open = false;
      for (let j = row; j < min(H, row + 2) && !open; j++) for (let o = j * W + from, e = o + n; o < e; o++) if (Z[o] === 0) { open = true; break; }
      if (!open) { ready = false; continue; }
      if (!ready) { at(from, row + 1); r = over(paint[0]); g = over(paint[1]); b = over(paint[2]); }
      at(from + 8, row + 1);
      const r1 = over(paint[0]), g1 = over(paint[1]), b1 = over(paint[2]), dr = (r1 - r) >> 3, dg = (g1 - g) >> 3, db = (b1 - b) >> 3;
      for (let i = 0; i < n; i++, r += dr, g += dg, b += db) {
        const c = 0xff000000 | (b >> 8) << 16 | (g >> 8) << 8 | r >> 8, o = row * W + from + i;
        if (Z[o] === 0) C[o] = c;
        if (row + 1 < H && Z[o + W] === 0) C[o + W] = c;
      }
      r = r1; g = g1; b = b1; ready = true;
    }
  }

  // 화면에서 작게 보이는 물건은 그 크기에 맞게 정점을 줄인 메시를 쓴다. 처음 필요할 때 만든다.
  const CELLS = [48, 20, 7];
  function detail(p, pixels) {
    let lod = 0;
    while (lod < 3 && pixels < CELLS[lod] * 1.4) lod++;
    if (!lod || p.levels[0].mat.length < 40) return p.levels[0];
    return p.levels[lod] ??= simplify(p.levels[0], CELLS[lod - 1]);
  }
  const part = (mesh) => ({ levels: [faces(mesh), null, null, null] });

  R.createRealm = (World, protos, S) => {
    noise ??= cloudNoise(128);
    const K = { name: S.name, W: World, id: { heaven: 0, hell: 1, exile: 2, lodge: 3, block: 4 }[S.name], protos: [] };
    if (!World.INDOORS) { K.span = (World.HF.n - 1) / CHUNK; K.ground = STEPS.map(() => []); }
    if (K.id === 1) K.lanterns = lanternField(protos, World.HF);
    K.winter = WINTER && K.id === 0;
    if (K.winter) protos = winterScene(K, protos);
    for (const { name, mesh, inst } of protos) if (inst.length) {
      const p = part(mesh);
      if (K.winter) snowPaint(name, p.levels[0]);
      K.protos.push({ ...p, name, src: inst });
    }
    if (World.POND) {
      const { x, z, rx, rz } = World.POND, v = [], i = [];
      for (let ring = 0; ring < 7; ring++) for (let j = 0; j < 32; j++) {
        const a = j * Math.PI / 16, k = ring / 6 * 1.14, deep = 1 - step(.35, 1, k), glint = .92 + .16 * ((ring * 5 + j * 3) % 4) / 3;
        if (K.winter) v.push(k * rx * cos(a), 0, k * rz * sin(a), 0, 1, 0, (.67 - .64 * deep) * glint, (.98 - .48 * deep) * glint, (.94 - .58 * deep) * glint, 20);
        else v.push(k * rx * cos(a), 0, k * rz * sin(a), 0, 1, 0, (.62 - .42 * deep) * glint, (.72 - .22 * deep) * glint, (.74 - .10 * deep) * glint, 20);
        if (ring) { const o = ring * 32 + j, u = ring * 32 + (j + 1) % 32; i.push(o - 32, o, u, o - 32, u, u - 32); }
      }
      K.protos.push({ ...part({ v, i }), name: 'water', src: new Float32Array([x, World.WATER_Y, z, 0, 1, 1, 1, 0]) });
    }
    return K;
  };
  R.addDynamic = (mesh, maxInst) => { const d = { ...part(mesh), arr: new Float32Array(maxInst * 8), count: 0 }; R.dyn.push(d); return d; };

  R.draw = (cam, sun, player, time, vp) => {
    const t0 = performance.now(), { x, y, z } = cam, K = R.realm;
    size(R.w, R.h); Z.fill(0); tris = 0; now = time; id = K.id; fogEnd = id === 0 ? 185 : 143;
    winter = K.winter; lights = winter ? moon : LIGHTS[id]; horizon = winter ? dusk : HORIZON[id];
    [fogR, fogG, fogB] = horizon.map((c) => c * 255);
    perspectiveRZ(proj, cam.fov, W / H, NEAR); lookAt(view, x, y, z, cam.tx, cam.ty, cam.tz); mul(vp, proj, view);
    const zoom = H / 2 * proj[5], reach = R.quality ?? .55;
    const each = (p, s, count) => {
      for (let k = 0; k < count * 8; k += 8) {
        const r = p.levels[0].radius * max(s[k + 4], s[k + 5], s[k + 6]), depth = visible(s[k] - x, s[k + 1] - y, s[k + 2] - z, r);
        if (depth < 0 || (s !== p.arr && depth > 32 + r * 60 * reach)) continue;
        const pixels = r * zoom / depth;
        if (pixels > 1.2) instance(p, s, k, detail(p, pixels), vp, sun);
      }
    };
    if (winter) facePlayer(K, player, time);
    // 가까운 것부터 그려 뒤에 가려질 점을 덜 칠한다.
    for (const d of R.dyn) each(d, d.arr, d.count);
    for (const p of K.protos) each(p, p.src, p.src.length / 8);
    if (K.ground) terrain(K, vp, x, y, z, sun);
    for (const d of R.bodies || []) for (let k = 0; k < d.count * 8; k += 8) shadow(K, vp, d.arr[k], d.arr[k + 1], d.arr[k + 2], .62 * d.arr[k + 4]);
    backdrop(K, x, y, z, sun);
    if (winter) winterFX(K, vp, cam, player, now, R.winterLight ?? 1, zoom, W, H, C, Z);
    ctx.putImageData(image, 0, 0);
    const s = R.stats, ms = performance.now() - t0;
    s.tris = tris; s.gpu = s.gpuN ? s.gpu * .9 + ms * .1 : ms; s.gpuHist[s.gpuN++ % 600] = ms;
  };
  return R;
}
