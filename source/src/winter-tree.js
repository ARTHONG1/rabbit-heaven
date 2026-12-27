// 겨울 천국도 광장의 큰 크리스마스 트리. 그림·모델 파일 없이 씨앗값으로 가지를 키운다.
// 원점은 광장 바닥 한가운데. 전구는 fx-setup이 그리는 빛점 목록으로 따로 돌려준다.
import { Mesh, xf, box, sphere, lathe, cyl } from './mesh.js';
import { rng } from './math.js';
import { add, sub, unit, polar, side, tube, relax, card } from './skeleton.js';

const { cos, sin, PI, max, min, floor, ceil, exp, hypot } = Math, golden = PI * (3 - Math.sqrt(5));
const CARD = 28, PINE_BARK = 30;
export const GLASS = 36, CLOTH = 37, SNOW = 38, STAR = 39; // object 셰이더의 겨울 재질
export const TREE = { top: 20.5, low: 3.1, reach: 6.7, star: 21.5, seed: 77 };

const axis = (y) => [.07 * sin(y * .31), y, .06 * sin(y * .4 + 1.3)];
// 가지 한 줄기의 뼈대. 등급과 관계없이 같은 자리에 자라야 전구와 장식이 떠 보이지 않는다.
let kept;
function boughs() {
  if (kept) return kept;
  const r = rng(20261225), out = [], rows = 31;
  for (let i = 0; i < rows; i++) {
    const t = i / (rows - 1), arms = 13 - floor(t * 8);
    for (let j = 0; j < arms; j++) {
      const a = (j + .32 * (r() - .5)) * 2 * PI / arms + i * golden;
      const y = TREE.low + (TREE.top - TREE.low - .8) * t ** .93 + .42 * (r() - .5);
      const layer = 1 + .1 * sin(i * 2.1) + .06 * sin(a * 3 + i); // 층마다 들고 남이 다르다
      const reach = (TREE.reach * (1 - t) ** .86 + .32) * (.82 + .3 * r()) * layer;
      const slope = -.36 + .82 * t * t, bend = .18 * (r() - .5), root = axis(y);
      // 무게로 처졌다가 끝에서 다시 들린다.
      const load = .5 + .32 * cos(i * 1.9 - a * 2) + .18 * sin(j * 4.6 + i);
      const at = (s) => add(add(root, polar(a + bend * s + .07 * sin(s * 4 + i)), reach * s), [0, 1, 0], reach * (slope * s - (.20 + .21 * load) * s * (1 - s) + .13 * s * s * s));
      out.push({ t, a, reach, at, load, id: out.length });
    }
  }
  return kept = out;
}

// 위쪽 솔잎만 잎맥을 따라 한 번 접는다. 옆에서 보아도 눈 쌓인 등이 납작해지지 않는다.
function ridge(m, base, d, size, normal, light, cell, roll, load) {
  const across = side(d, roll), start = m.count;
  for (const w of [-1, 0, 1]) {
    const n = unit(add(normal, across, .56*w));
    const shade = light * (w ? .79 : 1);
    for (const tip of [0, 1]) {
      const p = add(add(base,d,tip*size),across,w*size*.5);
      p[1] -= Math.abs(w) * size * (.09 + .10*load);
      m.vert(p,n,[cell%4*.25+.125+.123*w,.748-.246*tip,shade*(.86+.2*tip)],CARD);
    }
    if (w > -1) {
      const k = start + 2*w;
      m.tri(k,k+2,k+3); m.tri(k,k+3,k+1);
    }
  }
}

