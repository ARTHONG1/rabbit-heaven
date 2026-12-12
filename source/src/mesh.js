// 메시 빌더: 위치(3) 법선(3) 색(3) 재질(1) = 10 float/정점
export class Mesh {
  constructor() { this.v = []; this.i = []; }
  get count() { return this.v.length / 10; }
  vert(p, n, c, m = 0) {
    this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], m);
    return this.count - 1;
  }
  tri(a, b, c) { this.i.push(a, b, c); }
  // 변환 함수 f(p)->[x,y,z], 법선은 같은 행렬의 회전부로
  merge(src, tf) {
    const base = this.count;
    for (let k = 0; k < src.v.length; k += 10) {
      const p = tf.p(src.v[k], src.v[k + 1], src.v[k + 2]);
      const n = tf.n(src.v[k + 3], src.v[k + 4], src.v[k + 5]);
      this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], src.v[k + 6], src.v[k + 7], src.v[k + 8], src.v[k + 9]);
    }
    for (const x of src.i) this.i.push(x + base);
  }
}

// 위치 (x,y,z), y축 회전 ry, 균일하지 않은 스케일 s
export function xf(x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0) {
  const c = Math.cos(ry), s = Math.sin(ry), cx = Math.cos(rx), sxr = Math.sin(rx);
  const rot = (a, b, d) => {
    const b2 = b * cx - d * sxr, d2 = b * sxr + d * cx;
    return [a * c + d2 * s, b2, -a * s + d2 * c];
  };
  return {
    p: (a, b, d) => { const r = rot(a * sx, b * sy, d * sz); return [r[0] + x, r[1] + y, r[2] + z]; },
    n: (a, b, d) => {
      const r = rot(a / sx, b / sy, d / sz); const l = Math.hypot(r[0], r[1], r[2]) || 1;
      return [r[0] / l, r[1] / l, r[2] / l];
    },
  };
}

// 회전체: 프로필 [[r,y],...] 를 y축으로 seg 등분
export function lathe(profile, seg, col, mat = 0, smoothN = true) {
  const m = new Mesh();
  for (let j = 0; j < profile.length - 1; j++) {
    const [r0, y0] = profile[j], [r1, y1] = profile[j + 1];
    const dr = r1 - r0, dy = y1 - y0, L = Math.hypot(dr, dy) || 1;
    const nr = dy / L, ny = -dr / L;
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
      const q = [];
      for (const [a, r, y] of [[a0, r0, y0], [a1, r0, y0], [a1, r1, y1], [a0, r1, y1]]) {
        const ca = Math.cos(a), sa = Math.sin(a);
        q.push(m.vert([r * ca, y, r * sa], smoothN ? [nr * ca, ny, nr * sa] : [nr * ca, ny, nr * sa], col, mat));
      }
      m.tri(q[0], q[2], q[1]); m.tri(q[0], q[3], q[2]);
    }
  }
  return m;
}

export function box(w, h, d, col, mat = 0) {
  const m = new Mesh();
  const hw = w / 2, hd = d / 2;
  const faces = [
    [[1, 0, 0], [[hw, 0, -hd], [hw, h, -hd], [hw, h, hd], [hw, 0, hd]]],
    [[-1, 0, 0], [[-hw, 0, hd], [-hw, h, hd], [-hw, h, -hd], [-hw, 0, -hd]]],
    [[0, 1, 0], [[-hw, h, -hd], [-hw, h, hd], [hw, h, hd], [hw, h, -hd]]],
    [[0, -1, 0], [[-hw, 0, hd], [-hw, 0, -hd], [hw, 0, -hd], [hw, 0, hd]]],
    [[0, 0, 1], [[hw, 0, hd], [hw, h, hd], [-hw, h, hd], [-hw, 0, hd]]],
    [[0, 0, -1], [[-hw, 0, -hd], [-hw, h, -hd], [hw, h, -hd], [hw, 0, -hd]]],
  ];
  for (const [n, ps] of faces) {
    const q = ps.map((p) => m.vert(p, n, col, mat));
    m.tri(q[0], q[1], q[2]); m.tri(q[0], q[2], q[3]);
  }
  return m;
}

