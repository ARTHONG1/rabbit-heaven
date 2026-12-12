// 유배지 WGSL: 흐린 밤하늘, 먹구름, 차가운 달, 검은 바다, 차가운 안개, 나트륨등 같은 주황 조명
export const PRISON = /* wgsl */ `
const REALM = 2.0;
const SUNC = vec3f(0.55, 0.62, 0.8);
const SEA_C = vec3f(0.03, 0.05, 0.07);
const CLOUD_Y = -14.0;
const MOON_DIR = vec3f(0.35, 0.42, -0.84);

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
  var c = mix(vec3f(0.13, 0.15, 0.19), vec3f(0.015, 0.02, 0.035), pow(h, 0.45));
  let md = dot(d, normalize(MOON_DIR));
  c = mix(c, vec3f(1.5, 1.55, 1.7), smoothstep(0.9993, 0.9995, md));
  c += vec3f(0.35, 0.4, 0.5) * 0.18 * pow(max(md, 0.0), 40.0);
  if (d.y > 0.0) {
    let uv = d.xz / (d.y + 0.15) * 0.8 + vec2f(F.cam.w * 0.01, F.cam.w * 0.004);
    let n = fbm2(uv * 1.3, 4);
    let cl = smoothstep(0.35, 0.72, n) * smoothstep(0.0, 0.2, d.y);
    let lit = 0.05 + 0.25 * pow(max(md, 0.0), 6.0);
    c = mix(c, vec3f(0.07, 0.08, 0.1) + vec3f(0.5, 0.55, 0.65) * lit, cl * 0.85);
  }
  c += vec3f(0.9, 0.92, 0.8) * searchBeam(d);
  return c;
}
// 검은 바다: 잔물결 + 달빛 반사 띠
fn seaAt(p: vec2f, d: vec3f) -> vec3f {
  let t = F.cam.w;
  let w = fbm2(p * 0.12 + vec2f(t * 0.05, t * 0.03), 4);
  let glint = pow(max(dot(reflect(d, normalize(vec3f(w - 0.5, 3.0, fbm2(p * 0.2 - t * 0.04, 3) - 0.5))), normalize(MOON_DIR)), 0.0), 40.0);
  return SEA_C * (0.7 + 0.6 * w) + vec3f(0.6, 0.65, 0.75) * glint * 0.6;
}
fn cloudSea(d: vec3f) -> vec3f {
  let t = (CLOUD_Y - F.cam.y) / min(d.y, -1e-4);
  let p = F.cam.xz + d.xz * t;
  let far = 1.0 - exp(-t * 0.006);
  return mix(seaAt(p, d), vec3f(0.08, 0.1, 0.13), far);
}
fn skyColor(d: vec3f) -> vec3f {
  if (d.y < -0.002 && F.cam.y > CLOUD_Y) { return cloudSea(d); }
  return skyAbove(d);
}
fn applyFog(col: vec3f, wp: vec3f) -> vec3f {
  let v = wp - F.cam.xyz;
  let dist = length(v);
  let t = 1.0 - exp(-dist * 0.012);
  let fc = vec3f(0.035, 0.045, 0.07);
  return mix(col, fc, t * 0.75);
}
fn shade(albedo: vec3f, n: vec3f, wp: vec3f, rough: f32, ao: f32, sss: f32) -> vec3f {
  let sd = normalize(F.sun.xyz);
  let v = normalize(F.cam.xyz - wp);
  let ndl = dot(n, sd);
  let sh = shadowAt(wp, n);
  let diff = max(ndl, 0.0);
  let h = normalize(sd + v);
  let spPow = mix(160.0, 6.0, rough);
  let fres = 0.04 + 0.96 * pow(1.0 - max(dot(h, v), 0.0), 5.0);
  let spec = fres * pow(max(dot(n, h), 0.0), spPow) * (spPow + 8.0) / 25.0 * (1.0 - rough * 0.85);
  let sunL = SUNC * F.sun.w * 0.3;
  var c = albedo * sunL * (diff + max((ndl + 0.45) / 1.45, 0.0) * sss * 0.35) * sh + sunL * spec * sh * diff;
  c += albedo * mix(vec3f(0.035, 0.04, 0.05), vec3f(0.07, 0.09, 0.14), n.y * 0.5 + 0.5) * ao;
  // 투광등 5개가 만드는 나트륨등 웅덩이 (밝은 곳과 어두운 곳의 대비)
  var pool = 0.0;
  pool += 1.0 / (1.0 + dot(wp.xz - vec2f(-24.0, -20.0), wp.xz - vec2f(-24.0, -20.0)) * 0.006);
  pool += 1.0 / (1.0 + dot(wp.xz - vec2f(24.0, -20.0), wp.xz - vec2f(24.0, -20.0)) * 0.006);
  pool += 1.0 / (1.0 + dot(wp.xz - vec2f(-24.0, 34.0), wp.xz - vec2f(-24.0, 34.0)) * 0.006);
  pool += 1.0 / (1.0 + dot(wp.xz - vec2f(24.0, 34.0), wp.xz - vec2f(24.0, 34.0)) * 0.006);
  pool += 1.0 / (1.0 + dot(wp.xz - vec2f(0.0, -22.0), wp.xz - vec2f(0.0, -22.0)) * 0.006);
  let inside = smoothstep(50.0, 44.0, max(abs(wp.x), abs(wp.z)));
  c += albedo * vec3f(1.0, 0.55, 0.2) * (0.05 + 0.55 * min(pool, 1.4)) * inside * (0.35 + 0.65 * max(n.y, 0.0)) * ao;
  // 탐조등 원이 운동장을 훑고 지나감
  let t = F.cam.w * 0.3;
  let spot = vec2f(sin(t) * 26.0, cos(t * 0.8) * 22.0);
  c += albedo * vec3f(1.6, 1.6, 1.4) * smoothstep(6.0, 3.5, length(wp.xz - spot)) * max(n.y, 0.0) * 0.9;
  let rim = pow(1.0 - max(dot(n, v), 0.0), 4.0);
  c += vec3f(0.25, 0.3, 0.42) * rim * 0.2 * ao;
  return c;
}
`;

