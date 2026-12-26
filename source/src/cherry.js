import { Mesh } from './mesh.js';
import { rng } from './math.js';
import { add, sub, mix, unit, polar, side, colonize, volume, tube, relax, card } from './skeleton.js';

// Keep the world builder's transforms, seeds and collision proxies; only swap the draw mesh.
// detail은 거리 단계별로 실제 쓸 메시 등급. 경량판은 가까운 나무도 중간 등급으로 그린다.
const FULL = [0, 1, 2], LITE = [1, 1, 2];
function levels(p, make, detail) {
  const mesh = detail.map((d, i) => i && d === detail[i - 1] ? null : make(d));
  return [0, 1, 2].map(lod => ({ ...p, lod, shadow: p.shadow && lod === 1, mesh: mesh[lod] || mesh[lod - 1] }));
}
export function cherryLevels(protos, detail = FULL) {
  return protos.flatMap(p => {
    const id = /^tree([012])$/.exec(p.name);
    return id ? levels(p, d => cherry(11 + 13 * Number(id[1]), d), detail) : p;
  });
}
// 천국도의 식물 전체: 벚나무, 침엽수, 덤불을 모두 가지와 잎으로 바꾼다.
export function flora(protos, lite = false) {
  const detail = lite ? LITE : FULL;
  return cherryLevels(protos, detail).flatMap(p => {
    const id = /^(pine|bush)(\d)$/.exec(p.name);
    if (!id || p.lod !== undefined) return p;
    const n = Number(id[2]);
    return levels(p, d => id[1] === 'pine' ? conifer(31 + 17 * n, d) : shrub(3 + n, d), detail);
  });
}
export function cherryLod(d2, quality) {
  return d2 < (10 + 10*quality)**2 ? 0 : d2 < (26 + 26*quality)**2 ? 1 : 2;
}

const { cos, sin, PI, max, min, floor, exp } = Math, golden = PI * (3 - Math.sqrt(5));
const CARD = 28, BARK = 29, PINE_BARK = 30;
const every = (list, n) => list.filter((_, i) => i % n === 0 || i === list.length - 1);
const once = (make) => { const kept = new Map(); return (k) => kept.get(k) || kept.set(k, make(k)).get(k); };

function wood(m, chains, lod, mat, shape) {
  const thin = [.009, .032, .06][lod];
  for (const { points, radii, trunk } of chains) {
    if (!trunk && radii[0] < thin) continue;
    const r = radii[0], step = trunk && !lod ? 1 : [r > .05 ? 1 : 2, r > .06 ? 2 : 3, 4][lod];
    const sides = [r > .15 ? 16 : r > .06 ? 7 : r > .026 ? 5 : 3, r > .15 ? 8 : r > .06 ? 4 : 3, r > .15 ? 6 : 3][lod];
    const from = m.i.length;
    tube(m, every(points, step), every(radii, step), sides, mat, trunk ? { shape } : {});
    if (trunk) relax(m, from, m.i.length);
  }
}

// 벚나무 뼈대: 낮게 갈라지는 줄기, 구름처럼 층진 꽃 덩어리를 향해 자란 가지.
const cherryFrame = once((seed) => {
  const R = rng(seed), h = 6 + 3 * R(), r = rng(seed * 31 + 7), goals = [];
  const lean = r() * 2 * PI, trunk = [];
  for (let i = 0; i < 9; i++) {
    const y = -.38 + i * .3, b = max(0, y);
    trunk.push(add([0, y, 0], polar(lean + b * .8), .085 * b * b * .6 + .05 * sin(b * 2.4 + seed)));
  }
  for (let i = 0; i < 15; i++) {
    // Mirror models.tree's golden-angle canopy envelopes, independently of detail RNG.
    const t = i / 15, a = i * golden + r() * .5, rad = 2.75 * sin(PI * (.27 + .68 * t)) * (.86 + .3 * r());
    const c = [cos(a) * rad, h * (.47 + .56 * t) + .35 * (r() - .5), sin(a) * rad], s = 1.55 * (1.12 - .5 * t) * (.82 + .36 * r());
    for (let j = 0; j < 27; j++) {
      const d = unit([r() - .5, (r() - .5) * .9 + .06, r() - .5]), l = s * (.35 + .65 * Math.cbrt(r()));
      goals.push([c[0] + d[0] * l, c[1] + d[1] * l * .62, c[2] + d[2] * l]);
    }
  }
  const frame = colonize({ seed, trunk, goals, step: .25, kill: .37, lift: .02, girth: .35, taper: 2.05 });
  const spots = [], along = [];
  for (let k = trunk.length; k < frame.P.length; k++) if (frame.tips[k] <= 3) {
    spots.push(frame.P[k]); along.push(unit(sub(frame.P[k], frame.P[frame.up[k]])));
  }
  return { ...frame, h, spots, along, bulk: volume(spots, 1.25, 11) };
});

