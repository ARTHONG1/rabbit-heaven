// 유배지 WGSL: 흐린 밤하늘, 먹구름, 차가운 달, 검은 바다, 차가운 안개, 나트륨등 같은 주황 조명
export const PRISON = /* wgsl */ `
const REALM = 2.0;
const SUNC = vec3f(0.55, 0.62, 0.8);
const SEA_C = vec3f(0.03, 0.05, 0.07);
const CLOUD_Y = -14.0;
const MOON_DIR = vec3f(0.35, 0.42, -0.84);

fn lightning() -> f32 {
  let t = F.cam.w;
  let k = floor(t / 23.0);
  let ph = t - k * 23.0 - 4.0 - hash12(vec2f(k, 3.1)) * 12.0;
  return select(0.0, exp(-ph * 9.0) * (0.6 + 0.4 * sin(ph * 70.0)) + exp(-max(ph - 0.18, 0.0) * 6.0) * step(0.18, ph) * 0.5, ph > 0.0 && ph < 1.2);
}
fn searchBeam(d: vec3f) -> f32 {
  // 감시탑 탐조등이 하늘을 천천히 쓸고 지나감
  let t = F.cam.w;
  var b = 0.0;
  for (var k = 0; k < 2; k++) {
    let a = t * 0.35 + f32(k) * 3.1;
    let dir = normalize(vec3f(cos(a), 0.55, sin(a)));
    b += pow(max(dot(d, dir), 0.0), 900.0) * 0.8 + pow(max(dot(d, dir), 0.0), 60.0) * 0.06;
  }
  return b;
}
fn skyAbove(d: vec3f) -> vec3f {
  let h = max(d.y, 0.0);
  var c = mix(vec3f(0.11, 0.1, 0.11), vec3f(0.01, 0.015, 0.03), pow(h, 0.4));
  let md = dot(d, normalize(MOON_DIR));
  c = mix(c, vec3f(1.5, 1.55, 1.7), smoothstep(0.9993, 0.9995, md));
  c += vec3f(0.35, 0.4, 0.5) * 0.18 * pow(max(md, 0.0), 40.0);
  if (d.y > 0.0) {
    let uv = d.xz / (d.y + 0.15) * 0.8 + vec2f(F.cam.w * 0.01, F.cam.w * 0.004);
    let n = fbm2(uv * 1.3, 4);
    let cl = smoothstep(0.35, 0.72, n) * smoothstep(0.0, 0.2, d.y);
    let lit = 0.05 + 0.25 * pow(max(md, 0.0), 6.0);
    let cd = fbm2(uv * 3.7 + 5.0, 3);
    let under = vec3f(0.16, 0.09, 0.05) * smoothstep(0.35, 0.0, d.y);
    c = mix(c, vec3f(0.05, 0.06, 0.08) * (0.6 + 0.8 * cd) + vec3f(0.5, 0.55, 0.65) * lit + under, cl * 0.9);
  }
  c += vec3f(0.9, 0.92, 0.8) * searchBeam(d);
  c += vec3f(0.5, 0.55, 0.75) * lightning() * (0.4 + smoothstep(0.3, 0.8, fbm2(d.xz / (abs(d.y) + 0.2) * 2.0, 3)));
  return c;
}
// 검은 바다: 잔물결 + 달빛 반사 띠
fn seaAt(p: vec2f, d: vec3f) -> vec3f {
  let t = F.cam.w;
  let w = fbm2(p * 0.12 + vec2f(t * 0.05, t * 0.03), 4);
  let glint = pow(max(dot(reflect(d, normalize(vec3f(w - 0.5, 3.0, fbm2(p * 0.2 - t * 0.04, 3) - 0.5))), normalize(MOON_DIR)), 0.0), 40.0);
  // 섬 둘레 바위에 부서지는 흰 파도: 해안선(반지름≈76)에서 바깥으로 밀려왔다 사라지는 띠
  let r = length(p) + (fbm2(p * 0.05, 3) - 0.5) * 14.0;
  let wave = fract(r * 0.12 - t * 0.25);
  let foam = smoothstep(96.0, 74.0, r) * smoothstep(0.75, 1.0, wave) * smoothstep(0.35, 0.7, fbm2(p * 0.4 + t * 0.2, 3));
  let shore = smoothstep(84.0, 72.0, r) * smoothstep(0.4, 0.75, fbm2(p * 0.6 - t * 0.3, 3));
  return SEA_C * (0.7 + 0.6 * w) + vec3f(0.6, 0.65, 0.75) * glint * 0.6 + vec3f(0.35, 0.4, 0.45) * max(foam, shore) * (1.0 + lightning() * 3.0);
}
fn cloudSea(d: vec3f) -> vec3f {
  let t = (CLOUD_Y - F.cam.y) / min(d.y, -1e-4);
  let p = F.cam.xz + d.xz * t;
  let far = 1.0 - exp(-t * 0.006);
  return mix(seaAt(p, d), vec3f(0.06, 0.07, 0.09), far);
}
fn skyColor(d: vec3f) -> vec3f {
  if (d.y < -0.002 && F.cam.y > CLOUD_Y) { return cloudSea(d); }
  return skyAbove(d);
}
fn applyFog(col: vec3f, wp: vec3f) -> vec3f {
  let v = wp - F.cam.xyz;
  let dist = length(v);
  // 빗속 안개: 멀수록 짙고, 바닥 가까이 더 짙음. 나트륨등 근처는 주황빛으로 번짐
  let low = exp(-max(wp.y - 2.0, 0.0) * 0.12);
  let t = 1.0 - exp(-dist * (0.010 + 0.008 * low) * select(1.0, 0.10, F.misc.w > .5));
  var fc = vec3f(0.014, 0.019, 0.03) * (1.0 + lightning() * 8.0);
  let r = length(wp.xz);
  fc += vec3f(0.09, 0.045, 0.015) * smoothstep(60.0, 30.0, r) * smoothstep(0.0, 40.0, dist) * 0.6;
  let lit = select(col, col * vec3f(1.12,1.48,1.9) + vec3f(.004,.011,.023), F.misc.w > .5);
  return mix(lit, fc, t * 0.85);
}
// 해석적 스포트라이트: 위치 lp, 조준 방향 ld, 원뿔 cos(바깥, 안쪽), 세기 col
fn spot(wp: vec3f, n: vec3f, v: vec3f, rough: f32, lp: vec3f, ld: vec3f, c0: f32, c1: f32, col: vec3f) -> vec3f {
  let L = lp - wp;
  let d2 = dot(L, L);
  let l = L * inverseSqrt(d2);
  let cone = smoothstep(c0, c1, dot(-l, ld));
  if (cone <= 0.0) { return vec3f(0.0); }
  let ndl = max(dot(n, l), 0.0);
  let h = normalize(l + v);
  let sp = pow(max(dot(n, h), 0.0), mix(220.0, 8.0, rough)) * (1.0 - rough) * 6.0;
  return col * cone * (ndl + sp * ndl) / (1.0 + d2 * 0.02);
}
// 바깥 빛이 쇠창살(반지름 RING, 막대 간격 0.31m)을 지나며 바닥에 드리우는 줄무늬 그림자
fn barShadow(wp: vec3f, lp: vec3f) -> f32 {
  let o = lp.xz; let d = wp.xz - o;
  let A = dot(d, d); let B = dot(o, d); let C = dot(o, o) - 54.0 * 54.0;
  let disc = B * B - A * C;
  if (disc < 0.0) { return 1.0; }
  let t = (-B - sqrt(disc)) / A;
  if (t < 0.0 || t > 1.0) { return 1.0; }
  let hy = mix(lp.y, wp.y, t);
  if (hy > 10.0) { return 1.0; }
  let q = o + d * t;
  let arc = atan2(q.x, q.y) * 54.0;
  let bar = smoothstep(0.07, 0.03, abs(fract(arc / 0.31) - 0.5) * 0.31);
  let rail = max(smoothstep(0.12, 0.05, abs(hy - 2.4)), max(smoothstep(0.12, 0.05, abs(hy - 5.6)), smoothstep(0.14, 0.06, abs(hy - 9.1))));
  return 1.0 - 0.85 * max(bar, rail);
}
fn shade(albedo: vec3f, n: vec3f, wp: vec3f, rough: f32, ao: f32, sss: f32, matte: bool) -> vec3f {
  let sd = normalize(F.sun.xyz);
  let v = normalize(F.cam.xyz - wp);
  let ndl = dot(n, sd);
  let sh = shadowAt(wp, n);
  let diff = max(ndl, 0.0);
  let h = normalize(sd + v);
  let spPow = mix(160.0, 6.0, rough);
  let fres = 0.04 + 0.96 * pow(1.0 - max(dot(h, v), 0.0), 5.0);
  let spec = fres * pow(max(dot(n, h), 0.0), spPow) * (spPow + 8.0) / 25.0 * (1.0 - rough * 0.85);
  // 달빛: 약하고 차가움 + 번개 순간 섬광
  let fl = lightning();
  let sunL = SUNC * (F.sun.w * 0.12 + fl * 2.2);
  var c = albedo * sunL * (diff + max((ndl + 0.45) / 1.45, 0.0) * sss * 0.35) * sh + sunL * select(spec, 0.0, matte) * sh * diff;
  c += albedo * mix(vec3f(0.03, 0.035, 0.045), vec3f(0.055, 0.07, 0.1), n.y * 0.5 + 0.5) * ao * (1.0 + fl * 6.0);
  let lod = F.misc.z;
  // 나트륨 투광등 6개: 높이 8.6m에서 운동장 안쪽을 비춤
  let NA = vec3f(2.2, 1.45, 0.75) * 4.2;
  for (var k = 0; k < 6; k++) {
    let a = 0.5 + f32(k) * 1.0471976;
    let fp = vec2f(sin(a), cos(a)) * 34.0;
    let lp = vec3f(fp.x, 10.4, fp.y);
    let ld = normalize(vec3f(-fp.x * 0.22, -8.0, -fp.y * 0.22));
    c += albedo * spot(wp, n, v, rough, lp, ld, 0.42, 0.75, NA) * ao;
  }
  // 바깥 감시탑 탐조등 4개: 창살 너머로 안쪽을 비춰 줄무늬 그림자를 만듦 (가벼움 단계에서는 줄무늬 생략)
  for (var k = 0; k < 4; k++) {
    let a = 0.7853982 + f32(k) * 1.5707963;
    let tp = vec2f(sin(a), cos(a)) * 61.0;
    let lp = vec3f(tp.x, 15.2, tp.y);
    let sw = sin(F.cam.w * 0.21 + f32(k) * 1.7) * 0.5;
    let aim = vec3f(sin(a + 3.14159 + sw) * 18.0 - tp.x * 0.0, 2.0, cos(a + 3.14159 + sw) * 18.0);
    let tgt = vec3f(tp.x * 0.55 + aim.x, 2.0, tp.y * 0.55 + aim.z);
    let ld = normalize(tgt - lp);
    var s = spot(wp, n, v, rough, lp, ld, 0.93, 0.975, vec3f(1.6, 1.7, 1.9) * 60.0);
    if (lod > 0.6 && dot(s, s) > 0.0) { s *= barShadow(wp, lp); }
    c += albedo * s * ao;
  }
  // 가운데 감시탑 탐조등: 운동장을 천천히 원을 그리며 훑음 (부채꼴로 회전)
  let st = F.cam.w * 0.22;
  let tg = vec3f(sin(st) * (20.0 + 10.0 * sin(st * 0.7)), 2.0, cos(st) * (20.0 + 10.0 * sin(st * 0.7)));
  let cp = vec3f(0.0, 19.6, 0.0);
  c += albedo * spot(wp, n, v, rough, cp, normalize(tg - cp), 0.975, 0.99, vec3f(1.7, 1.75, 1.9) * 90.0) * ao;
  let rim = select(pow(1.0 - max(dot(n, v), 0.0), 4.0), 0.0, matte);
  c += vec3f(0.3, 0.38, 0.55) * rim * 0.35 * ao;
  c = c / (1.0 + max(max(c.r, c.g), c.b) * 0.12);
  return c;
}
`;