export function cyl(r0, r1, h, seg, col, mat = 0) {
  return lathe([[0.0001, 0], [r0, 0], [r1, h], [0.0001, h]], seg, col, mat);
}

export function sphere(r, seg, col, mat = 0) {
  const p = [];
  for (let i = 0; i <= seg; i++) {
    const t = (i / seg) * Math.PI;
    p.push([Math.max(1e-4, Math.sin(t) * r), -Math.cos(t) * r]);
  }
  const m = new Mesh();
  // 구는 법선을 위치에서 직접
  for (let j = 0; j < seg; j++) for (let i = 0; i < seg * 2; i++) {
    const q = [];
    for (const [jj, ii] of [[j, i], [j, i + 1], [j + 1, i + 1], [j + 1, i]]) {
      const t = (jj / seg) * Math.PI, a = (ii / (seg * 2)) * Math.PI * 2;
      const n = [Math.sin(t) * Math.cos(a), -Math.cos(t), Math.sin(t) * Math.sin(a)];
      q.push(m.vert([n[0] * r, n[1] * r, n[2] * r], n, col, mat));
    }
    m.tri(q[0], q[2], q[1]); m.tri(q[0], q[3], q[2]);
  }
  return m;
}

// 원환체 (관측소 고리) — xz 평면
export function torus(R, r, segR, segr, col, mat = 0) {
  const m = new Mesh();
  const V = (i, j) => {
    const a = (i / segR) * Math.PI * 2, b = (j / segr) * Math.PI * 2;
    const n = [Math.cos(b) * Math.cos(a), Math.sin(b), Math.cos(b) * Math.sin(a)];
    return m.vert([(R + r * Math.cos(b)) * Math.cos(a), r * Math.sin(b), (R + r * Math.cos(b)) * Math.sin(a)], n, col, mat);
  };
  for (let i = 0; i < segR; i++) for (let j = 0; j < segr; j++) {
    const a = V(i, j), b = V(i + 1, j), c = V(i + 1, j + 1), d = V(i, j + 1);
    m.tri(a, c, b); m.tri(a, d, c);
  }
  return m;
}

// 곡선 c(t)->[x,y,z] 을 따라 사각 단면 (w,h) 를 쓸어 만든 띠 (다리, 난간)
export function sweep(curve, n, w, h, col, mat = 0) {
  const m = new Mesh();
  const P = [], T = [];
  for (let i = 0; i <= n; i++) P.push(curve(i / n));
  for (let i = 0; i <= n; i++) {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(n, i + 1)];
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d);
    T.push(d.map((x) => x / l));
  }
  const corners = [[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]];
  const nrm = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  for (let s = 0; s < 4; s++) {
    for (let i = 0; i < n; i++) {
      const q = [];
      for (const [ii, cc] of [[i, s], [i + 1, s], [i + 1, (s + 1) % 4], [i, (s + 1) % 4]]) {
        const t = T[ii], side = [-t[2], 0, t[0]], sl = Math.hypot(side[0], side[2]) || 1;
        side[0] /= sl; side[2] /= sl;
        const up = [t[1] * side[2] * 0 - 0, 1, 0];
        const [u, v] = corners[cc], [nu, nv] = nrm[s];
        const p = P[ii];
        const nn = [side[0] * nu + up[0] * nv, nv, side[2] * nu + up[2] * nv];
        q.push(m.vert([p[0] + side[0] * u, p[1] + v, p[2] + side[2] * u], nn, col, mat));
      }
      m.tri(q[0], q[1], q[2]); m.tri(q[0], q[2], q[3]);
    }
  }
  return m;
}