// 유배지 지형: 갈라진 콘크리트 운동장 + 농구장 흰 선 + 젖은 얼룩, 바깥은 검은 바위
export const PRISON_ALB = /* wgsl */ `
fn terrainAlbedo(wp: vec3f, n: vec3f, m: vec4f, nOut: ptr<function, vec3f>, roughOut: ptr<function, f32>) -> vec3f {
  let xz = wp.xz;
  let large = fbm2(xz * 0.08, 4);
  let fine = vnoise(xz * 4.0);
  let rock = mix(vec3f(0.12, 0.12, 0.13), vec3f(0.24, 0.24, 0.25), large) * (0.8 + 0.4 * fine);
  // 콘크리트 판: 3m 줄눈 + 금 + 물웅덩이 얼룩
  let g = abs(fract(xz / 3.0) - 0.5);
  let seam = smoothstep(0.485, 0.495, max(g.x, g.y));
  let crack = smoothstep(0.03, 0.0, abs(fbm2(xz * 0.5, 3) - 0.5)) * 0.6;
  let wet = smoothstep(0.55, 0.7, fbm2(xz * 0.12 + 7.0, 3));
  var conc = mix(vec3f(0.36, 0.36, 0.35), vec3f(0.44, 0.43, 0.41), fine) * (0.85 + 0.25 * large);
  conc = conc * (1.0 - 0.45 * seam) * (1.0 - 0.5 * crack) * (1.0 - 0.35 * wet);
  var c = mix(rock, conc, m.x);
  c = mix(c, vec3f(0.85, 0.85, 0.82), m.y);                 // 농구장 선
  c = mix(c, vec3f(0.26, 0.27, 0.28), m.z);                  // 건물 바닥
  *nOut = normalize(n + vec3f(vnoise(xz * 6.0) - 0.5, 0.0, vnoise(xz * 6.0 + 9.0) - 0.5) * 0.15);
  *roughOut = mix(0.9, 0.25, wet * m.x);
  return c;
}
fn terrainEmit(wp: vec3f, n: vec3f, m: vec4f) -> vec3f { return vec3f(0.0); }
`;
