import { rng } from './math.js';

// 빈 공간을 향해 가지를 뻗는 성장법(space colonization). 가지마다 빛을 받을 자리를
// 하나씩 차지하므로, 규칙적으로 꽂은 가지와 달리 굵은 가지가 저절로 갈라진다.
const { cos, sin, PI } = Math;
export const add = (a, b, t = 1) => [a[0] + b[0] * t, a[1] + b[1] * t, a[2] + b[2] * t];
export const sub = (a, b) => add(a, b, -1);
export const mix = (a, b, t) => add(a, sub(b, a), t);
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const unit = (a) => { const d = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / d, a[1] / d, a[2] / d]; };
export const cross = ([x, y, z], [u, v, w]) => [y * w - z * v, z * u - x * w, x * v - y * u];
export const polar = (a, y = 0) => [cos(a), y, sin(a)];
export function side(d, a) {
  const u = unit(cross(d, Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0])), v = cross(d, u);
  return add([u[0] * cos(a), u[1] * cos(a), u[2] * cos(a)], v, sin(a));
}

// trunk: 처음 줄기 점들, goals: 가지가 닿아야 할 점들
export function colonize({ seed, trunk, goals, step, kill, lift = 0, wander = .25, girth, taper = 1.9 }) {
  const r = rng(seed ^ 0x5bd1), P = trunk.map((p) => [...p]), up = trunk.map((_, i) => i - 1), kids = trunk.map(() => []);
  for (let i = 1; i < trunk.length; i++) kids[i - 1].push(i);
  const near = goals.map(() => [Infinity, 0]);
  let alive = goals.map((_, i) => i), fresh = Math.max(0, trunk.length - 2);
  for (let turn = 0; turn < 170 && alive.length; turn++) {
    const pull = new Map(), end = P.length;
    alive = alive.filter((g) => {
      const q = goals[g], best = near[g];
      for (let k = fresh; k < end; k++) {
        const p = P[k], d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2;
        if (d < best[0]) { best[0] = d; best[1] = k; }
      }
      if (best[0] < kill * kill) return false;
      const w = unit(sub(q, P[best[1]])), a = pull.get(best[1]);
      pull.set(best[1], a ? add(a, w) : w);
      return true;
    });
    fresh = end;
    for (const [k, w] of pull) {
      const from = up[k] < 0 ? [0, 1, 0] : unit(sub(P[k], P[up[k]]));
      let d = add(unit(w), from, .35);
      d = unit(add(d, [(r() - .5) * wander, (r() - .5) * wander + lift, (r() - .5) * wander]));
      const q = add(P[k], d, step);
      // 양쪽에서 똑같이 당기는 자리에서는 같은 가지가 되풀이된다.
      if (kids[k].some((c) => (P[c][0] - q[0]) ** 2 + (P[c][1] - q[1]) ** 2 + (P[c][2] - q[2]) ** 2 < (step * .35) ** 2)) continue;
      kids[k].push(P.length); P.push(q); up.push(k); kids.push([]);
    }
    if (P.length === end) break;
  }
  const n = P.length, tips = new Float64Array(n);
  for (let k = n - 1; k >= 0; k--) {
    if (!kids[k].length) tips[k] = 1;
    if (up[k] >= 0) tips[up[k]] += tips[k];
    kids[k].sort((a, b) => tips[b] - tips[a]);
  }
  // 격자처럼 꺾인 자국을 펴되 갈라지는 자리는 함께 움직인다.
  for (let pass = 0; pass < 3; pass++) {
    const Q = P.map((p, k) => up[k] < 0 || !kids[k].length ? p : add(mix(p, P[up[k]], .25), sub(P[kids[k][0]], p), .25));
    for (let k = 2; k < n; k++) P[k] = Q[k];
  }
  // 굵기는 그 가지가 먹여 살리는 끝가지 수를 따른다.
  const R = Array.from(tips, (t) => girth * (t / tips[0]) ** (1 / taper));
  const chains = [];
  const open = [[0, -1]];
  while (open.length) {
    let [k, from] = open.pop();
    const ids = from < 0 ? [] : [from];
    while (k !== undefined) { ids.push(k); for (const c of kids[k].slice(1)) open.push([c, k]); k = kids[k][0]; }
    const rad = ids.map((i) => R[i]);
    if (from >= 0) rad[0] = Math.min(R[from] * .9, rad[1] * 1.35);
    for (let pass = 0; pass < 3; pass++) for (let i = 1; i < rad.length - 1; i++) rad[i] = (rad[i - 1] + 2 * rad[i] + rad[i + 1]) / 4;
    const tail = Math.min(6, rad.length - 1);
    for (let i = 0; i < tail; i++) rad[rad.length - 1 - i] *= .28 + .72 * i / tail;
    chains.push({ points: ids.map((i) => P[i]), radii: rad, trunk: from < 0 });
  }
  return { P, up, kids, tips, chains };
}