function cherry(seed, lod) {
  const F = cherryFrame(seed), m = new Mesh(), r = rng(seed * 973 + lod), phase = seed * 1.7;
  // 밑동은 뿌리 방향으로 골이 지며 퍼진다.
  wood(m, F.chains, lod, BARK, (a, p) => 1 + exp(-max(0, p[1] + .1) / .3) * (.34 + .62 * max(0, cos(a * 5 + phase)) ** 1.5)
    + .06 * sin(a * 3 + p[1] * 2.1 + phase) + .045 * sin(a * 7 - p[1] * 3.3) + .1 * exp(-(((p[1] - 1.05) / .16) ** 2)) * max(0, cos(a - phase)));
  if (lod < 2) for (let j = 0; j < 6; j++) {
    const a = j * 2 * PI / 6 + phase + .5 * r(), l = 1 + .7 * r(), pts = [], rad = [];
    for (let k = 0; k < 6; k++) {
      const t = k / 5;
      pts.push(add([0, .16 - .5 * t + .07 * sin(t * 7 + j), 0], polar(a + .35 * sin(t * 4 + j)), .2 + l * t)); rad.push(.15 * (1 - t) + .02);
    }
    tube(m, pts, rad, lod ? 5 : 8, BARK);
  }
  const gap = [1, 3, 8][lod], size = [.5, .92, 1.62][lod];
  F.spots.forEach((p, i) => {
    if ((i * 7 + seed) % gap) return;
    const { n, light } = F.bulk[i];
    for (let k = 0; k < [2, 2, 2][lod]; k++) {
      const d = unit(add(add(unit([r() - .5, r() - .5, r() - .5]), F.along[i], .7), n, .55));
      const s = size * (.72 + .56 * r()), leafy = r() < .09;
      const cell = leafy ? 8 + floor(2 * r()) : (lod ? 4 : r() < .55 ? 0 : 4) + floor(4 * r());
      card(m, add(p, d, -s * (lod ? .4 : .22)), d, s, unit(add(n, d, .45)), max(.05, light) * (.88 + .24 * r()), cell, CARD, r() * PI);
    }
  });
  return m;
}

// 침엽수: 곧은 줄기에 돌려난 가지가 아래로 처졌다가 끝에서 다시 들린다.
function conifer(seed, lod) {
  const m = new Mesh(), top = (6 + 3 * rng(seed)()) * 1.1 + 1.3, r = rng(seed * 57 + 5);
  const axis = (y) => [.09 * sin(y * .5 + seed), y, .08 * sin(y * .63 + seed * 2)];
  const pts = [], rad = [];
  for (let i = 0; i <= 14; i++) { const t = i / 14; pts.push(axis(-.35 + (top + .3) * t)); rad.push(.27 * (1 - t) ** .85 + .012); }
  wood(m, [{ points: pts, radii: rad, trunk: true }], lod, PINE_BARK, (a, p) => 1 + exp(-max(0, p[1]) / .3) * (.3 + .4 * max(0, cos(a * 4 + seed))) + .05 * sin(a * 5 + p[1] * 3));
  const rows = 19;
  for (let i = 0; i < rows; i++) {
    const t = i / (rows - 1), arms = 6 - floor(t * 2.4);
    for (let j = 0; j < arms; j++) {
      const a = j * 2 * PI / arms + i * golden + .5 * (r() - .5), y = top * (.1 + .85 * t) + .22 * (r() - .5);
      const reach = (2.55 * (1 - t) ** .82 + .24) * (.76 + .4 * r()) * (i ? 1 : .8), slope = -.3 + .95 * t * t, root = axis(y);
      const at = (s) => add(add(root, polar(a + .13 * sin(s * 3 + i)), reach * s), [0, 1, 0], reach * (slope * s - .2 * s * (1 - s) * 2 + .16 * s * s));
      if (lod < 2) tube(m, (lod ? [0, .5, 1] : [0, .3, .65, 1]).map(at), (lod ? [1, .6, .15] : [1, .75, .42, .12]).map((k) => k * (.014 + .017 * reach)), lod ? 3 : 5, PINE_BARK);
      const n = max(1, Math.ceil(reach / [.36, .72, 1.5][lod]));
      for (let k = 0; k < n; k++) for (const w of lod === 2 ? [0] : [-1, 1]) {
        const s = (k + .35 + .4 * r()) / n, p = at(s), out = unit(sub(at(min(1.05, s + .1)), at(s)));
        const across = [-out[2], 0, out[0]], d = unit(add(add(out, across, w * (.75 - .3 * s)), [0, 1, 0], .16 * (r() - .5) - .06));
        const inner = .28 + .72 * s ** .8, len = lod === 2 ? max(.75, reach * 1.05) : [.66, .98][lod] * (.72 + .34 * reach / 2.5) * (.85 + .3 * r());
        const flat = .5 * (r() - .5), nrm = unit(add([0, .75, 0], polar(a), .55 + .3 * r()));
        card(m, add(p, d, -len * (lod === 2 ? .3 : .12)), d, len, nrm, inner * (.72 + .3 * t) * (.86 + .28 * r()), 10 + floor(2 * r()), CARD, flat + (lod === 2 && k % 2 ? .9 : 0), 1.05);
      }
    }
  }
  for (let k = 0; k < 3; k++) card(m, axis(top - .55), [0, 1, 0], .85, [0, 1, 0], 1, 10, CARD, k * PI / 3, .8);
  return m;
}