// 유배지 지형: 갈라진 콘크리트 운동장 + 농구장 흰 선 + 젖은 얼룩, 바깥은 검은 바위
export const PRISON_ALB = /* wgsl */ `
// 빗방울 파문: 격자마다 하나씩, 시간 따라 퍼지는 고리
fn ripple(p: vec2f) -> vec2f {
  let id = floor(p); let f = fract(p) - 0.5;
  let h = hash12(id);
  let o = vec2f(hash12(id + 3.7), hash12(id + 9.1)) - 0.5;
  let ph = fract(F.cam.w * 0.9 + h);
  let q = f - o * 0.6;
  let d = length(q);
  let w = sin((d - ph * 0.5) * 60.0) * smoothstep(0.08, 0.0, abs(d - ph * 0.5)) * (1.0 - ph);
  return q / max(d, 1e-3) * w;
}
fn terrainAlbedo(wp: vec3f, n: vec3f, m: vec4f, nOut: ptr<function, vec3f>, roughOut: ptr<function, f32>) -> vec3f {
  let xz = wp.xz;
  let large = fbm2(xz * 0.08, 4);
  let fine = vnoise(xz * 4.0);
  let px = length(fwidth(xz));
  let pores = textureSampleLevel(stoneTex,tileSmp,xz*1.25,log2(max(1.,px*80.)));
  let grit = clamp(.5 + (pores.a-.808)*1.8 + (pores.b-.95),0.,1.);
  let rock = mix(vec3f(0.07, 0.075, 0.08), vec3f(0.2, 0.2, 0.21), large) * (0.7 + 0.5 * fine);
  // 콘크리트 판: 4m 줄눈(어둡게 패임) + 금 + 기름·물 얼룩 + 거친 알갱이
  let g = abs(fract(xz / 4.0) - 0.5);
  let seam = smoothstep(0.478, 0.494, max(g.x, g.y));
  let cn = fbm2(xz * 0.45, 4);
  let crack = smoothstep(0.022, 0.0, abs(cn - 0.5)) * smoothstep(0.45, 0.65, fbm2(xz * 0.07 + 3.0, 2));
  let stain = smoothstep(0.45, 0.8, fbm2(xz * 0.21 + 11.0, 4));
  var conc = mix(vec3f(0.26, 0.26, 0.255), vec3f(0.36, 0.355, 0.34), fine) * (0.8 + 0.3 * large) * (0.85 + 0.25 * grit);
  conc = mix(conc, vec3f(0.12, 0.115, 0.11), stain * 0.6);
  conc = conc * (1.0 - 0.6 * seam) * (1.0 - 0.7 * crack);
  // 물웅덩이: 낮은 곳에 고임 → 어둡고 거울처럼 매끈 (나트륨등이 길게 비침)
  let pud = smoothstep(0.56, 0.62, fbm2(xz * 0.09 + 7.0, 4) + seam * 0.08);
  var c = mix(rock, conc, m.x);
  // 노란 페인트선(접근 금지선·농구장) — 낡아서 군데군데 벗겨짐
  let peel = smoothstep(0.35, 0.55, vnoise(xz * 2.5));
  c = mix(c, vec3f(0.62, 0.5, 0.12), m.y * peel);
  c = mix(c, vec3f(0.17, 0.17, 0.18), m.z);
  let wet = m.x * (0.55 + 0.45 * pud);
  c *= 1.0 - 0.35 * wet;
  // 거친 알갱이, 줄눈, 금의 높낮이. 고인 물은 평평하게 덮는다.
  let sharp = 1.0 - smoothstep(0.012, 0.05, px);
  let rise = 0.022 * fine + 0.0035 * grit * sharp - (0.014 * seam + 0.012 * crack) * sharp * m.x;
  var nn = bump(n, wp, rise * (1.0 - pud), 1.0 - smoothstep(0.08, 0.3, px));
  if (F.misc.z > 0.6) { let r = ripple(xz * 1.6) + ripple(xz * 1.6 + 17.3); nn += vec3f(r.x, 0.0, r.y) * 0.25 * pud; }
  let exposed = sharp*(1.-pud)*(1.-.7*m.z);
  *nOut = aggregateNormal(normalize(nn),pores.rg,exposed*.42);
  c *= mix(1.,pores.b,exposed*.66);
  *roughOut = mix(mix(.85,pores.a,exposed), mix(.32,.03,pud), wet);
  return c;
}
fn terrainEmit(wp: vec3f, n: vec3f, m: vec4f) -> vec3f { return vec3f(0.0); }
`;