// 등급 0은 바로 앞, 1은 광장, 2는 먼 거리.
export function christmasTree(lod) {
  const m = new Mesh(), r = rng(911 + lod), pts = [], rad = [];
  for (let i = 0; i <= 18; i++) { const t = i / 18; pts.push(axis(-.1 + (TREE.top + .1) * t)); rad.push(.52 * (1 - t) ** .8 + .025); }
  const from = m.i.length;
  tube(m, pts, rad, [18, 10, 6][lod], PINE_BARK, { shape: (a, p) => 1 + exp(-max(0, p[1]) / .5) * (.25 + .4 * max(0, cos(a * 5))) + .05 * sin(a * 7 + p[1] * 2) });
  relax(m, from, m.i.length);
  for (const { t, a, reach, at, load, id } of boughs()) {
    if (lod < 2) tube(m, (lod ? [0, .5, 1] : [0, .2, .45, .72, 1]).map(at), (lod ? [1, .55, .12] : [1, .8, .55, .32, .1]).map((k) => k * (.018 + .015 * reach)), lod ? 3 : 5, PINE_BARK);
    const n = max(2, ceil(reach / [.44, .69, 1.25][lod]));
    for (let k = 0; k < n; k++) {
      const s = min(1, (k + .3 + .5 * r()) / n), p = at(s), out = unit(sub(at(s + .06), p)), across = unit([-out[2], 0, out[0]]);
      const inner = .13 + .87 * s ** 1.32, wide = (.62 + .38 * sin(PI * min(1, s * .8 + .15)));
      const twist = .23 * sin(4*s+id*2.4), droop = load*(1-.75*t);
      const size = [.98, 1.42, 2.25][lod] * (.66 + .34 * reach / TREE.reach) * (.84 + .32 * r()) * wide;
      for (const w of lod === 2 ? [-1, 1] : [-1, 0, 1]) {
        // 가운데 장은 위에 얹혀 눈을 받고, 양옆 장은 늘어져 초록 잎을 보인다.
        const fan = w * (1.06 - .53*s) + twist;
        const lift = w ? -.09 - .34*droop + .17*w*twist : .14 - .11*droop;
        const d = unit(add(add(out, across, fan), [0, 1, 0], lift + .22*(r()-.5)));
        const nrm = unit(add([0, w ? .54 + .55*w*twist : 1.15, 0], polar(a + fan*.55), w ? .95 : .35));
        const base = add(add(p, d, -size*.16), [0, 1, 0], w ? -.03 : .055);
        const light = inner * (.80 + .2*t) * (.84 + .3*r());
        const cell = r() < .21 + .57*load ? 10 : 11, roll = .55*w + twist + .30*(r()-.5);
        if (!w && s > (lod ? .68 : .32)) ridge(m,base,d,size,nrm,light,cell,roll,load);
        else card(m,base,d,size*(1+.39*w*twist),nrm,light,cell,CARD,roll,w ? 1.1 : 1);
      }
      // 큰 가지 아래로 늘어진 잔가지. 층과 층 사이를 자연스럽게 가린다.
      if (lod < 2 && s > .22 && (k + (lod ? 0 : 1)) % (lod ? 2 : 1) === 0) {
        const d = unit(add(add(out, across, 1.1 * (r() - .5)), [0, 1, 0], -.71-.55*droop));
        card(m, p, d, size * .82, unit(add([0, .1, 0], polar(a))), inner * .58, 10 + floor(2 * r()), CARD, r() * PI, 1.05);
      }
    }
  }
  for (let k = 0; k < 4; k++) card(m, axis(TREE.top - 1.0), [0, 1, 0], 1.25, unit(add([0, .6, 0], polar(k * PI / 2))), 1, 10, CARD, k * PI / 4, .7);
  return m;
}

// 전구: [x, y, z, 크기(m), 색, 위상, 높이비율]. 색 0 전구빛, 1 금빛, 2 붉은빛
export function treeLights(amount = 1) {
  const r = rng(515), out = [];
  for (const b of boughs()) {
    const n = max(3, ceil(b.reach * 1.55 * amount));
    for (let k = 0; k < n; k++) {
      const s = .36 + .66 * (k + .5 * r() + .25) / n, w = (r() - .5) * .75 * min(1, b.reach / 3), p = b.at(min(1.03, s));
      const q = add(add(p, polar(b.a + PI / 2), w), [0, 1, 0], .02 - .22 * Math.abs(w) - .1 * r());
      const pick = r();
      out.push([...q, .052 + .03 * r() * r(), pick < .80 ? 0 : pick < .95 ? 1 : 2, r() * 6.28, q[1] / TREE.star]);
    }
  }
  return out;
}

const RED = [.62, .018, .028], GOLD = [.95, .58, .16], PEARL = [.86, .88, .94], WINE = [.30, .008, .03];

function starMesh(R, thick) {
  const m = new Mesh(), rim = [];
  for (let i = 0; i < 10; i++) { const a = PI / 2 + i * PI / 5, k = i % 2 ? R * .43 : R; rim.push([cos(a) * k, sin(a) * k, 0]); }
  for (const z of [thick, -thick]) for (let i = 0; i < 10; i++) {
    const a = [0, 0, z], b = rim[i], c = rim[(i + 1) % 10], u = sub(b, a), v = sub(c, a);
    let n = unit([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]);
    if (n[2] * z < 0) n = [-n[0], -n[1], -n[2]];
    const q = [a, b, c].map((p) => m.vert(p, n, [1, .70, .26], STAR));
    m.tri(...q);
  }
  return m;
}