function shrub(seed, lod) {
  const m = new Mesh(), r = rng(seed * 91), count = [150, 56, 20][lod], size = [.46, .74, 1.2][lod];
  if (lod < 2) for (let j = 0; j < (lod ? 5 : 11); j++) {
    const a = j * golden, l = .5 + .5 * r();
    tube(m, [[0, -.12, 0], add([0, .42 * l, 0], polar(a), .3 * l), add([0, .85 * l, 0], polar(a + .3), .78 * l)], [.034, .022, .007], 4, PINE_BARK);
  }
  for (let i = 0; i < count; i++) {
    const t = (i + .5) / count, y = 1 - 1.02 * t, w = Math.sqrt(max(0, 1 - y * y)), a = i * golden, bump = 1 + .17 * sin(a * 3 + seed) + .12 * sin(y * 6 + a * 2);
    const out = unit([cos(a) * w, y, sin(a) * w]), depth = i % 3 ? .82 + .2 * r() : .5 + .2 * r();
    const p = [out[0] * 1.02 * depth * bump, .16 + max(0, out[1]) * .92 * depth * bump, out[2] * 1.02 * depth * bump];
    const d = unit(add(add(out, [0, 1, 0], .3), [r() - .5, r() - .5, r() - .5], .9)), s = size * (.75 + .5 * r());
    card(m, add(p, d, -s * .45), d, s, unit(add(out, d, .4)), (.3 + .7 * min(1, p[1] / .85)) * (depth > .75 ? 1 : .55) * (.86 + .28 * r()), seed % 2 && i % 4 === 0 ? 15 : 12 + floor(3 * r()), CARD, r() * PI);
  }
  return m;
}

// 천국도 전용. 1m 격자에 접지 음영을 한 번만 굽고 두 렌더러의 지형 정점에 복사한다.
export function contactField(protos, { n, half, res }) {
  const field = new Uint8Array(n*n);
  const radii = { bigFir:6.5, snowman:1.6, house:5.6, fountain:6.5, lantern:1.6, tree:3.5, pine:3.2, bush:1.9, rockB:1.7, rockS:1.6, edge:1.8, fence:1.6, pedestal:2.5 };
  for (const {name,inst} of protos) {
    const radius = radii[name.replace(/\d+$/, '')];
    if (!radius) continue;
    for (let k=0;k<inst.length;k+=8) {
      const x=(inst[k]+half)/res, z=(inst[k+2]+half)/res, r=Math.max(1.25,radius*inst[k+4]/res);
      for (let j=Math.max(0,Math.ceil(z-r)); j<=Math.min(n-1,z+r); j++) {
        for (let i=Math.max(0,Math.ceil(x-r)); i<=Math.min(n-1,x+r); i++) {
          const d=((i-x)**2+(j-z)**2)/(r*r);
          if (d<1) field[j*n+i]=Math.max(field[j*n+i],Math.round(255*(1-d)**2));
        }
      }
    }
  }
  return field;
}