// 꽃과 잎이 붙을 자리마다 주변 밀도를 재서, 덩어리의 겉면 방향과 안쪽 그늘을 구한다.
export function volume(spots, reach, dense) {
  return spots.map((p) => {
    let n = [0, .35, 0], shade = 0;
    for (const q of spots) {
      const d = sub(q, p), l = Math.hypot(...d);
      if (l < 1e-6 || l > reach) continue;
      const w = 1 - l / reach;
      n = add(n, d, -w / l);
      shade += w * Math.max(0, .3 + .7 * d[1] / l);
    }
    return { n: unit(n), light: Math.exp(-shade / dense) };
  });
}

// 줄기 관. c = (둘레 0~1, 길이 m, 둘레 무늬 칸 수). 이음매는 정점을 겹쳐 무늬가 끊기지 않는다.
export function tube(m, points, radii, sides, mat, { shape, colour } = {}) {
  let u, along = 0;
  const cells = Math.max(3, Math.round(radii[0] * 34)), row = sides + 1;
  for (let j = 0; j < points.length; j++) {
    const d = unit(sub(points[j + 1] || points[j], points[j - 1] || points[j]));
    u = u ? unit(cross(cross(d, u), d)) : side(d, 0);
    const v = cross(d, u), start = m.count;
    if (j) along += Math.hypot(...sub(points[j], points[j - 1]));
    for (let k = 0; k <= sides; k++) {
      const a = (k % sides) * 2 * PI / sides, n = add([u[0] * cos(a), u[1] * cos(a), u[2] * cos(a)], v, sin(a));
      m.vert(add(points[j], n, radii[j] * (shape ? shape(a, points[j], along) : 1)), n, colour || [k / sides, along, cells], mat);
      if (j && k < sides) {
        const b = start + k;
        m.tri(b - row, b - row + 1, b); m.tri(b, b - row + 1, b + 1);
      }
    }
  }
}

// 굴곡을 밀어낸 뒤 실제 면에서 법선을 다시 구한다.
export function relax(m, from, to) {
  const sum = new Map(), key = (k) => m.v.slice(k * 10, k * 10 + 3).map((x) => x.toFixed(4)).join();
  for (let t = from; t < to; t += 3) {
    const id = [m.i[t], m.i[t + 1], m.i[t + 2]], p = id.map((k) => m.v.slice(k * 10, k * 10 + 3));
    const n = cross(sub(p[1], p[0]), sub(p[2], p[0]));
    for (const k of id) { const s = key(k); sum.set(s, add(sum.get(s) || [0, 0, 0], n)); }
  }
  for (const k of new Set(m.i.slice(from, to))) {
    const n = unit(sum.get(key(k))), old = m.v.slice(k * 10 + 3, k * 10 + 6), f = dot(n, old) < 0 ? -1 : 1;
    for (let i = 0; i < 3; i++) m.v[k * 10 + 3 + i] = n[i] * f;
  }
}

// 잔가지 그림 한 장. cell은 4×4 그림판의 칸 번호, tilt는 축을 따라 돌린 각도.
export function card(m, base, d, size, n, light, cell, mat, tilt, wide = 1) {
  const w = side(d, tilt), q = m.count, u = (cell % 4) / 4, v = Math.floor(cell / 4) / 4;
  for (const k of [0, 1, 3, 2]) {
    const t = k >> 1, b = k & 1, p = add(add(base, d, t * size), w, (b - .5) * size * wide);
    m.vert(p, n, [u + .002 + .246 * b, v + .248 - .246 * t, light * (.86 + .2 * t)], mat);
  }
  m.tri(q, q + 1, q + 2); m.tri(q, q + 2, q + 3);
}
