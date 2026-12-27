// 잔가지 그림판. 외부 그림 없이 꽃잎, 수술, 톱니 잎, 바늘잎을 한 획씩 메모리에 그린다.
// 4×4칸: 0-3 활짝 핀 가지, 4-7 빽빽한 꽃 뭉치, 8-9 새잎 섞인 가지, 10-11 침엽수, 12-14 넓은 잎, 15 꽃 핀 덤불.
import { WINTER } from './season.js';

export function blossomAtlas(size = 2048) {
  let seed = 813391;
  const rand = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
  const rr = (a, b) => a + (b - a) * rand(), { sin, cos, floor, PI } = Math, TAU = 2 * PI;
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = size;
  const c = canvas.getContext('2d', { willReadFrequently: true });
  const rgb = (r, g, b, k = 1) => `rgb(${r * k | 0},${g * k | 0},${b * k | 0})`;
  function stroke(points, w0, w1, col) {
    c.strokeStyle = col; c.lineCap = 'round';
    for (let i = 1; i < points.length; i++) {
      c.lineWidth = w0 + (w1 - w0) * i / points.length;
      c.beginPath(); c.moveTo(...points[i - 1]); c.lineTo(...points[i]); c.stroke();
    }
  }
  function limb(x, y, a, len, bend) {
    const pts = [[x, y]];
    for (let i = 0; i < 9; i++) { a += bend / 9 + rr(-.07, .07); x += sin(a) * len / 9; y -= cos(a) * len / 9; pts.push([x, y]); }
    pts.angle = a; return pts;
  }
  // 겹벚이 아닌 홑꽃: 끝이 갈라진 다섯 꽃잎, 짙은 목, 가는 수술
  function flower(x, y, r, k) {
    c.save(); c.translate(x, y); c.rotate(rand() * TAU); c.scale(r, r * rr(.5, 1)); c.rotate(rand() * TAU);
    const pink = rand();
    for (let i = 0; i < 5; i++) {
      c.save(); c.rotate(i * TAU / 5 + rr(-.08, .08)); c.scale(rr(.9, 1.06), rr(.9, 1.08));
      const g = c.createRadialGradient(0, 0, .04, 0, -.1, 1), t = k * rr(.9, 1.03);
      g.addColorStop(0, rgb(196, 72, 104, t)); g.addColorStop(.24, rgb(238, 164 - 20 * pink, 184, t));
      g.addColorStop(.62, rgb(250, 222 - 26 * pink, 229 - 12 * pink, t)); g.addColorStop(1, rgb(255, 240 - 24 * pink, 243 - 12 * pink, t));
      c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-.3, -.16, -.6, -.62, -.34, -.9); c.quadraticCurveTo(-.17, -1.03, 0, -.87);
      c.quadraticCurveTo(.17, -1.03, .34, -.9); c.bezierCurveTo(.6, -.62, .3, -.16, 0, 0); c.fillStyle = g; c.fill();
      c.lineWidth = .022; c.strokeStyle = `rgba(176,84,112,${.3 * k})`; c.stroke();
      c.lineWidth = .014; c.strokeStyle = `rgba(205,110,140,${.3 * k})`;
      for (const s of [-.16, 0, .16]) { c.beginPath(); c.moveTo(0, -.12); c.quadraticCurveTo(s, -.42, s * 1.5, -.76); c.stroke(); }
      c.restore();
    }
    for (let i = 0; i < 13; i++) {
      const a = rand() * TAU, d = rr(.2, .46), u = d * cos(a), v = d * sin(a);
      c.lineWidth = .02; c.strokeStyle = rgb(255, 236, 232, k); c.beginPath(); c.moveTo(0, 0); c.lineTo(u, v); c.stroke();
      c.fillStyle = rgb(236, 178, 74, k); c.beginPath(); c.arc(u, v, .036, 0, TAU); c.fill();
    }
    c.restore();
  }
  function bud(x, y, a, r, k) {
    c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = rgb(226, 112, 146, k);
    c.beginPath(); c.ellipse(0, -r, r * .62, r, 0, 0, TAU); c.fill();
    c.fillStyle = rgb(120, 52, 50, k); c.beginPath(); c.ellipse(0, -r * .2, r * .4, r * .5, 0, 0, TAU); c.fill(); c.restore();
  }
  // 톱니 가장자리와 잎맥. 반쪽은 밝게 해서 접힌 면이 보이게 한다.
  function leaf(x, y, a, len, wide, [r, g, b], k) {
    c.save(); c.translate(x, y); c.rotate(a); c.scale(rr(.6, 1), 1);
    const edge = (s, t) => [s * wide * sin(PI * t ** .8) * (1 + .07 * (floor(t * 26) % 2)), -len * t];
    for (const s of [-1, 1]) {
      const t = k * (s < 0 ? .8 : 1.08) * rr(.94, 1.06), fill = c.createLinearGradient(0, 0, 0, -len);
      fill.addColorStop(0, rgb(r, g, b, t * .8)); fill.addColorStop(1, rgb(r, g, b, t * 1.1));
      c.fillStyle = fill; c.beginPath(); c.moveTo(0, 0);
      for (let i = 0; i <= 26; i++) c.lineTo(...edge(s, i / 26));
      c.closePath(); c.fill();
      c.lineWidth = len * .009; c.strokeStyle = rgb(r * 1.3 + 14, g * 1.18 + 14, b * 1.2 + 8, t * .92);
      for (let i = 1; i < 7; i++) { c.beginPath(); c.moveTo(0, -len * i / 8); const e = edge(s * .84, i / 8 + .12); c.quadraticCurveTo(e[0] * .5, -len * (i / 8 + .03), ...e); c.stroke(); }
    }
    c.lineWidth = len * .02; c.strokeStyle = rgb(r * 1.35 + 20, g * 1.2 + 20, b * 1.2 + 12, k); c.beginPath(); c.moveTo(0, len * .06); c.lineTo(0, -len * .97); c.stroke();
    c.restore();
  }
  function twig(sides, spread, length, bark) {
    const main = limb(256, 508, rr(-.06, .06), length, rr(-.3, .3)), nodes = [];
    const arms = [];
    for (let i = 0; i < sides; i++) {
      const at = main[1 + floor(i * 7.4 / sides)], s = i % 2 ? 1 : -1;
      arms.push(limb(...at, s * rr(.65, 1) * spread, rr(.34, .5) * length * (1 - .4 * i / sides), -s * rr(.1, .5)));
    }
    for (const a of arms) stroke(a, 6, 2, bark);
    stroke(main, 10, 3, bark);
    for (const a of [main, ...arms]) a.forEach(([x, y], i) => { if (i > 1) nodes.push([x, y, a.angle, i / 9]); });
    return nodes;
  }
  const inside = (x, y, r) => x > r + 8 && x < 504 - r && y > r + 8 && y < 500 - r * .4;
  function blooms(nodes, umbels, radius, fresh) {
    // 뒤쪽 꽃은 어둡게 먼저, 앞쪽 꽃은 밝게 나중에
    for (let layer = 0; layer < 3; layer++) {
      const k = [.7, .87, 1][layer], list = [];
      for (let i = 0; i < umbels; i++) {
        const [x, y, a] = nodes[floor(rand() * nodes.length)];
        for (let j = 0; j < 4; j++) {
          const b = a + rr(-1.9, 1.9), d = rr(16, 62), u = x + sin(b) * d, v = y - cos(b) * d, r = radius * rr(.72, 1.12);
          if (!inside(u, v, r)) continue;
          stroke([[x, y], [(x + u) / 2 + rr(-4, 4), (y + v) / 2], [u, v]], 2.6, 2, rgb(126, 98, 62, k));
          list.push([u, v, r, b]);
        }
        if (rand() < fresh) { const b = a + rr(-1.2, 1.2); if (inside(x + sin(b) * 60, y - cos(b) * 60, 12)) leaf(x, y, b, rr(44, 78), rr(10, 17), rand() < .6 ? [142, 92, 56] : [124, 142, 62], k); }
      }
      for (const [u, v, r, b] of list) rand() < .1 ? bud(u, v, b, r * .42, k) : flower(u, v, r, k);
    }
  }
  // 겨울 솔잎 칸만 B에 적설 두께를 넣는다. 마른 잎은 B≈0, 아래턱은 회청색, 능선은 흰색.
  // 잎과 같은 밉맵에서 읽으므로 멀어질 때도 눈이 가지에서 떨어지지 않는다.
  function snowShelf(arm, phase, bulk) {
    for (let j = 1; j < 8; j++) {
      const [x,y] = arm[j], [u,v] = arm[j+1];
      const lobe = .72 + .26 * sin(phase + j * 1.4) + .13 * cos(phase * 3 + j * 3);
      const w = bulk * (1 - .061 * j) * lobe;
      if (w < 7) continue;
      const pad = (dy, radius, color) => {
        stroke([[x,y+dy],[u,v+dy]], radius, radius * .88, color);
      };
      pad(.17*w, w, 'rgb(53,92,112)');
      pad(0, w*.93, 'rgb(94,137,196)');
      pad(-.13*w, w*.68, 'rgb(148,172,251)');
    }
  }
  const BARK = rgb(84, 58, 52);
  for (let cell = 0; cell < 16; cell++) {
    c.save(); c.scale(size / 2048, size / 2048); c.translate(cell % 4 * 512, floor(cell / 4) * 512);
    c.beginPath(); c.rect(5, 5, 502, 507); c.clip();
    if (cell < 4) blooms(twig(5, 1, 400, BARK), 17, 31, .16);
    else if (cell < 8) blooms(twig(8, 1.15, 390, BARK), 42, 27, .1);
    else if (cell < 10) blooms(twig(6, 1, 400, BARK), 10, 27, .95);
    else if (cell < 12) {
      // 전나무 잔가지: 곁가지마다 바늘잎이 빗살로 달리고 끝의 새순이 밝다
      const main = limb(256, 508, 0, 462, rr(-.12, .12)), arms = [];
      for (let i = 0; i < 19; i++) { const s = i % 2 ? 1 : -1, t = i / 19, p = main[floor(t * 9)], q = main[floor(t * 9) + 1], f = t * 9 % 1;
        arms.push(limb(p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f, s * rr(.75, 1), 218 * (1 - t) ** .72 * rr(.86, 1.08) + 26, -s * rr(.15, .4))); }
      for (const [index,a] of [...arms, main].entries()) {
        const phase = index * 2.4 + cell, weight = sin(phase);
        if (WINTER && a !== main) {
          // 두 칸의 가지가 서로 다른 쪽으로 휘고, 눈이 무거운 가지 끝은 처진다.
          for (let j = 1; j < a.length; j++) {
            const t = j / 9;
            a[j][0] += (14 * weight + (cell === 10 ? -9 : 9)) * t;
            a[j][1] += (9 + 29 * weight) * t * t;
          }
        }
        stroke(a, a === main ? 8 : 4, 2, rgb(92, 66, WINTER ? 9 : 48));
        for (let i = 0; i < a.length - 1; i++) for (let j = 0; j < 11; j++) for (const s of [-1, 1]) {
          const f = (j + rand()) / 11, x = a[i][0] + (a[i + 1][0] - a[i][0]) * f, y = a[i][1] + (a[i + 1][1] - a[i][1]) * f;
          const d = Math.atan2(a[i + 1][0] - a[i][0], a[i][1] - a[i + 1][1]) + s * rr(.5, 1.15), l = rr(17, 29) * (i > 7 ? .8 : 1), tip = (i + f) / 9, k = rr(.72, 1.12);
          if (WINTER) {
            const len = l * (1.02 + .19 * weight + .14 * s - .17 * tip);
            const dx = sin(d), dy = -cos(d), stem = 2.8 - .92*tip;
            // 한 획으로 뿌리는 통통하고 끝은 뾰족하게. 같은 색의 여러 선을 포개지 않는다.
            c.fillStyle = rgb(35 + 56*tip, 81 + 77*tip, 8 + 12*tip, k);
            c.beginPath(); c.moveTo(x-dy*stem,y+dx*stem);
            c.lineTo(x+dx*len,y+dy*len); c.lineTo(x+dy*stem,y-dx*stem); c.fill();
          } else stroke([[x, y], [x + sin(d) * l, y - cos(d) * l]], 3.1, 2.6, rgb(58 + 46 * tip, 92 + 42 * tip, 58 - 4 * tip, k));
        }
        if (WINTER && (a === main || weight > -.44)) snowShelf(a, phase, (cell === 10 ? 38 : 27) + 13 * weight);
      }
    } else {
      const nodes = twig(8, 1.15, 390, rgb(92, 74, 50));
      for (let layer = 0; layer < 3; layer++) for (let i = 0; i < 34; i++) {
        const [x, y, a, t] = nodes[floor(rand() * nodes.length)], b = a + rr(-1.7, 1.7), l = rr(56, 92) * (1.1 - .25 * t);
        if (inside(x + sin(b) * l, y - cos(b) * l, 6)) leaf(x, y, b, l, l * rr(.2, .29), rand() < .16 ? [146, 160, 66] : [88 + 22 * rand(), 122 + 18 * rand(), 50], [.62, .82, 1][layer]);
      }
      if (cell === 15) for (let i = 0; i < 9; i++) { const [x, y] = nodes[floor(rand() * nodes.length)]; if (inside(x, y, 30)) flower(x, y, 27, 1); }
    }
    c.restore();
  }
  return canvas;
}
