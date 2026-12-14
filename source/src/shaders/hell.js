// 지옥도 WGSL: 핏빛 하늘, 재 구름, 핏빛 달, 먼 번개, 용암 바다, 붉은 안개, 아래에서 올라오는 용암빛
export const HELL = /* wgsl */ `
const REALM = 1.0;
const SUNC = vec3f(1.0, 0.42, 0.22);
const LAVA_C = vec3f(2.6, 0.75, 0.16);
const CLOUD_Y = -14.0;
const MOON_DIR = vec3f(-0.30, 0.30, -0.90);

// 보로노이: x = 가장 가까운 점까지, y = 두 번째와의 차 (갈라진 틈)
fn voronoi(p: vec2f) -> vec2f {
  let i = floor(p); let f = fract(p);
  var d1 = 9.0; var d2 = 9.0;
  for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) {
    let g = vec2f(f32(x), f32(y));
    let o = vec2f(hash12(i + g), hash12(i + g + 17.3));
    let d = length(g + o - f);
    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; }
  } }
  return vec2f(d1, d2 - d1);
}
fn lightning() -> f32 {
  let t = F.cam.w * 0.5;
  let k = floor(t); let f = fract(t);
  return step(0.86, hash12(vec2f(k, 3.1))) * exp(-f * 30.0) * (0.6 + 0.4 * sin(f * 90.0)) * step(0.9, F.misc.z);
}
fn skyAbove(d: vec3f) -> vec3f {
  let h = max(d.y, 0.0);
  var c = mix(vec3f(0.70, 0.20, 0.10), vec3f(0.07, 0.02, 0.06), pow(h, 0.4));
  c = mix(c, vec3f(1.2, 0.40, 0.12), exp(-h * 22.0) * 0.5); // 지평선의 용암 반사
  let md = dot(d, normalize(MOON_DIR));
  c = mix(c, vec3f(2.2, 0.35, 0.18), smoothstep(0.9990, 0.9993, md));
  c += vec3f(0.9, 0.12, 0.06) * 0.25 * pow(max(md, 0.0), 60.0);
  // 재 구름: 어두운 띠, 아랫면이 용암빛으로 물듦
  if (d.y > 0.0) {
    let uv = d.xz / (d.y + 0.12) * 0.7 + vec2f(F.cam.w * 0.006, F.cam.w * 0.002);
    let n = fbm2(uv * 1.4, 4);
    let cl = smoothstep(0.38, 0.75, n) * smoothstep(0.0, 0.25, d.y);
    let cc = mix(vec3f(0.95, 0.32, 0.12), vec3f(0.12, 0.06, 0.07), smoothstep(0.0, 0.5, d.y));
    let fl = lightning() * smoothstep(0.55, 0.8, vnoise(uv * 0.6 + floor(F.cam.w * 0.5)));
    c = mix(c, cc + vec3f(1.6, 1.3, 1.8) * fl, cl * 0.8);
  }
  // 먼 화산 실루엣
  let az = atan2(d.z, d.x);
  let top = 0.02 + 0.05 * pow(vnoise(vec2f(az * 5.0, 7.0)), 2.0) + 0.01 * vnoise(vec2f(az * 50.0, 2.0));
  let band = smoothstep(top, top - 0.004, d.y) * smoothstep(-0.03, -0.005, d.y);
  c = mix(c, vec3f(0.12, 0.05, 0.05), band * 0.85);
  // 화산 분화구 빛: 실루엣 위로 솟는 붉은 기둥
  let vol = pow(max(vnoise(vec2f(az * 2.0, 1.0)) - 0.55, 0.0) * 2.2, 2.0);
  c += vec3f(1.4, 0.35, 0.08) * vol * exp(-max(d.y - top, 0.0) * 9.0) * smoothstep(-0.01, 0.01, d.y) * 0.9;
  // 공중의 재 불씨(정적 별처럼 깜박임)
  if (d.y > 0.02 && F.misc.z > 0.7) {
    let q = d.xz / (d.y + 0.3) * 60.0 + vec2f(0.0, F.cam.w * 2.0);
    let e = step(0.993, hash12(floor(q))) * smoothstep(0.35, 0.0, length(fract(q) - 0.5));
    c += vec3f(2.0, 0.7, 0.15) * e * (0.5 + 0.5 * sin(F.cam.w * 6.0 + hash12(floor(q)) * 40.0));
  }
  return c;
}
// 용암 바다: 식은 껍질(검붉음) 사이로 갈라진 틈이 빛남
fn lavaAt(p: vec2f) -> vec3f {
  let t = F.cam.w;
  let w = p * 0.07 + vec2f(fbm2(p * 0.02 + t * 0.01, 3), fbm2(p * 0.02 - t * 0.012 + 4.0, 3)) * 2.0;
  let v = voronoi(w);
  let crack = smoothstep(0.16, 0.0, v.y);
  let core = smoothstep(0.05, 0.0, v.y);
  let pulse = 0.7 + 0.3 * sin(t * 1.3 + fbm2(p * 0.05, 2) * 9.0);
  let crust = vec3f(0.10, 0.03, 0.025) * (0.6 + 0.8 * fbm2(p * 0.3, 3));
  // 온도 그라데이션: 가장자리 검붉음 -> 주황 -> 중심 노랑-흰빛
  var hot = mix(LAVA_C * pulse, vec3f(3.6, 2.2, 0.8) * pulse, core);
  // 식은 껍질 안쪽 은은한 열기 (셀 중심일수록 어두움)
  let warm = LAVA_C * 0.18 * smoothstep(0.5, 0.0, v.x) * (0.5 + 0.5 * sin(t * 0.7 + v.x * 12.0));
  return mix(crust + warm, hot, crack) + LAVA_C * 0.08;
}
fn cloudSea(d: vec3f) -> vec3f {
  let t = (CLOUD_Y - F.cam.y) / min(d.y, -1e-4);
  let p = F.cam.xz + d.xz * t;
  let c = lavaAt(p);
  let far = 1.0 - exp(-t * 0.004);
  return mix(c, vec3f(0.6, 0.17, 0.08), far);
}
fn skyColor(d: vec3f) -> vec3f {
  if (d.y < -0.002 && F.cam.y > CLOUD_Y) { return cloudSea(d); }
  return skyAbove(d);
}
fn applyFog(col: vec3f, wp: vec3f) -> vec3f {
  let v = wp - F.cam.xyz;
  let dist = length(v);
  let d = v / max(dist, 1e-3);
  let k = 0.0022; let hf = 0.03; let y0 = F.cam.y;
  var fogAmt: f32;
  if (abs(d.y) > 1e-4) { fogAmt = k * exp(-hf * y0) * (1.0 - exp(-hf * d.y * dist)) / (hf * d.y); } else { fogAmt = k * exp(-hf * y0) * dist; }
  let t = 1.0 - exp(-max(fogAmt, 0.0));
  let fc = mix(vec3f(0.55, 0.16, 0.08), vec3f(0.20, 0.07, 0.09), smoothstep(-0.05, 0.3, d.y));
  var o = mix(col, fc, t);
  // 용암에 가까운 아랫동은 달아오름
  o = mix(o, LAVA_C * 0.7, smoothstep(CLOUD_Y + 5.0, CLOUD_Y - 1.0, wp.y));
  // 아지랑이 층: 용암 바다 위 낮은 붉은 열기 (먼 곳일수록)
  let haze = (1.0 - exp(-dist * 0.006)) * exp(-max(wp.y - CLOUD_Y, 0.0) * 0.05);
  o += vec3f(0.55, 0.12, 0.03) * haze * 0.6;
  if (F.misc.z > 0.7) {
    // 재 구름 사이로 떨어지는 붉은 빛줄기 (각도 기반 근사)
    let az = atan2(d.z, d.x);
    let shaft = pow(max(sin(az * 7.0 + F.cam.w * 0.03) * sin(az * 3.0 - 1.3), 0.0), 3.0);
    o += vec3f(0.5, 0.12, 0.04) * shaft * t * 0.5 * smoothstep(-0.2, 0.3, d.y);
  }
  return o;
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
  let sunL = vec3f(0.85, 0.55, 0.55) * F.sun.w * 0.42;
  var c = albedo * sunL * (diff + max((ndl + 0.45) / 1.45, 0.0) * sss * 0.35) * sh + sunL * select(spec, 0.0, matte) * sh * diff;
  c += albedo * mix(vec3f(0.30, 0.18, 0.20), vec3f(0.30, 0.26, 0.36), n.y * 0.5 + 0.5) * ao;
  // 용암 바다에서 올라오는 빛: 아래를 향한 면 + 낮은 곳일수록 강함
  let low = exp(-max(wp.y - CLOUD_Y, 0.0) * 0.07);
  c += albedo * LAVA_C * (max(-n.y, 0.0) * 0.45 + 0.03) * (0.2 + 0.8 * low) * ao;
  c += albedo * vec3f(1.6, 1.4, 1.9) * lightning() * 0.5 * max(n.y, 0.0);
  let rim = select(pow(1.0 - max(dot(n, v), 0.0), 4.0), 0.0, matte);
  c += vec3f(0.35, 0.30, 0.55) * rim * 0.25 * ao;
  // 흑요석 반사: 매끈한 면은 아래 용암/위 하늘을 비춤
  let r = reflect(-v, n);
  let gloss = (1.0 - rough) * (1.0 - rough);
  let env = mix(LAVA_C * 0.35, vec3f(0.35, 0.10, 0.08), smoothstep(-0.3, 0.3, r.y));
  c += env * (0.04 + 0.5 * pow(1.0 - max(dot(n, v), 0.0), 5.0)) * gloss * ao;
  // 아래 용암빛 테두리 (실루엣이 달아오름)
  c += LAVA_C * rim * 0.22 * (0.3 + 0.7 * low) * ao; // 차가운 달빛 테두리 (실루엣 분리)
  return c;
}
`;

