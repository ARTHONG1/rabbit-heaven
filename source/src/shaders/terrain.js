

// 지형: 정점 = pos3 nrm3 mask4(경로, 광장, 물가, 천국 접촉 음영/다른 세계 꽃밭)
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
  var ao = 1.0 - 0.35 * grassy;
  if (REALM == 0.0) { ao *= 1.0 - 0.32 * i.m.w * (1.0 - i.m.y); }
  // 토끼가 하늘빛을 가리는 만큼의 부드러운 음영. 햇빛 그림자는 가까운 그림자 지도가 맡는다.
  let pd = length(i.wp.xz - F.player.xz);
  let blob = smoothstep(0.75, 0.1, pd) * smoothstep(3.0, 0.0, abs(i.wp.y - F.player.y));
  let soft = F.near.w > .5;
  ao *= 1.0 - select(0.0, 0.6, soft) * blob;
  var c = shade(alb, n, i.wp, rough, ao, 0.0, false) * (1.0 - select(0.55, 0.12, soft) * blob);
  c += terrainEmit(i.wp, normalize(i.n), i.m);
  c = applyFog(c, i.wp);
  return vec4f(c, 1.0);
}
`;

export const HEAVEN_ALB = /* wgsl */ `
// 한 칸에 꽃잎 또는 자갈 하나. 가장자리까지 여유를 둬서 이웃 칸 탐색이 필요 없다.
fn groundLitter(p: vec2f, base: vec3f, drift: f32, path: f32, pixel: f32) -> vec3f {
  let grid = p * 5.2;
  let cell = floor(grid);
  let pick = hash12(cell + 23.4);
  let petal = pick < 0.62;
  let density = select(0.38 * path - (pick - 0.62), drift - pick, petal);
  if (density <= 0.0) { return base; }
  let jitter = vec2f(hash12(cell + 71.2), hash12(cell - 3.9));
  let q = fract(grid) - 0.5 - 0.46 * (jitter - 0.5);
  let size = hash12(cell + 6.1);
  let radius = mix(0.105, 0.22, size);
  let a = hash12(cell - 37.3) * 6.283185;
  let axis = vec2f(cos(a), sin(a));
  var uv = vec2f(dot(q, axis), dot(q, vec2f(-axis.y, axis.x))) / radius;
  let aa = clamp(2.6 * pixel / radius, 0.08, 0.9);
  var ink: vec3f;
  if (petal) {
    // 가는 밑동, 끝이 둘로 갈라진 분홍 꽃잎과 중앙 접힘선
    uv.y *= 1.48 - 0.35 * uv.x;
    uv.x += 0.25 * max(0.0, 1.0 - 4.5 * abs(uv.y)) * max(uv.x, 0.0);
    let fold = 1.0 - smoothstep(0.0, 0.16 + aa, abs(uv.y));
    ink = mix(vec3f(0.96, 0.32, 0.48), vec3f(1.18, 0.84, 0.91),
              clamp(0.46 + 0.41 * uv.x + 0.34 * (jitter.y - 0.5) - 0.14 * fold, 0.0, 1.0));
  } else {
    uv *= vec2f(1.12, 1.35 + 0.4 * jitter.x);
    let facet = clamp(0.46 + dot(q / radius, vec2f(0.55, -0.82)), 0.0, 1.0);
    ink = mix(vec3f(0.18, 0.105, 0.075), vec3f(0.78, 0.64, 0.47), facet) * (0.72 + 0.5 * jitter.y);
  }
  let d = length(uv);
  let coverage = 1.0 - smoothstep(1.0 - aa, 1.0 + aa, d);
  let contact = 1.0 - smoothstep(0.84, 1.35 + aa, d);
  let scattered = mix(base * (1.0 - 0.32 * contact), ink, coverage);
  return mix(base, scattered, smoothstep(0.0, 0.07, density));
}

