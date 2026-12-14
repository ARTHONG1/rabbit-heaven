import { Mesh } from './mesh.js';

// 사암 바탕은 벽 자체. 안료만 그리며, 좌표는 벽 하단 중앙 기준 cm.
const ink = [.045, .022, .018], red = [.35, .068, .029], ochre = [.48, .225, .051];
const jade = [.025, .225, .20], gold = [.85, .54, .18], light = [.48, .94, .76];
const rad = Math.PI / 180;
const polar = (x, y, r, a) => [x + r * Math.cos(a * rad), y + r * Math.sin(a * rad)];

// 각 줄은 한 획. 아래 기록대의 달귀, 씨앗, 샘, 뿌리, 배, 깃, 별길, 산.
export const signs = [
  [[-14, 15, -5, 3, -8, -8, 0, -15, 9, -7, 6, 3, 14, 16], [-6, 3, 7, 3]],
  [[0, -16, 0, 5, -12, 15], [0, 5, 12, 15], [-13, -3, 0, -10, 13, -3]],
  [[-15, 6, -7, 14, 0, 6, 8, 14, 15, 6], [-14, -6, 14, -6], [-8, -15, 8, -15]],
  [[-13, -16, 0, -3, 13, -16], [0, -16, 0, 16], [-11, 15, -11, 5, 11, 5, 11, 15]],
  [[-15, -3, -9, -12, 9, -12, 15, -3], [0, -12, 0, 16, -10, 10]],
  [[-10, -16, 10, 16], [-5, -8, -13, 5], [1, 2, -6, 15], [0, -2, 14, 1]],
  [[-14, 16, 0, 4, 14, 16], [-14, -16, 0, -4, 14, -16], [-14, 0, 14, 0]],
  [[-15, -12, -5, 13, 1, -2, 8, 10, 16, -12], [-6, -12, 7, -12]],
];

