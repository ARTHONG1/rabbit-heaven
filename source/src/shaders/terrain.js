

// 지형: 정점 = pos3 nrm3 mask4(경로, 광장, 물가, 꽃밭)
export const TERRAIN = (COMMON, ALB = HEAVEN_ALB) => COMMON + /* wgsl */ `
struct VO {
  @builtin(position) pos: vec4f,
  @location(0) wp: vec3f,
  @location(1) n: vec3f,
  @location(2) m: vec4f,
};
@vertex fn vs(@location(0) p: vec3f, @location(1) n: vec3f, @location(2) m: vec4f) -> VO {
  var o: VO;
  o.pos = F.vp * vec4f(p, 1.0);
  o.wp = p; o.n = n; o.m = m;
  return o;
}
@vertex fn vsShadow(@location(0) p: vec3f) -> @builtin(position) vec4f {
  return F.lvp * vec4f(p, 1.0);
}

// 육각 타일: 반환 = (셀 중심 xy, 가장자리까지 거리, 셀 해시)
fn hexCell(p: vec2f) -> vec4f {
  let s = vec2f(1.0, 1.7320508);
  let h = s * 0.5;
  let a = (p - s * floor(p / s)) - h;
  let b = (p - h) - s * floor((p - h) / s) - h;
  var g: vec2f;
  if (dot(a, a) < dot(b, b)) { g = a; } else { g = b; }
  let id = p - g;
  let q = abs(g);
  let edge = 0.5 - max(dot(q, normalize(s)), q.x);
  return vec4f(id, edge, hash12(floor(id * 10.0 + 0.5)));
}

${ALB}
@fragment fn fs(i: VO) -> @location(0) vec4f {
  var n = normalize(i.n);
  var rough = 0.9;
  let alb = terrainAlbedo(i.wp, n, i.m, &n, &rough);
  // 풀이 자라는 곳은 조금 어둡게 (풀 그림자의 근사 AO)
  let grassy = (1.0 - i.m.x) * (1.0 - i.m.y) * (1.0 - i.m.z) * smoothstep(0.75, 0.9, n.y);
  let ao = 1.0 - 0.35 * grassy;
  // 토끼 발밑 둥근 그림자 (구운 그림자는 정적 물체만)
  let pd = length(i.wp.xz - F.player.xz);
  let blob = smoothstep(0.75, 0.1, pd) * smoothstep(3.0, 0.0, abs(i.wp.y - F.player.y));
  var c = shade(alb, n, i.wp, rough, ao, 0.0, false) * (1.0 - 0.55 * blob);
  c += terrainEmit(i.wp, normalize(i.n), i.m);
  c = applyFog(c, i.wp);
  return vec4f(c, 1.0);
}
`;

export const HEAVEN_ALB = /* wgsl */ `
fn terrainAlbedo(wp: vec3f, n: vec3f, m: vec4f, nOut: ptr<function, vec3f>, roughOut: ptr<function, f32>) -> vec3f {
  let xz = wp.xz;
  let large = fbm2(xz * 0.045, 4);
  let mid = fbm2(xz * 0.35, 3);
  let fine = vnoise(xz * 3.1);
  let slope = 1.0 - n.y;
  // 풀
  var grass = mix(vec3f(0.16, 0.32, 0.06), vec3f(0.36, 0.46, 0.10), large);
  grass = mix(grass, vec3f(0.50, 0.46, 0.16), smoothstep(0.55, 0.8, mid) * 0.45);
  grass *= 0.8 + 0.4 * fine;
  // 흙길: 바퀴 자국 같은 두 줄과 자갈
  let pebble = smoothstep(0.62, 0.72, vnoise(xz * 6.0));
  var dirt = mix(vec3f(0.62, 0.54, 0.44), vec3f(0.76, 0.68, 0.56), mid) * (0.88 + 0.24 * fine);
  dirt = mix(dirt, vec3f(0.86, 0.82, 0.76), pebble * 0.6);
  // 바위 (급경사)
  // 떠있는 섬의 절벽: 상아색 사암 + 라벤더 층리
  let strata = 0.5 + 0.5 * sin(wp.y * 2.3 + fbm2(xz * 0.3, 2) * 4.0);
  var rock = mix(vec3f(0.70, 0.62, 0.58), vec3f(0.86, 0.80, 0.72), strata);
  rock = mix(rock, vec3f(0.62, 0.58, 0.74), smoothstep(-4.0, -16.0, wp.y) * 0.6);
  rock *= 0.8 + 0.35 * vnoise(vec2f(xz.x + xz.y, wp.y) * 4.0);
  // 모래 / 젖은 물가
  let wet = smoothstep(0.9, -0.3, wp.y);
  var sand = mix(vec3f(0.80, 0.76, 0.66), vec3f(0.92, 0.88, 0.78), mid) * (0.9 + 0.2 * fine);
  sand = mix(sand, sand * 0.6, wet);
  // 육각 광장
  let hc = hexCell(xz / 1.15);
  // 흰 대리석: 얀은 회색 물결 무늬
  let tileTone = 0.92 + 0.08 * hc.w;
  let vein = smoothstep(0.03, 0.0, abs(fbm2(xz * 0.9 + hc.w * 9.0, 4) - 0.5));
  var stone = vec3f(0.93, 0.91, 0.88) * tileTone - vec3f(0.18, 0.17, 0.2) * vein;
  let grout = smoothstep(0.035, 0.07, hc.z);
  // 광장 중심의 동심원 무늬: 반지름이 피보나치 수
  let r = length(xz);
  var ring = 0.0;
  for (var i = 0; i < 5; i++) {
    let fib = array<f32, 5>(3.0, 5.0, 8.0, 13.0, 21.0);
    ring = max(ring, smoothstep(0.18, 0.06, abs(r - fib[i] + 0.4)));
  }
  stone = mix(stone, vec3f(1.0, 0.78, 0.36), ring * 0.85);
  let groutCol = vec3f(1.0, 0.74, 0.30);
  let plazaCol = mix(groutCol, stone, grout);

  var c = grass;
  var rough = 0.9;
  c = mix(c, sand, m.z);
  c = mix(c, dirt, m.x);
  c = mix(c, rock, smoothstep(0.28, 0.45, slope + 0.1 * mid) * (1.0 - m.y));
  c = mix(c, plazaCol, m.y);
  rough = mix(rough, 0.25, m.y);
  rough = mix(rough, 0.35, m.z * wet);
  // 육각 타일 경사(살짝 볼록)로 법선 교란
  var nn = n;
  let bump = vec2f(vnoise(xz * 5.0) - 0.5, vnoise(xz * 5.0 + 17.0) - 0.5) * 0.35 * (1.0 - m.y);
  let tileTilt = (vec2f(hash12(hc.xy + 3.0), hash12(hc.xy + 7.0)) - 0.5) * 0.08 * m.y;
  nn = normalize(nn + vec3f(bump.x + tileTilt.x, 0.0, bump.y + tileTilt.y) - vec3f(0.0, 0.0, 0.0));
  // 줄눈 홈
  nn = normalize(mix(nn, n, grout));
  *nOut = nn;
  *roughOut = rough;
  return c;
}

fn terrainEmit(wp: vec3f, n: vec3f, m: vec4f) -> vec3f { return vec3f(0.0); }
`;
