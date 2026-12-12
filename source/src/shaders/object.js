

// 인스턴스 메시. 재질: 0 무광, 1 나무, 2 돌, 3 잎, 4 기와, 5 발광, 6 털, 7 황동, 8 꽃잎, 9 나무껍질
export const OBJECT = (COMMON) => COMMON + /* wgsl */ `
struct VO {
  @builtin(position) pos: vec4f,
  @location(0) wp: vec3f,
  @location(1) n: vec3f,
  @location(2) c: vec3f,
  @location(3) @interpolate(flat) mat: u32,
  @location(4) lp: vec3f,
  @location(5) seed: f32,
};

fn place(p: vec3f, pr: vec4f, ss: vec4f) -> vec3f {
  let c = cos(pr.w); let s = sin(pr.w);
  let q = p * ss.xyz;
  return vec3f(q.x * c + q.z * s, q.y, -q.x * s + q.z * c) + pr.xyz;
}
fn placeN(n: vec3f, pr: vec4f, ss: vec4f) -> vec3f {
  let c = cos(pr.w); let s = sin(pr.w);
  let q = n / ss.xyz;
  return normalize(vec3f(q.x * c + q.z * s, q.y, -q.x * s + q.z * c));
}
fn wind(wp: vec3f, h: f32, amt: f32) -> vec3f {
  let t = F.cam.w;
  let g = sin(t * 0.9 + wp.x * 0.07 + wp.z * 0.05) * 0.6 + sin(t * 2.3 + wp.x * 0.3) * 0.25;
  return vec3f(g, 0.0, g * 0.6) * amt * h * h;
}

@vertex fn vs(@location(0) p: vec3f, @location(1) n: vec3f, @location(2) c: vec3f, @location(3) m: f32,
              @location(4) pr: vec4f, @location(5) ss: vec4f) -> VO {
  var o: VO;
  var wp = place(p, pr, ss);
  let mat = u32(m + 0.5);
  if (mat == 3u || mat == 8u) { wp += wind(wp, max(p.y, 0.0) / 6.0, select(0.5, 0.25, mat == 8u) * ss.y); }
  o.pos = F.vp * vec4f(wp, 1.0);
  o.wp = wp; o.n = placeN(n, pr, ss); o.c = c; o.mat = mat; o.lp = p; o.seed = ss.w;
  return o;
}
@vertex fn vsShadow(@location(0) p: vec3f, @location(3) m: f32, @location(4) pr: vec4f, @location(5) ss: vec4f) -> @builtin(position) vec4f {
  var wp = place(p, pr, ss);
  let mat = u32(m + 0.5);
  if (mat == 3u || mat == 8u) { wp += wind(wp, max(p.y, 0.0) / 6.0, 0.5 * ss.y); }
  return F.lvp * vec4f(wp, 1.0);
}

fn furCol(look: u32) -> vec3f {
  var pal = array<vec3f, 8>(vec3f(1.0), vec3f(1.12, 1.12, 1.15), vec3f(0.62, 0.62, 0.66), vec3f(0.78, 0.55, 0.38),
    vec3f(0.30, 0.27, 0.27), vec3f(1.12, 0.92, 0.55), vec3f(1.12, 0.86, 0.92), vec3f(0.85, 0.80, 1.05));
  return pal[look & 7u];
}
@fragment fn fs(i: VO, @builtin(front_facing) ff: bool) -> @location(0) vec4f {
  var n = normalize(i.n);
  if (!ff) { n = -n; }
  var alb = i.c;
  var rough = 0.85;
  var sss = 0.0;
  var emit = vec3f(0.0);
  var ao = 1.0;
  let lp = i.lp;
  let tint = 0.88 + 0.24 * fract(i.seed * 7.31);
  switch (i.mat) {
    case 1u: { // 나무: 결
      let g = sin(lp.y * 3.0 + vnoise(lp.xz * 6.0 + lp.y) * 6.0) * 0.5 + 0.5;
      alb *= (0.75 + 0.35 * g) * tint; rough = 0.7;
    }
    case 2u: { // 돌: 얼룩, 이끼
      let st = fbm2(lp.xz * 3.0 + lp.y * 2.3 + i.seed * 9.0, 4);
      alb *= (0.85 + 0.25 * st) * tint;
      let moss = smoothstep(0.5, 0.9, n.y + 0.4 * fbm2(i.wp.xz * 1.7, 3));
      alb = mix(alb, vec3f(0.98, 0.86, 0.62), moss * 0.25); // 금빛 먼지
      rough = 0.45;
    }
    case 3u: { // 잎
      alb *= tint * (0.75 + 0.5 * vnoise(i.wp.xz * 2.0 + i.wp.y));
      sss = 1.0; rough = 0.6;
      ao = 0.55 + 0.45 * clamp(lp.y / 6.0, 0.0, 1.0);
    }
    case 4u: { // 기와: 골
      let rib = 0.75 + 0.25 * abs(sin(atan2(lp.z, lp.x) * 40.0));
      alb *= rib * tint; rough = 0.45;
    }
    case 5u: { // 등불
      emit = i.c * 8.0 * (0.9 + 0.1 * sin(F.cam.w * 2.0 + i.seed * 6.0)); alb = i.c * 0.2;
    }
    case 6u: { // 털: 미세 결 + 가장자리 산란
      let v = normalize(F.cam.xyz - i.wp);
      let rim = pow(1.0 - max(dot(n, v), 0.0), 2.5);
      alb *= (0.92 + 0.12 * vnoise(lp.xy * 60.0)) * furCol(u32(i.seed));
      sss = 0.6; rough = 0.95;
      emit = vec3f(1.0, 0.8, 0.65) * rim * 0.25 * F.sun.w;
    }
    case 7u: { // 황동
      rough = 0.28;
      alb *= 0.85 + 0.2 * fbm2(lp.xz * 4.0 + lp.y, 3);
    }
    case 8u: { // 꽃잎
      sss = 1.0; rough = 0.5; alb *= tint;
    }
    case 9u: { // 나무껍질
      let bark = vnoise(vec2f(atan2(lp.z, lp.x) * 6.0, lp.y * 1.2));
      alb *= (0.6 + 0.5 * bark) * tint; rough = 0.9;
    }
    case 10u: { // 목도리: 접속자마다 다른 색
      let h = f32((u32(i.seed) >> 3u) & 7u) / 8.0 + 0.02;
      alb = clamp(abs(fract(h + vec3f(0.0, 0.667, 0.333)) * 6.0 - 3.0) - 1.0, vec3f(0.0), vec3f(1.0)) * 0.75 + 0.08;
      rough = 0.8; sss = 0.3;
    }
    case 11u: { // 흑요석: 매끈한 검은 유리
      rough = 0.12; alb *= tint;
    }
    case 12u: { // 포털: 다른 세계로 이어진 소용돌이 터널 (가까이 가면 더 강해짐)
      let q = lp.xy - vec2f(0.0, 3.2);
      let r = length(q) / 2.75;
      let t = F.cam.w;
      let near = smoothstep(14.0, 3.0, distance(F.player.xyz, i.wp));
      // 터널 깊이: 1/r 로 안쪽이 끝없이 빨려 들어가는 느낌
      let depth = 0.35 / max(r, 0.04) - t * (1.2 + near * 1.5);
      let a = atan2(q.y, q.x) + t * 0.8 - r * 5.0;
      let sw = fbm2(vec2f(a * 1.6, depth * 0.9), 4);
      let rings = 0.5 + 0.5 * sin(depth * 6.2832);
      var lo = vec3f(0.35, 0.6, 1.4); var hi = vec3f(1.9, 1.5, 0.95); // 천국 쪽 (지옥에서 봄)
      if (REALM < 0.5) { lo = vec3f(0.5, 0.05, 0.03); hi = vec3f(3.2, 1.0, 0.25); } // 지옥 쪽
      var other = mix(lo, hi, sw) * (0.55 + 0.45 * rings);
      // 별빛/불씨 반짝임, 가장자리 에너지 띠, 중심 빛
      let sp = vnoise(vec2f(a * 9.0, depth * 7.0));
      other += hi * smoothstep(0.82, 0.95, sp) * 1.5;
      let rim = smoothstep(0.78, 1.0, r) * (0.8 + 0.4 * sin(a * 6.0 - t * 4.0));
      emit = other * (0.55 + 0.7 * smoothstep(0.6, 0.0, r)) * (0.55 + 0.45 * sw) * (1.0 + near * 0.8)
           + hi * rim * (1.2 + near * 1.6);
      alb = vec3f(0.0); rough = 1.0;
    }
    default: { alb *= tint; }
  }
  var c = shade(alb, n, i.wp, rough, ao, sss);
  if (i.mat == 7u || i.mat == 11u) {
    // 금속 반사: 하늘 반사
    let v = normalize(i.wp - F.cam.xyz);
    let r = reflect(v, n);
    c = c * 0.5 + alb * skyColor(r) * 0.6;
  }
  c += emit;
  c = applyFog(c, i.wp);
  return vec4f(c, 1.0);
}
`;