export function mural(variant) {
  const mesh = new Mesh(), normal = [0, 0, 1];
  const point = (z, c, x, y) => mesh.vert([x / 100, y / 100, z * .005], normal, c, c === light ? 32 : 30);
  function face(a, b, c) {
    const v = mesh.v, i = a * 10, j = b * 10, k = c * 10;
    const cross = (v[j] - v[i]) * (v[k + 1] - v[i + 1]) - (v[j + 1] - v[i + 1]) * (v[k] - v[i]);
    if (cross > 0) mesh.tri(a, b, c);
    else if (cross < 0) mesh.tri(a, c, b);
  }
  function fan(z, c, ...xy) {
    const first = mesh.count;
    for (let i = 0; i < xy.length; i += 2) {
      const p = point(z, c, xy[i], xy[i + 1]);
      if (p >= first + 2) face(first, p - 1, p);
    }
  }
  // 이음매 양쪽의 정점을 공유하는 띠. 너비를 점마다 바꿔 끝을 가늘게 뺀다.
  function stroke(z, c, widths, ...xy) {
    function side(i) {
      const dx = xy[i + 2] - xy[i], dy = xy[i + 3] - xy[i + 1], d = Math.hypot(dx, dy);
      return [-dy / d, dx / d];
    }
    let [u, v] = side(0);
    for (let i = 0; i < xy.length; i += 2) {
      const [a, b] = i + 2 < xy.length ? side(i) : [u, v];
      const w = (Array.isArray(widths) ? widths[i / 2] : widths) / (2 * Math.max(.56, 1 + a * u + b * v));
      const dx = (a + u) * w, dy = (b + v) * w;
      const p = point(z, c, xy[i] + dx, xy[i + 1] + dy);
      point(z, c, xy[i] - dx, xy[i + 1] - dy);
      if (i) { face(p - 2, p - 1, p); face(p, p - 1, p + 1); }
      u = a; v = b;
    }
  }
  function arc(z, c, w, x, y, r, start = 0, end = 360) {
    const n = Math.ceil(Math.abs(end - start) / 7.5), xy = [];
    for (let i = 0; i <= n; i++) xy.push(...polar(x, y, r, start + (end - start) * i / n));
    stroke(z, c, w, ...xy);
  }
  function disk(z, c, x, y, r, n = 12) {
    const xy = [];
    for (let i = 0; i < n; i++) xy.push(...polar(x, y, r, i * 360 / n));
    fan(z, c, ...xy);
  }
  function leaf(z, c, x, y, X, Y, w) {
    stroke(z, c, [1, w, w * .74, 1], x, y, x * .6 + X * .4, y * .6 + Y * .4,
      x * .3 + X * .7, y * .3 + Y * .7, X, Y);
  }
  function star(z, c, x, y, r) {
    fan(z, c, x - r, y, x, y + r * .24, x + r, y, x, y - r * .24);
    fan(z, c, x, y + r * 1.3, x - r * .26, y, x, y - r * 1.3, x + r * .26, y);
  }
  function rays(x, y, r, count, start, sweep, length) {
    for (let i = 0; i < count; i++) {
      const a = start + sweep * i / count;
      fan(1, i % 3 ? ink : red, ...polar(x, y, r, a - 1.7), ...polar(x, y, r, a + 1.7),
        ...polar(x, y, r + length * (i % 3 ? .48 : 1), a));
    }
  }
  // 네 장을 이어 읽는 기록대와 계단형 모서리 장식.
  for (const y of [18, 76]) stroke(2, ink, 5, -239, y, 239, y);
  stroke(2, red, 3, -211, 86, 211, 86);
  for (let i = -5; i <= 5; i++) {
    const sign = signs[(i * 3 + 16 + variant * 2) % signs.length];
    for (const path of sign) stroke(2, i % 4 ? ink : red, 4.6, ...path.map((p, j) => p + (j % 2 ? 47 : i * 43)));
  }
  for (const s of [-1, 1]) {
    stroke(2, ink, 6, 247*s, 458, 247*s, 523, 206*s, 523, 206*s, 561, 136*s, 561);
    stroke(2, red, 4, 235*s, 483, 235*s, 511, 193*s, 511, 193*s, 549, 164*s, 549);
    disk(2, jade, 233*s, 548, 14, 4);
    disk(2, red, 239*s, 47, 6, 4);
  }

  // 달의 빈자리에 앉아 첫 씨앗을 받는 토끼.
  function hare() {
    rays(-15, 325, 207, 33, -27, 330, 30);
    arc(2, ink, 5, -15, 325, 197, 28, 332);
    arc(2, ochre, 4, -15, 325, 185, 36, 323);
    stroke(3, red, [1, 14, 27, 40, 54, 60, 65, 61, 49, 32, 16, 1],
      -39, 506, -95, 481, -139, 442, -168, 394, -179, 337, -169, 271,
      -133, 220, -80, 185, -14, 167, 50, 175, 110, 205, 154, 250);
    for (let a = 150; a <= 290; a += 10) disk(4, gold, ...polar(-15, 325, 163, a), a % 30 ? 3 : 7, 4);
    // 두 귀와 이마, 볼, 등에서 발끝까지 한 덩이로 이어진 먹선.
    leaf(5, ink, 19, 374, -102, 452, 29);
    leaf(6, ochre, 3, 385, -86, 444, 8);
    leaf(5, ink, 36, 374, -43, 513, 35);
    leaf(6, red, 22, 400, -35, 499, 12);
    fan(5, ink, -1, 365, 10, 387, 31, 400, 54, 401, 75, 393, 100, 366, 95, 354, 72, 342, 32, 334, 6, 345);
    fan(5, ink, -99, 246, -93, 278, -75, 304, -9, 348, 10, 370, 52, 350, 43, 292, 15, 238, -23, 211, -74, 213, -93, 226);
    disk(5, ink, -106, 262, 24);
    leaf(5, ink, -76, 219, 86, 211, 29);
    stroke(5, ink, [24, 18, 14, 4], 33, 318, 72, 287, 105, 293, 128, 307);
    stroke(5, ink, [21, 17, 10, 2], 14, 294, 64, 264, 98, 266, 118, 284);
    leaf(7, gold, 41, 381, 77, 377, 14);
    disk(8, ink, 61, 380, 5);
    disk(9, light, 63, 382, 2.5, 7);
    stroke(6, jade, 11, 1, 353, 19, 336, 47, 326);
    stroke(7, gold, 3, -3, 349, 17, 330, 46, 319);
    disk(8, gold, 29, 322, 7, 4);
    stroke(7, ochre, [1, 5, 6, 5, 4, 2], -80, 270, -57, 289, -29, 290, -6, 274, -2, 252, -16, 235);
    arc(7, gold, 4, -42, 257, 15, -125, 160);
    star(7, jade, -42, 257, 10);
    for (let i = 0; i < 3; i++) stroke(6, gold, 3, -4 + 10*i, 307, 1 + 10*i, 315);
    disk(4, ink, 137, 329, 24, 20);
    disk(5, jade, 137, 329, 18, 16);
    star(6, light, 137, 329, 13);
    for (const [x, y, r] of [[113, 426, 18], [159, 392, 8], [207, 340, 12], [-111, 364, 14], [53, 457, 9]]) star(5, ink, x, y, r);
  }

  // 씨앗에서 자란 나무. 줄기의 마디마다 열매가 맺힌다.
  function tree() {
    disk(1, red, 0, 466, 55, 32);
    arc(2, ink, 4, 0, 466, 63);
    rays(0, 466, 71, 18, 0, 180, 21);
    star(3, gold, 0, 471, 31);
    disk(4, light, 0, 471, 7, 8);
    stroke(5, ink, [92, 62, 39, 36, 21, 11, 1], 0, 148, -5, 192, 12, 247, 0, 302, -4, 365, 6, 389, 0, 426);
    stroke(6, ochre, [1, 8, 6, 4, 1], -24, 153, -14, 196, 6, 254, -3, 283, -7, 337);
    for (const s of [-1, 1]) {
      const branch = (w, ...xy) => stroke(5, ink, w, ...xy.map((v, i) => i % 2 ? v : s*v));
      branch([62, 37, 18, 9, 2], 0, 177, 53, 150, 97, 146, 140, 117, 205, 110);
      branch([30, 17, 7, 1], 2, 163, 42, 121, 75, 111, 101, 105);
      branch([18, 10, 2], 66, 152, 132, 154, 181, 181);
      branch([32, 22, 17, 14, 7, 2], 0, 247, 56, 278, 136, 279, 182, 309, 204, 359, 226, 376);
      branch([21, 15, 10, 4], 0, 307, 60, 355, 80, 419, 119, 456);
      branch([19, 13, 9, 2], 54, 351, 112, 351, 144, 389, 181, 405);
      branch([12, 7, 1], 123, 278, 145, 247, 182, 234);
      branch([9, 6, 2], 85, 278, 85, 317, 67, 332);
      for (const [x, y, X, Y, w] of [[201, 352, 181, 395, 19], [204, 350, 243, 322, 20], [169, 300, 145, 346, 21],
        [116, 358, 107, 411, 23], [141, 387, 150, 442, 22], [166, 399, 215, 428, 20], [98, 434, 104, 507, 23],
        [99, 435, 159, 480, 26], [50, 345, 36, 389, 17], [63, 276, 42, 322, 18], [132, 267, 88, 238, 19],
        [161, 243, 208, 271, 21], [163, 240, 194, 202, 17], [134, 154, 114, 186, 13]]) {
        leaf(5, ink, x*s, y, X*s, Y, w);
        leaf(6, jade, x*s, y, (X*.8+x*.2)*s, Y*.8+y*.2, w*.36);
      }
      for (const [x, y, r] of [[76, 213, 21], [212, 294, 12], [173, 370, 15], [129, 422, 11]]) {
        stroke(4, ink, 4, x*s, y + r, x*s, y + r + 42);
        disk(5, ink, x*s, y, r + 4);
        disk(6, red, x*s, y, r);
        star(7, gold, x*s, y, r*.65);
      }
      star(4, red, 211*s, 462, 13);
    }
    leaf(7, jade, 0, 123, 8, 211, 32);
    star(8, light, 4, 160, 12);
  }

  // 나무로 지은 배. 뱃머리의 눈은 해를, 돛의 눈은 별을 좇는다.
  function boat() {
    disk(2, red, 139, 435, 54, 32);
    arc(2, ink, 5, 139, 435, 62);
    rays(139, 435, 71, 24, 0, 360, 19);
    star(3, gold, 139, 435, 31);
    disk(4, light, 139, 435, 7);
    stroke(3, ink, 10, -34, 189, -34, 537);
    stroke(3, red, [31, 26, 16, 1], -39, 511, -85, 519, -123, 505, -179, 515);
    disk(4, ochre, -34, 539, 12, 4);
    stroke(2, ink, 4, -194, 249, -34, 483, 175, 239);
    fan(4, ink, -47, 247, -169, 267, -148, 351, -113, 413, -47, 479);
    fan(4, ink, -21, 247, -21, 471, 39, 416, 79, 359, 104, 297, 109, 263);
    for (const s of [-1, 1]) {
      for (const [y, dx] of [[277, 115], [313, 103], [351, 86], [389, 62], [427, 30]]) {
        stroke(5, ochre, [6, 2], -34+20*s, y, -34+dx*s, y+14);
      }
      leaf(6, jade, -34+32*s, 288, -34+32*s, 423, 37);
      star(7, gold, -34+32*s, 351, 15);
    }
    stroke(5, ink, [1, 18, 44, 56, 60, 56, 49, 35, 19, 9], -231, 302, -209, 262, -155, 217,
      -100, 197, 0, 189, 96, 197, 159, 223, 193, 258, 207, 305, 226, 324);
    arc(5, ink, 12, 211, 328, 17, -40, 245);
    disk(6, jade, 211, 328, 8);
    stroke(6, red, 8, -199, 256, -150, 227, -98, 210, 0, 201, 99, 211, 163, 239, 192, 268);
    for (let i = -5; i <= 5; i++) disk(7, i % 2 ? gold : jade, 24*i, 182 + i*i*.9, 9, 4);
    leaf(7, gold, 136, 203, 191, 248, 23);
    disk(8, ink, 161, 224, 8);
    disk(9, light, 161, 224, 4, 8);
    for (let i = -2; i <= 2; i++) {
      const x = i*88, y = 115 + i*i*5;
      stroke(3, jade, [1, 7, 11, 9, 5, 1], x-47, y, x-13, y+5, x+11, y+24, x+30, y+24, x+34, y+10, x+20, y+9);
      stroke(3, ink, 4, x-14, y-5, x+9, y+6);
    }
    for (const [x, y, r] of [[-197, 396, 18], [-148, 459, 10], [141, 314, 14], [44, 493, 10], [-224, 340, 8]]) star(3, ink, x, y, r);
  }

  // 별을 이으면 배를 인도한 새가 드러나는 천문도.
  function sky() {
    arc(1, red, 8, 0, 326, 188);
    arc(1, ink, 4, 0, 326, 175);
    rays(0, 326, 200, 48, 0, 360, 28);
    for (let a = 0; a < 360; a += 45) {
      const [x, y] = polar(0, 326, 188, a);
      disk(2, ink, x, y, 15);
      disk(3, a % 90 ? ochre : jade, x, y, 9, 4);
    }
    arc(2, ochre, 4, 0, 326, 130, 20, 160);
    star(3, red, 0, 418, 31);
    star(4, light, 0, 418, 12);
    for (const s of [-1, 1]) {
      // 벌어진 큰 날개와 겹깃
      stroke(5, ink, [47, 62, 65, 45, 8], 0, 302, 44*s, 328, 100*s, 364, 163*s, 393, 231*s, 464);
      for (let i = 0; i < 6; i++) {
        const x = 24 + 23*i, y = 303 + 13*i, X = 103 + 27*i, Y = 238 + 32*i;
        leaf(5, ink, x*s, y+28, X*s, Y, 31);
        leaf(6, i % 2 ? ochre : jade, (x+19)*s, y+8, (X-9)*s, Y+6, 9);
      }
      leaf(5, ink, 0, 286, 73*s, 154, 37);
      leaf(6, red, 0, 275, 62*s, 172, 11);
      star(3, ink, 214*s, 192, 14);
      star(3, jade, 126*s, 509, 10);
    }
    leaf(5, ink, 0, 348, 0, 137, 53);
    stroke(5, ink, [48, 30, 26, 34, 4], 0, 293, 0, 323, -10, 351, 7, 365, 46, 353);
    disk(6, gold, 7, 367, 6, 8);
    leaf(6, jade, 0, 279, 0, 164, 16);
    const chain = [-199, 428, -143, 370, -84, 362, -48, 314, 0, 297, 62, 349, 113, 349, 155, 393, 206, 435];
    stroke(7, gold, 4, ...chain);
    for (let i = 0; i < chain.length; i += 2) {
      const x = chain[i], y = chain[i+1], r = i === 8 ? 23 : 13;
      disk(8, ink, x, y, r);
      star(9, gold, x, y, r);
      disk(10, light, x, y, r * .38, 8);
    }
  }
  [hare, tree, boat, sky][variant]();
  return mesh;
}
