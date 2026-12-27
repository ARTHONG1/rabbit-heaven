// 공통 WGSL: 프레임 상수, 하늘, 안개, 조명, 그림자
export const BASE = /* wgsl */ `
diagnostic(off, derivative_uniformity);
struct Frame {
  vp: mat4x4f,
  ivp: mat4x4f,
  lvp: mat4x4f,
  cam: vec4f,      // xyz, w = time
  sun: vec4f,      // dir (to sun), w = intensity
  res: vec4f,      // w, h, 1/w, 1/h
  player: vec4f,   // xyz, w = speed
  misc: vec4f,     // x = exposure, y = shadow texel, z = lod scale, w = 아래 세계 전망
  nvp: mat4x4f,    // 가까운 그림자
  near: vec4f,     // xy = 1m의 uv 크기, z = 번짐 계산, w = 켜짐
};
@group(0) @binding(0) var<uniform> F: Frame;
@group(0) @binding(1) var shadowMap: texture_depth_2d;
@group(0) @binding(2) var shadowSmp: sampler_comparison;
@group(0) @binding(3) var nearMap: texture_depth_2d;
@group(0) @binding(4) var cloudTex: texture_2d<f32>;   // sky-noise.js: 몸통, 솜털, 굴곡, 쓸린 결
@group(0) @binding(5) var rippleTex: texture_2d<f32>;  // sky-noise.js: 기울기 xz, 높이, 마루
@group(0) @binding(6) var tileSmp: sampler;
@group(0) @binding(7) var stoneTex: texture_2d<f32>;
// 베이크의 U,V는 각각 지면의 +X,+Z. 미세 노멀은 기존 경사에 접하는 성분만 쓴다.
fn aggregateNormal(n: vec3f, xy: vec2f, amount: f32) -> vec3f {
  let d = vec3f(xy.x-.5,0.,xy.y-.5)*2.;
  return normalize(n+(d-n*dot(d,n))*amount);
}

const PI = 3.14159265;
fn hash12(p: vec2f) -> f32 {
  var q = fract(p * vec2f(123.34, 456.21));
  q += dot(q, q + 45.32);
  return fract(q.x * q.y);
}
fn hash13(p: vec3f) -> f32 {
  var q = fract(p * 0.1031);
  q += dot(q, q.zyx + 31.32);
  return fract((q.x + q.y) * q.z);
}
fn vnoise(p: vec2f) -> f32 {
  let i = floor(p); let f = fract(p);
  let u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2f(1, 0)), u.x),
             mix(hash12(i + vec2f(0, 1)), hash12(i + vec2f(1, 1)), u.x), u.y);
}
fn fbm2(p0: vec2f, oct: i32) -> f32 {
  var p = p0; var s = 0.0; var a = 0.5;
  for (var i = 0; i < oct; i++) { s += a * vnoise(p); p = mat2x2f(1.6, 1.2, -1.2, 1.6) * p; a *= 0.5; }
  return s;
}

const DISK = array<vec2f, 8>(vec2f(-0.94, -0.40), vec2f(0.95, -0.77), vec2f(-0.09, -0.93), vec2f(0.34, 0.29),
                             vec2f(-0.82, 0.54), vec2f(0.53, 0.92), vec2f(0.20, -0.42), vec2f(-0.44, 0.04));
// 가까운 그림자. 가리는 물체와 멀수록 번지고, 발밑처럼 맞닿은 곳은 또렷하다.
fn nearShadow(uv: vec2f, z: f32, rot: mat2x2f) -> f32 {
  var radius = 0.035;
  if (F.near.z > 0.5) {
    let dim = vec2f(textureDimensions(nearMap));
    var gap = 0.0; var hits = 0.0;
    for (var i = 0; i < 8; i++) {
      let d = z - textureLoad(nearMap, vec2i((uv + rot * DISK[i] * 0.16 * F.near.xy) * dim), 0);
      if (d > 0.0) { gap += d; hits += 1.0; }
    }
    if (hits == 0.0) { return 1.0; }
    radius = clamp(gap / hits * 600.0 * 0.022, 0.012, 0.16);
  }
  var s = 0.0;
  for (var i = 0; i < 8; i++) {
    s += textureSampleCompareLevel(nearMap, shadowSmp, uv + rot * DISK[i] * radius * F.near.xy, z);
  }
  return s / 8.0;
}
fn shadowAt(wp: vec3f, n: vec3f) -> f32 {
  if (F.misc.w > .5) { return 1.0; }
  let sd = normalize(F.sun.xyz);
  // 회전된 포아송 디스크 PCF
  let ang = hash12(wp.xz * 13.1 + wp.y * 5.3) * 6.2831;
  let rot = mat2x2f(cos(ang), sin(ang), -sin(ang), cos(ang));
  var close = 1.0; var weight = 0.0;
  if (F.near.w > .5) {
    let q = F.nvp * vec4f(wp + n * 0.035 + sd * 0.02, 1.0);
    weight = 1.0 - smoothstep(0.80, 0.97, max(abs(q.x), abs(q.y)));
    if (weight > 0.0) { close = nearShadow(q.xy * vec2f(0.5, -0.5) + 0.5, q.z - 0.00004, rot); }
    if (weight >= 1.0) { return close; }
  }
  let p = wp + n * 0.08 + sd * 0.05;
  let lp = F.lvp * vec4f(p, 1.0);
  let uv = lp.xy * vec2f(0.5, -0.5) + 0.5;
  if (any(uv < vec2f(0.0)) || any(uv > vec2f(1.0)) || lp.z > 1.0) { return mix(1.0, close, weight); }
  let ts = F.misc.y;
  var s = 0.0;
  for (var i = 0; i < 8; i++) {
    s += textureSampleCompareLevel(shadowMap, shadowSmp, uv + rot * DISK[i] * ts * 1.6, lp.z - 0.0006);
  }
  let edge = smoothstep(0.0, 0.06, min(min(uv.x, uv.y), min(1.0 - uv.x, 1.0 - uv.y)));
  return mix(mix(1.0, s / 8.0, edge), close, weight);
}
// 겹겹의 꽃잎용 단일 샘플. 가까이에서는 흔들리는 가지 사이로 빛이 새어 든다.
fn petalShadow(wp: vec3f) -> f32 {
  let p = vec4f(wp + normalize(F.sun.xyz) * .12, 1.0);
  if (F.near.w > .5) {
    let q = F.nvp * p;
    if (max(abs(q.x), abs(q.y)) < .9) {
      return textureSampleCompareLevel(nearMap, shadowSmp, q.xy * vec2f(.5, -.5) + .5, q.z - .0004);
    }
  }
  let q = F.lvp * p;
  return textureSampleCompareLevel(shadowMap, shadowSmp, q.xy * vec2f(.5, -.5) + .5, q.z - .0006);
}
// 무늬의 높낮이를 화면 미분으로 법선에 옮긴다. 같은 무늬를 다시 계산하지 않아 싸다.
fn bump(n: vec3f, wp: vec3f, height: f32, fade: f32) -> vec3f {
  let dx = dpdxFine(wp); let dy = dpdyFine(wp);
  let r1 = cross(dy, n); let r2 = cross(n, dx);
  let det = dot(dx, r1);
  // 털끝처럼 법선과 면이 어긋난 얇은 삼각형에서는 미분이 튀므로 끈다.
  let facing = abs(det) / max(length(cross(dx, dy)), 1e-9);
  let g = (dpdxFine(height) * r1 + dpdyFine(height) * r2) * sign(det) / max(abs(det), 1e-9);
  return normalize(n - g * fade * smoothstep(0.25, 0.6, facing) / max(1.0, length(g) / 0.9));
}
`;
// 천국 전용 대기. 생활동과 블록 세계는 기존 하늘과 안개를 그대로 쓴다.
const heavenAir = /* wgsl */ `
fn cloudAt(uv: vec2f, lod: f32) -> vec4f { return textureSampleLevel(cloudTex, tileSmp, uv, lod); }
// 화면 한 픽셀이 무늬에서 차지하는 크기로 축소본을 고른다. 수평선에서도 자글거리지 않는다.
fn cloudLod(size: f32) -> f32 {
  return max(log2(max(size * F.res.w * f32(textureDimensions(cloudTex).x), 1e-4)), 0.0);
}
// 수평선의 공기빛: 해 쪽은 금빛, 등진 쪽은 새벽 그림자가 남은 연보라. 하늘과 구름바다가 여기서 만난다.
fn horizonAir(d: vec3f) -> vec3f {
  let sd = normalize(F.sun.xyz);
  let side = dot(normalize(d.xz + vec2f(1e-5)), normalize(sd.xz)) * .5 + .5;
  return mix(vec3f(.70,.62,.80), vec3f(1.16,.84,.64), smoothstep(.1, 1.0, side)) + SUNC * .34 * pow(side, 14.0);
}
// 멀리 솟은 뭉게구름 한 겹. x = 덮는 정도, y = 볕, z = 두께
fn tower(az: f32, h: f32, tiles: f32, seed: f32, top: f32, lod: f32) -> vec3f {
  let drift = seed + F.cam.w * .00022 * tiles;
  let crown = cloudAt(vec2f(az * tiles + drift, seed), 3.0).b;
  let peak = top * (.12 + 1.75 * smoothstep(.34, .84, crown));
  if (h > peak + top * .5) { return vec3f(0.0); }
  let uv = vec2f(az * tiles + drift, seed - h * tiles * .1592);
  let a = cloudAt(uv, lod);
  let fine = cloudAt(uv * 3.0 + .37, lod + 1.585).g;
  let puff = (a.r - .5) * .55 + (a.g - .5) * .62 + (fine - .5) * .22;
  let edge = peak - h + puff * top * .9;
  let cover = smoothstep(0.0, top * .10, edge);
  if (cover <= 0.0) { return vec3f(0.0); }
  // 해가 있는 쪽으로 옮겨 읽은 두께와 견주면 둥근 덩어리마다 볕과 그늘이 갈린다.
  let sd = normalize(F.sun.xyz);
  let turn = fract(atan2(sd.z, sd.x) / 6.2831853 - az + .5) - .5;
  let to = normalize(vec2f(turn * 6.2831853, h - sd.y) + vec2f(1e-4));
  let b = cloudAt(uv + to * .017, lod);
  let c = cloudAt(uv + to * .052, lod + 1.0);
  let near = (a.r - b.r) * .55 + (a.g - b.g) * .62;
  let wide = (a.r - c.r) * .8;
  let light = clamp(.50 + near * 1.75 + wide * .75 + (h / max(peak, .01) - .5) * .32, 0.0, 1.0);
  return vec3f(cover, light, smoothstep(0.0, top * .55, edge));
}
fn towerColor(t: vec3f, sunward: f32, haze: f32, air: vec3f) -> vec3f {
  var c = mix(vec3f(.40,.41,.66), vec3f(1.46,1.17,.93), t.y * t.y * (3.0 - 2.0 * t.y));
  c = mix(c, vec3f(.92,.66,.70), (1.0 - abs(t.y * 2.0 - 1.0)) * .22);  // 볕과 그늘 사이의 분홍
  c += SUNC * sunward * (1.0 - t.z) * 1.5;                              // 얇은 가장자리를 뚫는 빛
  return mix(c, air, haze);
}

fn skyAbove(d: vec3f) -> vec3f {
  let sd = normalize(F.sun.xyz);
  let h = max(d.y, 0.0);
  let mu = max(dot(d, sd), 0.0);
  let sunward = pow(mu, 6.0);
  let air = horizonAir(d);
  // 지평선 공기빛에서 맑은 청색, 머리 위 짙은 쪽빛으로.
  var c = mix(air, vec3f(.25,.45,.86), 1.0 - exp(-h * 8.5));
  c = mix(c, vec3f(.050,.185,.60), smoothstep(.04, .80, h));
  c += SUNC * (.30 * sunward + .10 * pow(mu, 2.0) * (1.0 - h));
  // 보름달은 구름 뒤에 있다.
  let md = dot(d, normalize(MOON_DIR));
  if (md > .9) {
    c = mix(c, vec3f(1.9,1.85,1.75) * (.86 + .28 * cloudAt(d.xy * 9.0, 0.0).b), smoothstep(.99955,.9997,md));
    c += vec3f(.05,.05,.07) * pow(md,200.0);
  }
  let halo = (mu - .927) * 95.0;
  c += SUNC * (1.15 * pow(mu,140.0) + .05 * exp(-halo * halo) + 80.0 * smoothstep(.9994, .9998, mu));

  let wind = vec2f(.0011, .0004) * F.cam.w;
  if (h > .03) {
    let p = d.xz / (.13 + h);
    let size = 1.03 / ((.13 + h) * sqrt(.13 + h));
    // 아주 높은 새털구름: 바람결을 따라 길게 쓸린다.
    let s = vec2f(dot(p, vec2f(.80,.60)) * .070, dot(p, vec2f(-.60,.80)) * .21) + wind * .45;
    let veil = cloudAt(s, cloudLod(size * .16));
    let strand = cloudAt(s * vec2f(2.0, 5.0) + .31, cloudLod(size * .6)).a;
    let cirrus = smoothstep(.54, .98, veil.b * .62 + veil.a * .18 + strand * .30) * smoothstep(.05, .28, h);
    c = mix(c, vec3f(1.06,.98,1.02) + SUNC * sunward * .7, cirrus * .50);
    // 가운데 높이의 조각구름: 밑면은 그늘지고 해 쪽 가장자리가 빛난다.
    let q = p * .155 + wind;
    let lod = cloudLod(size * .155);
    let a = cloudAt(q, lod);
    let f = cloudAt(q * 3.7 + .13, lod + 1.9);
    let body = a.r * .70 + a.b * .36 + (f.g - .5) * .24 + (f.r - .5) * .10;
    let cover = smoothstep(.675, .800, body) * smoothstep(.07, .30, h);
    if (cover > 0.0) {
      let b = cloudAt(q + normalize(sd.xz) * .022, lod);
      let toSun = b.r * .70 + b.b * .36;
      let thick = smoothstep(.60, .95, body);
      let lit = clamp(.66 + (a.r * .70 + a.b * .36 - toSun) * 3.4 + (f.g - .5) * .5 - thick * .42, 0.0, 1.0);
      let cloud = mix(vec3f(.47,.49,.74), vec3f(1.44,1.20,1.0), lit) + SUNC * sunward * (1.0 - thick) * 1.6;
      c = mix(c, cloud, cover * .94);
    }
  }
  if (h < .42) {
    // 수평선을 따라 선 뭉게구름 두 겹. 먼 겹일수록 공기빛에 잠긴다.
    let az = atan2(d.z, d.x) / 6.2831853;
    let far = tower(az, h, 6.0, .17, .060, cloudLod(.98));
    if (far.x > 0.0) { c = mix(c, towerColor(far, sunward, .38, air), far.x); }
    let close = tower(az, h, 3.0, .61, .100, cloudLod(.49));
    if (close.x > 0.0) { c = mix(c, towerColor(close, sunward, .16 + .30 * (1.0 - smoothstep(0.0, .12, h)), air), close.x); }
    if (h < .10) {
      // 구름 둑 사이로 떠 있는 먼 섬
      let ridge = .013 + .030 * vnoise(d.xz * 14.0) + .012 * vnoise(d.xz * 56.0);
      let island = smoothstep(.60, .74, vnoise(d.xz * 10.0 + 2.7));
      c = mix(c, mix(vec3f(.46,.47,.70), air, .30), island * (1.0 - smoothstep(ridge - .004, ridge, h)) * .72);
      let mist = .024 * cloudAt(vec2f(az * 4.0 + wind.x, .43), 2.0).b;
      c = mix(c, air, 1.0 - smoothstep(0.0, .030 + mist, h));
    }
  }
  return c;
}

// 구름바다: 솟은 덩어리의 높이를 짧게 따라가 실제로 앞뒤가 가려지게 한다.
const SEA_RISE = 8.0;
fn seaHeight(p: vec2f, swell: f32, lod: f32) -> f32 {
  let s = cloudAt(p * .0078, lod);
  return clamp(s.r * .66 + s.g * .16 + s.b * .18 + swell, 0.0, 1.0);
}
fn cloudSea(d: vec3f) -> vec3f {
  let down = max(-d.y, .002);
  let flat = (F.cam.y - CLOUD_Y) / down;
  let horizon = horizonAir(d);
  if (flat >= 900.0) { return horizon; }
  let sd = normalize(F.sun.xyz);
  let sunXZ = normalize(sd.xz);
  let wind = vec2f(.30,.12) * F.cam.w;
  let foot = flat / pow(down, .6);
  let lod = cloudLod(foot * .0078);
  let p0 = F.cam.xz + d.xz * flat + wind;
  // 큰 너울이 같은 무늬의 반복을 지우고 골짜기와 봉우리를 나눈다.
  let swell = (cloudAt(p0 * .00171 + .3, 0.0).b - .5) * .85;
  let rise = SEA_RISE * (1.0 - smoothstep(110.0, 420.0, flat));
  var p = p0; var high = 0.0;
  if (rise > .2) {
    let steps = select(4, 8, F.misc.z > .7);
    let reach = d.xz * min(rise / down, 60.0);
    let start = p0 - reach * .55;
    var last = 0.0; var gap = 1.0; var u = 0.0;
    for (var i = 1; i <= steps; i++) {
      u = f32(i) / f32(steps);
      high = seaHeight(start + reach * u, swell, lod);
      let g = 1.0 - u - high;
      if (g <= 0.0) { u = mix(last, u, gap / max(gap - g, 1e-4)); break; }
      last = u; gap = g;
    }
    p = start + reach * u;
  }
  high = seaHeight(p, swell, lod);
  let turn = mat2x2f(.80,.60,-.60,.80) * p;
  let fine = cloudAt(turn * .031, lod + 2.0);
  let fineSun = cloudAt((turn + mat2x2f(.80,.60,-.60,.80) * sunXZ * .9) * .031, lod + 2.0);
  let near = seaHeight(p + sunXZ * 2.4, swell, lod);
  let wide = seaHeight(p + sunXZ * 8.0, swell, lod + 1.0);
  let crisp = 1.0 - smoothstep(60.0, 380.0, flat);
  let slope = (high - near) * 2.7 + ((fine.g - fineSun.g) * .85 + (fine.r - fineSun.r) * .5) * crisp;
  let shade = smoothstep(.02, .34, wide - high);
  let light = clamp(.56 + slope + (high - .5) * .55 - shade * .38, 0.0, 1.0);
  var c = mix(vec3f(.36,.36,.62), vec3f(1.36,1.09,.90), light * light * (3.0 - 2.0 * light));
  c = mix(c, vec3f(.98,.70,.76), (1.0 - abs(light * 2.0 - 1.0)) * .24);
  // 낮은 골은 아래 하늘이 비치는 푸른 그늘
  let hollow = 1.0 - smoothstep(.10, .46, high + (fine.g - .5) * .16);
  c = mix(c, vec3f(.25,.29,.56), hollow * .72);
  c += SUNC * pow(max(dot(d,sd),0.0),6.0) * (.16 + .55 * light);
  let clear = exp(-max(flat - 30.0, 0.0) * .0052);
  return mix(horizon, c, clear * smoothstep(.002,.05,down));
}

fn skyColor(d: vec3f) -> vec3f {
  if (d.y < -0.002 && F.cam.y > CLOUD_Y) { return cloudSea(d); }
  return skyAbove(d);
}

// 큰 섬 사이의 거리에는 옅은 공기층, 낮은 풀밭과 절벽에는 짙은 물안개.
fn applyFog(col: vec3f, wp: vec3f) -> vec3f {
  let v = wp - F.cam.xyz;
  let dist = length(v);
  let d = v / max(dist, .001);
  let rim = pow(max(dot(d,normalize(F.sun.xyz)),0.0), 6.0);
  let haze = mix(vec3f(.62,.64,.84), vec3f(1.22,.87,.63), rim);
  let air = .0024 * dist + .0046 * max(dist - 12.0, 0.0);
  let altitude = 1.0 - .38 * smoothstep(5.0, 31.0, (F.cam.y + wp.y) * .5);
  var y = wp.y;
  if (F.misc.z > .7 && dist > 15.0 && y < 10.0) {
    let roll = vnoise(wp.xz * .047 + F.cam.w * vec2f(.012,.0048));
    y += (roll - .5) * 4.0 * smoothstep(15.0, 38.0, dist);
  }
  let meadow = (1.0 - smoothstep(.0, 8.0, y)) * smoothstep(15.0, 70.0, dist);
  let valley = max(-1.4 - y, 0.0) * smoothstep(9.0, 27.0, dist);
  let mist = 1.0 - exp(-air * altitude - .17 * meadow - .15 * valley);
  let bank = mix(vec3f(.89,.78,.91), vec3f(1.21,.94,.78), rim);
  return mix(mix(col, haze, mist), bank, 1.0 - smoothstep(CLOUD_Y - 2.0, CLOUD_Y + 8.0, y));
}

`;
const gardenAir = /* wgsl */ `// 천국의 황금 새벽 하늘
fn skyAbove(d: vec3f) -> vec3f {
  let sd = normalize(F.sun.xyz);
  let h = max(d.y, 0.0);
  var c = mix(SKYH, SKYZ, pow(h, 0.33));
  // 지평선 부근 복숭아 띠
  c = mix(c, vec3f(1.0, 0.70, 0.66), exp(-h * 18.0) * 0.3);
  let mu = max(dot(d, sd), 0.0);
  c += SUNC * (0.9 * pow(mu, 10.0) + 0.22 * pow(mu, 3.0)) * (1.0 - 0.6 * h);
  c += SUNC * 80.0 * smoothstep(0.9994, 0.9998, mu);
  let md = dot(d, normalize(MOON_DIR));
  c = mix(c, vec3f(1.9, 1.85, 1.75), smoothstep(0.99955, 0.9997, md));
  c += vec3f(0.6, 0.6, 0.8) * 0.08 * pow(max(md, 0.0), 200.0);
  // 높은 깃털 구름
  if (d.y > 0.0) {
    let uv = d.xz / (d.y + 0.1) * 0.8 + vec2f(F.cam.w * 0.003, 0.0);
    let cl = smoothstep(0.5, 0.82, fbm2(uv * 1.2, 4)) * smoothstep(0.0, 0.2, d.y);
    let cc = mix(vec3f(1.15, 0.95, 1.0), SUNC * 2.2, pow(mu, 3.0));
    // 구름 가장자리 은빛 테두리 (태양 쪽일수록 밝음)
    let edge = cl * (1.0 - cl) * 4.0;
    c = mix(c, cc, cl * 0.5) + SUNC * edge * pow(mu, 4.0) * 0.9;
  }
  // 태양 주위 22도 무리(헤일로)와 방사형 빛살
  let ang = acos(clamp(dot(d, sd), -1.0, 1.0));
  c += vec3f(1.0, 0.85, 0.7) * exp(-pow((ang - 0.384) * 40.0, 2.0)) * 0.10;
  if (F.misc.z > 0.7) {
    let tg = normalize(cross(sd, vec3f(0.0, 1.0, 0.0)));
    let bt = cross(tg, sd);
    let ra = atan2(dot(d, bt), dot(d, tg));
    let rays = pow(0.5 + 0.5 * sin(ra * 13.0 + sin(ra * 5.0 + F.cam.w * 0.05) * 2.0), 6.0);
    c += SUNC * rays * pow(mu, 8.0) * 0.45;
  }
  // 먼 떠있는 섬 실루엣 (방위각 노이즈)
  let az = atan2(d.z, d.x);
  let isl = smoothstep(0.62, 0.7, vnoise(vec2f(az * 9.0, 3.0))) ;
  let top = 0.018 + 0.03 * vnoise(vec2f(az * 60.0, 1.0));
  let band = smoothstep(top, top - 0.004, d.y) * smoothstep(-0.03, -0.005, d.y) * isl;
  c = mix(c, mix(vec3f(0.78, 0.74, 0.92), SKYH, 0.4), band * 0.8);
  return c;
}

// 구름바다: 수평면 y=CLOUD_Y 레이캐스트 + 노이즈 둔덕
fn cloudSea(d: vec3f) -> vec3f {
  let sd = normalize(F.sun.xyz);
  let t = (CLOUD_Y - F.cam.y) / min(d.y, -1e-4);
  let p = F.cam.xz + d.xz * t;
  let tm = F.cam.w * 0.012;
  let q = p * 0.022 + vec2f(tm, tm * 0.4);
  let n1 = fbm2(q, 5);
  let n2 = fbm2(q * 2.3 + 5.0, 3);
  let hgt = n1 * 0.75 + n2 * 0.25;
  // 둔덕의 경사로 햇빛 방향 명암
  let e = 0.6;
  let gx = fbm2(q + vec2f(e * 0.05, 0.0), 3) - fbm2(q - vec2f(e * 0.05, 0.0), 3);
  let gz = fbm2(q + vec2f(0.0, e * 0.05), 3) - fbm2(q - vec2f(0.0, e * 0.05), 3);
  let nrm = normalize(vec3f(-gx * 9.0, 1.0, -gz * 9.0));
  let lit = clamp(dot(nrm, sd) * 0.6 + 0.55, 0.0, 1.2);
  let shadowCol = vec3f(0.66, 0.58, 1.0);   // 라벤더 음영
  let litCol = vec3f(1.3, 1.12, 0.96);
  var c = mix(shadowCol, litCol, smoothstep(0.25, 0.85, lit * (0.6 + 0.6 * hgt)));
  c = mix(c, vec3f(1.2, 0.78, 0.88), smoothstep(0.45, 0.2, hgt) * 0.45); // 분홍 골
  let mu = max(dot(d, sd), 0.0);
  c += SUNC * pow(mu, 6.0) * 0.6;
  // 구름 꼭대기 햇빛 반짝임 + 구름 사이 깊은 골의 푸른 그림자
  let rv = reflect(d, nrm);
  c += SUNC * pow(max(dot(rv, sd), 0.0), 40.0) * smoothstep(0.55, 0.8, hgt) * 0.8;
  c = mix(c, vec3f(0.48, 0.50, 0.95), smoothstep(0.3, 0.12, hgt) * 0.35);
  // 멀수록 하늘빛 안개로 녹아듦
  let far = 1.0 - exp(-t * 0.0022);
  return mix(c, skyAbove(vec3f(d.x, 0.0, d.z)) * 1.02, far);
}

fn skyColor(d: vec3f) -> vec3f {
  if (d.y < -0.002 && F.cam.y > CLOUD_Y) { return cloudSea(d); }
  return skyAbove(d);
}

// 높이 감쇠가 있는 대기 안개 + 내향 산란
fn applyFog(col: vec3f, wp: vec3f) -> vec3f {
  let v = wp - F.cam.xyz;
  let dist = length(v);
  let d = v / max(dist, 1e-3);
  let k = 0.0024;
  let hf = 0.035;
  let y0 = F.cam.y;
  var fogAmt: f32;
  if (abs(d.y) > 1e-4) {
    fogAmt = k * exp(-hf * y0) * (1.0 - exp(-hf * d.y * dist)) / (hf * d.y);
  } else {
    fogAmt = k * exp(-hf * y0) * dist;
  }
  let t = 1.0 - exp(-max(fogAmt, 0.0));
  let mu = max(dot(d, normalize(F.sun.xyz)), 0.0);
  let fc = mix(mix(vec3f(1.0, 0.84, 0.74), vec3f(0.74, 0.84, 1.08), smoothstep(-0.05, 0.25, d.y)), SUNC * 1.5, pow(mu, 6.0));
  var o = mix(col, fc, t);
  // 구름바다에 잠기는 섬 아랫동은 구름색으로
  let sub = smoothstep(CLOUD_Y + 6.0, CLOUD_Y - 2.0, wp.y);
  o = mix(o, vec3f(1.05, 0.95, 1.02), sub);
  // 공기 중 금빛 산란 (태양 쪽 거리 비례 빛기둥)
  if (F.misc.z > 0.7) {
    let az = atan2(d.z, d.x);
    let beam = pow(max(sin(az * 9.0 + 1.7) * sin(az * 4.0 - F.cam.w * 0.02), 0.0), 2.0);
    o += SUNC * beam * pow(mu, 2.0) * (1.0 - exp(-dist * 0.01)) * 0.35;
  }
  return o;
}

`;
const gardenSky = realm => /* wgsl */ `
const REALM = ${realm}.0;
const SUNC = vec3f(1.0, 0.80, 0.56);
const SKYZ = vec3f(0.08, 0.30, 1.0);
const SKYH = vec3f(1.0, 0.80, 0.62);
const CLOUD_Y = -14.0;
const MOON_DIR = vec3f(-0.42, 0.36, -0.83);

${realm === 0 ? heavenAir : gardenAir}// 물리 기반 근사 조명: 태양 직사 + 반구 하늘광 + 바운스
fn shade(albedo: vec3f, n: vec3f, wp: vec3f, rough: f32, ao: f32, sss: f32, matte: bool) -> vec3f {
  let sd = normalize(F.sun.xyz);
  let v = normalize(F.cam.xyz - wp);
  let ndl = dot(n, sd);
  let sh = shadowAt(wp, n);
  let diff = max(ndl, 0.0);
  let wrap = max((ndl + 0.45) / 1.45, 0.0) * sss;
  let h = normalize(sd + v);
  let spPow = mix(160.0, 6.0, rough);
  let fres = 0.04 + 0.96 * pow(1.0 - max(dot(h, v), 0.0), 5.0);
  let spec = fres * pow(max(dot(n, h), 0.0), spPow) * (spPow + 8.0) / 25.0 * (1.0 - rough * 0.85);
  // 역광 투과 (잎, 귀)
  let trans = sss * pow(max(dot(-v, sd), 0.0), 4.0) * 0.8;
  let sunL = SUNC * F.sun.w;
  var c = albedo * (sunL * (diff + wrap * 0.35 + trans) * sh) + sunL * select(spec, 0.0, matte) * sh * diff;
  // 하늘빛: 머리 위 푸른빛, 해 쪽 수평선의 살굿빛, 반대쪽 옅은 보랏빛, 바닥에서 튀어 오른 흙빛.
  let level = 1.0 - abs(n.y);
  let toward = dot(n.xz, normalize(sd.xz)) * 0.5 + 0.5;
  let skyAmb = vec3f(0.47, 0.59, 0.90) * (0.5 + 0.5 * n.y) * (0.5 + 0.5 * n.y)
             + mix(vec3f(0.40, 0.40, 0.62), vec3f(0.80, 0.62, 0.50), toward) * (0.42 + 0.30 * level)
             + vec3f(0.25, 0.20, 0.14) * (0.5 - 0.5 * n.y);
  c += albedo * skyAmb * ao * 1.0;
  // 구름바다 반사광 (아래에서 올라오는 분홍빛)
  c += albedo * vec3f(0.62, 0.50, 0.58) * max(-n.y, 0.0) * 0.7 * ao;
  // 금빛 테두리광
  let rim = select(pow(1.0 - max(dot(n, v), 0.0), 4.0), 0.0, matte) * max(dot(-v, sd) * 0.5 + 0.5, 0.0);
  c += SUNC * rim * 0.35 * ao;
  // 하늘 반사 (매끈한 면: 대리석, 물, 금장식)
  let r = reflect(-v, n);
  let gloss = (1.0 - rough) * (1.0 - rough);
  let env = mix(vec3f(1.0, 0.88, 0.85), vec3f(0.55, 0.72, 1.1), smoothstep(-0.1, 0.5, r.y)) + SUNC * pow(max(dot(r, sd), 0.0), 12.0) * 1.5;
  c += env * (0.03 + 0.45 * pow(1.0 - max(dot(n, v), 0.0), 5.0)) * gloss * ao;
  return c;
}
`;
export const HEAVEN = gardenSky(0), LODGE = gardenSky(3), BLOCK = gardenSky(4);
export const COMMON = BASE + HEAVEN;
