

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

// 토끼 귀와 앞발의 회전. 위치·법선·그림자에 같은 변환 사용.
fn joint(q: vec3f, seed: f32) -> vec3f {
  if (seed > -1024.0) { return q; }
  let a = (fract(-seed) - 0.5) * 8.0;
  return vec3f(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a),q.z);
}
fn place(p: vec3f, pr: vec4f, ss: vec4f) -> vec3f {
  let c = cos(pr.w); let s = sin(pr.w);
  let q = joint(p * ss.xyz, ss.w);
  return vec3f(q.x * c + q.z * s, q.y, -q.x * s + q.z * c) + pr.xyz;
}
fn placeN(n: vec3f, pr: vec4f, ss: vec4f) -> vec3f {
  let c = cos(pr.w); let s = sin(pr.w);
  let q = joint(n / ss.xyz, ss.w);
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
  o.wp = wp; o.n = placeN(n, pr, ss); o.c = c; o.mat = mat; o.lp = p; o.seed = select(ss.w, floor(-ss.w)-1024.0, ss.w <= -1024.0);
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
      if (REALM > 1.5) { // 유배지 콘크리트: 거푸집 줄, 볼트 구멍, 빗물 자국, 밑동 때, 관공서 투톤 페인트
        let wy = i.wp.y;
        let u = i.wp.x + i.wp.z;
        let board = smoothstep(0.03, 0.0, abs(fract(wy / 1.2) - 0.5) - 0.47);
        let tie = smoothstep(0.05, 0.03, length(vec2f(fract(u / 1.2) - 0.5, fract(wy / 1.2 + 0.5) - 0.5)));
        let streak = smoothstep(0.4, 0.8, vnoise(vec2f(u * 3.0, wy * 0.15 + i.seed * 5.0))) * (1.0 - abs(n.y));
        let grime = smoothstep(1.6, 0.0, wy - 2.0);
        var base = vec3f(0.44, 0.43, 0.41) * (0.85 + 0.3 * st);
        let paint = step(wy, 3.2) * step(0.5, 1.0 - abs(n.y));
        base = mix(base, vec3f(0.22, 0.29, 0.25) * (0.9 + 0.2 * st), paint * smoothstep(0.3, 0.5, vnoise(vec2f(u, wy) * 4.0) + 0.3));
        base = mix(base, vec3f(0.62, 0.55, 0.2), smoothstep(0.06, 0.0, abs(wy - 3.25)) * (1.0 - abs(n.y)));
        alb = i.c / 0.45 * base * (1.0 - 0.35 * board - 0.6 * tie) * (1.0 - 0.45 * streak) * (1.0 - 0.4 * grime);
        rough = 0.9 - 0.4 * grime;
      }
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
      if (REALM > 1.5) { // 유배지: 칠이 벗겨진 쇠 — 녹이 아래·이음새부터 번짐
        let rn = fbm2(vec2f(i.wp.x + i.wp.z, i.wp.y) * 2.3 + i.seed * 3.0, 4);
        let rust = smoothstep(0.55, 0.75, rn + smoothstep(3.0, 0.0, i.wp.y - 2.0) * 0.2);
        alb = mix(alb, vec3f(0.3, 0.14, 0.07) * (0.7 + 0.6 * vnoise(i.wp.xz * 20.0 + i.wp.y * 9.0)), rust);
        rough = mix(0.45, 0.95, rust);
      }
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
      if (REALM > 1.5) { // 감시탑 유리: 안쪽 형광등이 비침 + 칸막이
        let pane = step(0.06, abs(fract((i.wp.x - i.wp.z) * 0.6) - 0.5));
        emit = vec3f(0.55, 0.75, 0.7) * 0.35 * pane * (0.8 + 0.2 * vnoise(i.wp.xz * 0.7 + i.wp.y));
      }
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
    case 13u: { // 철망: 마름모 격자만 남기고 구멍은 버림
      let u = vec2f(i.wp.x + i.wp.z, i.wp.y) * 6.0;
      let d = abs(fract(vec2f(u.x + u.y, u.x - u.y) * 0.5) - 0.5);
      if (min(d.x, d.y) > 0.09) { discard; }
      rough = 0.4;
    }
    default: { alb *= tint; }
  }
  var c = shade(alb, n, i.wp, rough, ao, sss);
  if (i.mat == 7u || i.mat == 11u) {
    // 금속 반사: 하늘 반사
    let v = normalize(i.wp - F.cam.xyz);
    let r = reflect(v, n);
    c = c * select(0.5, 0.85, REALM > 1.5) + alb * skyColor(r) * select(0.6, 0.25, REALM > 1.5);
  }
  c += emit;
  c = applyFog(c, i.wp);
  return vec4f(c, 1.0);
}
`;
