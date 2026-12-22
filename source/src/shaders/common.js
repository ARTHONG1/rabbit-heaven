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
fn skyAbove(d: vec3f) -> vec3f {
  let sd = normalize(F.sun.xyz);
  let h = max(d.y, 0.0);
  let mu = max(dot(d, sd), 0.0);
  let sunward = pow(mu, 6.0);
  // 복숭아색 수평선에서 청명한 푸른 하늘로. 해를 등진 구름에는 엷은 보랏빛.
  var c = mix(vec3f(.98,.69,.59), vec3f(.057,.22,.68), pow(min(h * 2.1, 1.0), .44));
  let wind = vec2f(.005, .0015) * F.cam.w;
  if (h > .008) {
    let p = d.xz * (1.77 / (.16 + h)) + wind;
    let curl = fbm2(p * 1.5, 2);
    let q = fbm2(p + .74 * curl, 4);
    let cotton = smoothstep(.33, .71, q - .20 * h) * smoothstep(.008, .09, h);
    let cloud = mix(vec3f(.63,.61,.83), vec3f(1.33,1.09,.91), q);
    c = mix(c, cloud, cotton) + SUNC * sunward * cotton * (1.0 - cotton) * 1.65;
  }
  if (h < .10) {
    // 두 겹의 먼 구름 둑 사이로 떠 있는 섬. 방위각 경계 없이 수평선을 잇는다.
    let bank = fbm2(d.xz * 7.0 + wind, 3);
    let ridge = .014 + .036 * bank + .014 * vnoise(d.xz * 56.0);
    let island = smoothstep(.58,.73,vnoise(d.xz * 10.0 + 2.7));
    c = mix(c, vec3f(.51,.50,.72), island * (1.0 - smoothstep(ridge - .006, ridge, h)) * .65);
    let lip = .073 * bank - .014;
    let mist = 1.0 - smoothstep(lip - .015, lip + .025, h);
    c = mix(c, mix(vec3f(.76,.67,.84), vec3f(1.3,.99,.80), bank), mist * .76);
  }
  // 보름달과 해무리는 남기되 넓은 후광보다 해 가까이 빛을 모은다.
  let md = dot(d, normalize(MOON_DIR));
  c = mix(c, vec3f(1.9,1.85,1.75), smoothstep(.99955,.9997,md));
  c += vec3f(.05,.05,.07) * pow(max(md,0.0),200.0);
  let halo = (mu - .927) * 95.0;
  c += SUNC * (.38 * sunward + 1.15 * pow(mu,140.0) + .08 * exp(-halo * halo));
  return c + SUNC * 80.0 * smoothstep(.9994, .9998, mu);
}

// 구름바다: 같은 바람에 흐르는 굴곡을 해 쪽에서 한 번 더 읽어 골과 볕을 나눈다.
fn cloudMass(q: vec2f) -> f32 {
  return fbm2(q + 1.22 * fbm2(q * 1.47, 2), 4);
}
fn cloudSea(d: vec3f) -> vec3f {
  let t = (CLOUD_Y - F.cam.y) / min(d.y, -.002);
  let horizon = skyAbove(vec3f(d.x, 0.0, d.z) / max(length(d.xz), .001));
  if (t >= 650.0) { return horizon; }
  let sd = normalize(F.sun.xyz);
  let p = F.cam.xz + d.xz * t;
  let wind = vec2f(.012,.0048) * F.cam.w;
  let q = p * .032 + wind;
  let mass = cloudMass(q);
  let slope = mass - cloudMass(q + sd.xz * .082);
  let detail = 1.0 - smoothstep(120.0, 420.0, t);
  let light = clamp(.95 + 1.85 * slope * detail, .69, 1.33);
  let crest = smoothstep(.24, .69, mass);
  var c = mix(vec3f(.29,.28,.49), vec3f(1.24,.99,.87), crest) * light;
  // 2차 층은 더 천천히 흘러 골짜기 아래로 비친다.
  let lower = fbm2(p * .019 + wind * .36 + 9.0, 3);
  c = mix(c, vec3f(.65,.54,.79) + SUNC * .46 * lower, (1.0 - crest) * smoothstep(.31,.69,lower));
  c += SUNC * pow(max(dot(d,sd),0.0),6.0) * (.26 + .45 * crest);
  let coverage = smoothstep(.002,.11,-d.y) * (1.0 - smoothstep(65.0,650.0,t));
  return mix(horizon, c, coverage);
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