// 지옥 지형: 현무암 + 보로노이 용암 틈(발광), 주상절리 광장, 원뿔 계단 단 모서리
export const HELL_ALB = /* wgsl */ `
fn terrainAlbedo(wp: vec3f, n: vec3f, m: vec4f, nOut: ptr<function, vec3f>, roughOut: ptr<function, f32>) -> vec3f {
  let xz = wp.xz;
  let large = fbm2(xz * 0.05, 4);
  let fine = vnoise(xz * 3.3);
  let slope = 1.0 - n.y;
  var basalt = mix(vec3f(0.17, 0.14, 0.14), vec3f(0.30, 0.25, 0.23), large) * (0.8 + 0.4 * fine);
  basalt = mix(basalt, vec3f(0.45, 0.30, 0.22), smoothstep(0.6, 0.85, fbm2(xz * 0.4, 3)) * 0.4); // 녹슨 재
  let strata = 0.5 + 0.5 * sin(wp.y * 2.8 + fbm2(xz * 0.3, 2) * 4.0);
  let cliff = mix(vec3f(0.12, 0.09, 0.09), vec3f(0.26, 0.18, 0.16), strata);
  let ash = mix(vec3f(0.36, 0.32, 0.30), vec3f(0.46, 0.42, 0.38), fine);
  let hc = hexCell(xz / 1.9);
  let plaza = vec3f(0.24, 0.22, 0.23) * (0.85 + 0.3 * hc.w);
  var c = basalt;
  c = mix(c, ash, m.x * 0.85);
  c = mix(c, cliff, smoothstep(0.3, 0.5, slope) * (1.0 - m.y));
  c = mix(c, plaza, m.y);
  *nOut = normalize(n + vec3f(vnoise(xz * 5.0) - 0.5, 0.0, vnoise(xz * 5.0 + 9.0) - 0.5) * 0.3);
  let vc = voronoi(xz * 0.22 + fbm2(xz * 0.05, 2) * 1.5);
  let edge = smoothstep(0.25, 0.08, vc.y) * (1.0 - m.x) * (1.0 - m.y);
  c = mix(c, vec3f(0.05, 0.03, 0.03), edge * 0.7); // 틈 주변 그을림
  let obs = smoothstep(0.62, 0.75, fbm2(xz * 0.12 + 7.0, 3)) * (1.0 - m.x) * (1.0 - m.y);
  c = mix(c, vec3f(0.04, 0.035, 0.05), obs * 0.8); // 흑요석 웅덩이
  *roughOut = mix(mix(0.85, 0.5, m.y), 0.12, obs);
  return c;
}
// 용암 틈 발광 (길·광장 바깥, 원뿔 계단의 단 모서리, 업경대 못)
fn terrainEmit(wp: vec3f, n: vec3f, m: vec4f) -> vec3f {
  let v = voronoi(wp.xz * 0.22 + fbm2(wp.xz * 0.05, 2) * 1.5);
  var e = smoothstep(0.08, 0.0, v.y) * (1.0 - m.x) * (1.0 - m.y) * smoothstep(0.55, 0.8, fbm2(wp.xz * 0.03 + 3.0, 3));
  e += m.z * (0.7 + 0.3 * sin(F.cam.w * 1.5 + wp.x)) * 1.3;
  e += m.w * smoothstep(0.75, 0.95, 1.0 - n.y) * 0.6; // 계단 단의 경사면이 붉게
  let flow = 0.7 + 0.3 * sin(F.cam.w * 2.0 + v.x * 9.0 - dot(wp.xz, vec2f(0.15, 0.1)));
  let coreE = smoothstep(0.03, 0.0, v.y) * (1.0 - m.x) * (1.0 - m.y);
  return LAVA_C * e * flow + vec3f(3.0, 1.9, 0.6) * coreE * e * flow * 0.8;
}
`;