// 구슬과 눈덩이에는 무늬 이음매가 없다. 위도선과 극점을 공유해 반복 장식의 정점 수를 줄인다.
export function winterSphere(radius, seg, color, material) {
  const m = new Mesh(), row = 2 * seg;
  function vertex(x,y,z) {
    return m.vert([radius*x,radius*y,radius*z],[x,y,z],color,material);
  }
  const bottom = vertex(0,-1,0), top = vertex(0,1,0);
  for (let j=1; j<seg; j++) {
    const lat = PI*j/seg, r = sin(lat), y = -cos(lat), start = m.count;
    for (let i=0; i<row; i++) {
      const a = PI*i/seg, k = vertex(r*cos(a),y,r*sin(a)), next = start+(i+1)%row;
      if (j===1) m.tri(bottom,k,next);
      else {
        m.tri(k-row,next,next-row);
        m.tri(k-row,k,next);
      }
      if (j===seg-1) m.tri(k,top,next);
    }
  }
  return m;
}

// 유리공, 리본, 솔방울, 별. 한 덩어리로 합쳐 그리기 명령 하나로 끝낸다.
export function treeOrnaments(lite = false) {
  const m = new Mesh(), r = rng(1224), seg = lite ? 4 : 7;
  const balls = [RED, GOLD, PEARL, WINE, GOLD, RED].map((c) => winterSphere(1, seg, c, GLASS));
  const cap = lathe([[.26,0],[.25,.18],[.09,.24],[.035,.82]],6,[.9,.66,.3],GLASS);
  for (const b of boughs()) {
    const count = b.reach > 3.6 ? 2 : b.reach > 1 ? 1 : b.id % 2;
    for (let k = 0; k < count; k++) {
      if (r() < .1) continue;
      const s = k ? .56 + .12 * r() : .9 + .09 * r(), p = b.at(s), size = (.12 + .1 * r()) * (.72 + .28 * b.reach / TREE.reach) * (k ? .9 : 1.12);
      const y = p[1] - size - .10;
      const ball = balls[floor(r() * 6)];
      if (lite && k) continue; // 잎 속에 가려지는 안쪽 구슬만 생략
      m.merge(ball, xf(p[0], y, p[2], 0, size, size, size));
      if (!lite) m.merge(cap, xf(p[0], y + size * .94, p[2], 0, size, .135, size));
    }
    // 붉은 비단 매듭: 넓은 가지 몇 군데에만
    if (!lite && b.reach > 1.6 && b.id % 9 === 4) {
      const p = b.at(.93), o = add(p, polar(b.a), .16), at = xf(o[0], o[1] + .05, o[2], PI / 2 - b.a);
      for (const w of [-1, 1]) {
        const loop = new Mesh(), tail = new Mesh();
        ribbon(loop, (t) => [w * (.27 * sin(t * PI)), .13 * sin(t * 2 * PI) + .06 * sin(t * PI), .05 * sin(t * PI)], 10, .13, [.66, .02, .035]);
        ribbon(tail, (t) => [w * (.05 + .13 * t + .03 * sin(t * 6)), -.42 * t, .03 + .05 * sin(t * 4)], 6, .11, [.52, .014, .028]);
        m.merge(loop, at); m.merge(tail, at);
      }
      m.merge(sphere(.055, 4, [.7, .03, .04], CLOTH), at);
    }
    // 눈을 머금은 솔방울
    if (!lite && b.reach > 1.2 && b.id % 7 === 2) {
      const p = b.at(.8), cone = new Mesh();
      for (let j = 0; j < 5; j++) cone.merge(cyl(.085 - .012 * j, .045 - .007 * j, .06, 6, [.20, .105, .055], 0), xf(0, -.07 - .052 * j, 0, j * .5));
      m.merge(cone, xf(p[0], p[1] - .06, p[2]));
    }
  }
  // 비스듬히 감아 내려오는 금빛 리본. 가지 바깥선을 따라 처지고 뜬다.
  const wind = (t) => {
    const y = TREE.star - 1.5 - (TREE.star - 1.5 - TREE.low - .5) * t ** .9, k = (y - TREE.low) / (TREE.top - TREE.low), a = t * 2 * PI * 5.5;
    const R = (TREE.reach * max(0, 1 - k) ** .86 + .32) * .90 + .05 * sin(a * 7);
    return [cos(a) * R, y - R * .27 + .12 * sin(a * 7 + 1), sin(a) * R];
  };
  ribbon(m, wind, lite ? 150 : 420, .22, [.88, .50, .13], true);
  const star = starMesh(1.12, .30);
  m.merge(star, xf(0, TREE.star, 0));
  m.merge(starMesh(.62, .18), xf(0, TREE.star, 0, PI / 2));
  m.merge(cyl(.05, .09, 1.1, 6, [.9, .62, .25], GLASS), xf(0, TREE.star - 1.5, 0));
  return m;
}