fn heavenGround(wp: vec3f, n: vec3f, m: vec4f, pixel: f32, tilt: ptr<function, vec3f>) -> vec3f {
  let p = wp.xz;
  let dist = distance(wp, F.cam.xyz);
  let detail = (1.0 - smoothstep(16.0, 32.0, dist)) * (1.0 - smoothstep(0.045, 0.15, pixel));
  let grove = vnoise(p * 0.14);
  let sward = vnoise(p * 0.56);
  let clump = vnoise(p * 1.85 + grove);
  let cliff = smoothstep(0.27, 0.47, 1.0 - n.y + 0.14 * (clump - 0.2));
  var soil = 0.0; var ledge = 0.0; // 흙과 바위의 높낮이(m)
  var c = vec3f(0.0);
  if (cliff < 1.0) {
    var grit = 0.5;
    var dust = 0.5;
    if (detail > 0.0) {
      grit += (vnoise(p * 11.7 + clump) - 0.5) * detail;
      let close = detail * (1.0 - smoothstep(0.018, 0.058, pixel));
      if (close > 0.0) { dust += (vnoise(p * 39.0) - 0.5) * close; }
    }
    // 흙길의 다져진 가운데와 풀에 묻힌 가장자리. 원래 경로 마스크 안에서만 변화.
    let wear = 0.46 * clump + 0.32 * sward + 0.22 * grit;
    let path = smoothstep(0.22, 0.78, m.x + 0.46 * (clump - 0.5) + 0.24 * (grit - 0.5));
    let grass = mix(vec3f(0.041, 0.092, 0.042), vec3f(0.22, 0.313, 0.121), 0.39 * grove + 0.61 * sward);
    let sand = vec3f(0.86, 0.80, 0.68) * (0.6 + 0.4 * smoothstep(-0.3, 0.9, wp.y));
    let dirt = mix(vec3f(0.20, 0.102, 0.055), vec3f(0.69, 0.53, 0.34),
                   clamp(0.09 + 0.85 * wear + 0.16 * (m.x - 0.6), 0.0, 1.0));
    c = mix(mix(grass, sand, m.z), dirt, path);
    c *= 1.0 + 0.34 * (clump - 0.5) + 0.43 * (grit - 0.5) + 0.32 * (dust - 0.5);
    soil = 0.024 * (grit - 0.5) + 0.0075 * (dust - 0.5);
    if (detail > 0.0 && wp.y > 0.0) {
      // 길섶과 나무 아래에는 꽃잎이 더 많이 쌓인다.
      let verge = 4.0 * m.x * (1.0 - m.x);
      let drift = 0.095 + 0.34 * verge + 0.31 * m.w + 0.34 * smoothstep(0.44, 0.77, 0.6 * clump + 0.4 * sward);
      c = mix(c, groundLitter(p, c, drift, path, pixel), detail * smoothstep(0.0, 0.22, wp.y));
    }
  }
  if (cliff > 0.0) {
    // 절벽의 높이를 두 축에 섞어 수직면에도 층리와 갈라진 암반이 이어진다.
    let face = p + wp.y * vec2f(0.38, -0.81);
    let blockTone = vnoise(face * 0.81 + sward);
    let bed = wp.y * 0.78 + sward * 0.62 + blockTone * 0.26;
    let seam = abs(fract(bed) - 0.5);
    let fissure = (1.0 - smoothstep(0.0, 0.09, seam)) * (1.0 - smoothstep(36.0, 86.0, dist));
    var grain = 0.5;
    if (dist < 56.0) { grain += (vnoise(face * 3.6) - 0.5) * (1.0 - smoothstep(24.0, 56.0, dist)); }
    var rock = mix(vec3f(0.26, 0.19, 0.16), vec3f(0.77, 0.65, 0.52), blockTone);
    rock = mix(rock, vec3f(0.48, 0.41, 0.55), 0.56 * (1.0 - smoothstep(-15.0, -2.0, wp.y)));
    rock *= (0.75 + 0.50 * grain) * (1.0 - 0.39 * fissure);
    let moss = smoothstep(0.51, 0.82, n.y + 0.35 * (grain - 0.5)) * smoothstep(0.35, 0.72, sward);
    c = mix(c, mix(rock, vec3f(0.14, 0.21, 0.054), moss), cliff);
    ledge = 0.30 * (blockTone - 0.5) + 0.075 * (grain - 0.5) - 0.045 * fissure * (1.0 - smoothstep(0.03, 0.12, pixel));
  }
  *tilt = bump(n, wp, mix(soil, ledge, cliff), 1.0 - smoothstep(0.12, 0.5, pixel)) - n;
  return c * (1.0 - 0.12 * m.w);
}

// 생활동과 블록 세계는 기존 정원 재질을 그대로 쓴다.
fn gardenGround(wp: vec3f, n: vec3f, m: vec4f) -> vec3f {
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
  let c = mix(mix(grass, sand, m.z), dirt, m.x);
  return mix(c, rock, smoothstep(0.28, 0.45, slope + 0.1 * mid) * (1.0 - m.y));
}

fn terrainAlbedo(wp: vec3f, n: vec3f, m: vec4f, nOut: ptr<function, vec3f>, roughOut: ptr<function, f32>) -> vec3f {
  let xz = wp.xz;
  var c = vec3f(0.0);
  var tilt = vec3f(0.0);
  let wet = smoothstep(0.9, -0.3, wp.y);
  *roughOut = mix(mix(0.9, 0.25, m.y), 0.35, m.z * wet);
  if (REALM == 0.0) {
    let pixel = length(fwidth(xz));
    if (m.y < 1.0) { c = heavenGround(wp, n, m, pixel, &tilt); }
    if (m.y <= 0.0) {
      *nOut = normalize(n + tilt);
      return c;
    }
  } else {
    c = gardenGround(wp, n, m);
    tilt = vec3f(vnoise(xz * 5.0) - 0.5, 0.0, vnoise(xz * 5.0 + 17.0) - 0.5) * 0.35;
  }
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

  // 육각 타일 경사(살짝 볼록)와 줄눈 홈
  let tileTilt = (vec2f(hash12(hc.xy + 3.0), hash12(hc.xy + 7.0)) - 0.5) * 0.08 * m.y;
  let lean = tilt * (1.0 - m.y) + vec3f(tileTilt.x, 0.0, tileTilt.y);
  let nn = normalize(n + lean);
  *nOut = normalize(mix(nn, n, grout));
  if (REALM == 0.0) {
    // 줄눈은 실제로 패이고, 돌 표면은 닳은 정도가 조금씩 다르다.
    let px = length(fwidth(xz));
    *nOut = bump(*nOut, wp, 0.012 * grout * m.y, 1.0 - smoothstep(0.012, 0.05, px));
    *roughOut += 0.16 * m.y * (vnoise(xz * 1.7 + hc.w * 5.0) - 0.3 * grout);
  }
  return mix(c, plazaCol, m.y);
}

fn terrainEmit(wp: vec3f, n: vec3f, m: vec4f) -> vec3f { return vec3f(0.0); }
`;