// 얇은 천 띠. 세워 감은 띠(stand)는 폭이 위아래로 선다.
function ribbon(m, curve, n, width, col, stand = false) {
  let q0;
  for (let i = 0; i <= n; i++) {
    const p = curve(i / n), d = unit(sub(curve(min(1, (i + .5) / n)), curve(max(0, (i - .5) / n))));
    const w = stand ? [0, 1, 0] : [0, 0, 1];
    let nn = unit([d[1] * w[2] - d[2] * w[1], d[2] * w[0] - d[0] * w[2], d[0] * w[1] - d[1] * w[0]]);
    if (stand && nn[0] * p[0] + nn[2] * p[2] < 0) nn = [-nn[0], -nn[1], -nn[2]];
    const tw = stand ? .3 * sin(i * .33) : 0, off = add([w[0] * cos(tw), w[1] * cos(tw), w[2] * cos(tw)], nn, sin(tw));
    const a = m.vert(add(p, off, -width / 2), nn, col, CLOTH), b = m.vert(add(p, off, width / 2), nn, col, CLOTH);
    if (q0) { m.tri(q0[0], q0[1], a); m.tri(a, q0[1], b); }
    q0 = [a, b];
  }
}

function present(w, h, d, paper, band) {
  const m = new Mesh();
  m.merge(box(w, h, d, paper, 0), xf(0, 0, 0));
  m.merge(box(w + .02, h * .16, d + .02, paper.map((c) => c * .82), 0), xf(0, h * .85, 0)); // 뚜껑
  m.merge(box(w * .14, h + .015, d + .03, band, CLOTH), xf(0, 0, 0));
  m.merge(box(w + .03, h + .015, d * .14, band, CLOTH), xf(0, 0, 0));
  const k = min(w, d) * .55;
  for (let i = 0; i < 4; i++) {
    const loop = new Mesh();
    ribbon(loop, (t) => [k * .75 * sin(t * PI), k * (.36 * sin(t * PI) + .24 * sin(t * 2 * PI)), 0], 8, k * .28, band);
    m.merge(loop, xf(0, h, 0, i * PI / 2 + .4));
  }
  // 윗면의 얇은 눈
  m.merge(lathe([[w * .30, 0], [w * .2, .035], [.001, .045]], 7, [.9, .94, 1], SNOW), xf(w * .22, h, -d * .2, 1, 1, 1, .8));
  return m;
}

// 얼어붙은 분수 자리: 낮은 돌 화단, 소복한 눈, 고드름, 선물 상자.
export function treeBase(lite = false) {
  const m = new Mesh(), seg = lite ? 20 : 40, stone = [.50, .50, .56], r = rng(2512);
  m.merge(lathe([[4.45, -.2], [4.45, .12], [4.28, .16], [4.28, .52], [4.48, .58], [4.48, .74], [4.02, .74], [4.02, .5]], seg, stone, 2), xf(0, 0, 0));
  // 테두리 위와 안쪽에 높이가 고르지 않은 눈
  const rows = lite ? 5 : 10, ids = [];
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= seg; i++) {
    const a = i / seg * 2 * PI, t = j / rows, R = 4.52 * (1 - t);
    const lump = .08 * sin(a * 5 + t * 4) + .05 * sin(a * 11 - t * 9) + .04 * sin(a * 3 + 2);
    const y = .70 + .13 * min(1, (1 - (1 - t) ** 6) * 1.6) + .62 * t * t + lump * min(1, t * 5) - (j ? 0 : .02);
    const n = unit(add([0, 1, 0], polar(a), j ? .24 : 1.1));
    ids.push(m.vert([cos(a) * R, y, sin(a) * R], n, [.90, .94, 1], SNOW));
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i + ids[0], b = a + seg + 1; m.tri(a, b, a + 1); m.tri(a + 1, b, b + 1); }
  // 테두리에 매달린 고드름
  for (let i = 0; i < (lite ? 24 : 72); i++) {
    const a = i * 2 * PI / (lite ? 24 : 72) + .05 * r(), l = .08 + .26 * r() ** 2;
    m.merge(cyl(.002, .022, l, 4, [.62, .80, .95], GLASS), xf(cos(a) * 4.5, .70 - l, sin(a) * 4.5));
  }
  const wraps = [[RED, GOLD], [[.03, .16, .09], GOLD], [[.80, .82, .88], [.6, .03, .05]], [[.05, .09, .26], [.82, .84, .9]], [[.72, .45, .16], [.5, .02, .04]]];
  for (let i = 0; i < 17; i++) {
    const a = i * golden, R = i % 3 ? 3.0 + .55 * r() : 2.0 + .5 * r(), w = .55 + .55 * r(), h = .4 + .5 * r(), [p, b] = wraps[i % 5];
    m.merge(present(w, h, w * (.7 + .4 * r()), p, b), xf(cos(a) * R, .84 + (4 - R) * .10, sin(a) * R, r() * 6));
  }
  return m;
}

export const spotOnTree = (id, s) => boughs()[id % boughs().length].at(s);
export const treeSize = () => hypot(TREE.reach, TREE.star);
