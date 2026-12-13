

// 물: 장면 색/깊이 복사본을 읽어 굴절, 하늘 반사, 물가 거품
export const WATER = (COMMON) => COMMON + /* wgsl */ `
@group(1) @binding(0) var sceneCol: texture_2d<f32>;
@group(1) @binding(1) var hmap: texture_2d<f32>;
@group(1) @binding(2) var linSmp: sampler;
fn groundH(xz: vec2f) -> f32 {
  let dim = vec2f(textureDimensions(hmap));
  let f = clamp((xz + 180.0) / 360.0 * (dim - 1.0), vec2f(0.0), dim - 1.001);
  let i = vec2i(floor(f)); let t = f - floor(f);
  return mix(mix(textureLoad(hmap, i, 0).r, textureLoad(hmap, i + vec2i(1, 0), 0).r, t.x),
             mix(textureLoad(hmap, i + vec2i(0, 1), 0).r, textureLoad(hmap, i + vec2i(1, 1), 0).r, t.x), t.y);
}

struct VO { @builtin(position) pos: vec4f, @location(0) wp: vec3f };
@vertex fn vs(@location(0) p: vec3f) -> VO {
  var o: VO; o.wp = p; o.pos = F.vp * vec4f(p, 1.0); return o;
}

fn waveN(xz: vec2f) -> vec3f {
  let t = F.cam.w;
  var dx = 0.0; var dz = 0.0;
  let dirs = array<vec2f, 5>(vec2f(0.8, 0.6), vec2f(-0.5, 0.86), vec2f(0.95, -0.3), vec2f(-0.2, -0.98), vec2f(0.6, 0.8));
  let fr = array<f32, 5>(0.9, 1.7, 3.1, 5.3, 8.9);
  let am = array<f32, 5>(0.020, 0.012, 0.007, 0.004, 0.0022);
  for (var i = 0; i < 5; i++) {
    let k = fr[i];
    let ph = dot(dirs[i], xz) * k + t * sqrt(9.8 * k) * 0.55;
    let c = cos(ph) * am[i] * k;
    dx += dirs[i].x * c; dz += dirs[i].y * c;
  }
  let micro = vec2f(vnoise(xz * 11.0 + t * 0.7), vnoise(xz * 11.0 - t * 0.6 + 7.0)) - 0.5;
  return normalize(vec3f(-dx - micro.x * 0.05, 1.0, -dz - micro.y * 0.05));
}

@fragment fn fs(i: VO) -> @location(0) vec4f {
  let n = waveN(i.wp.xz);
  let v = normalize(F.cam.xyz - i.wp);
  let uv0 = i.pos.xy * F.res.zw;
  // 바닥까지 물 두께 (높이맵으로 계산)
  let depthY = max(i.wp.y - groundH(i.wp.xz), 0.0);
  let thick = depthY / max(v.y, 0.12);
  // 굴절 오프셋 (얕은 곳일수록 작게)
  let off = n.xz * 0.035 * clamp(depthY, 0.0, 1.0);
  let ruv = clamp(uv0 + off, vec2f(0.0), vec2f(1.0));
  var refr = textureSampleLevel(sceneCol, linSmp, ruv, 0.0).rgb;
  // 흡수: 맑은 연못 → 깊어지면 청록
  let absorb = exp(-vec3f(0.30, 0.08, 0.10) * thick * 0.9);
  let deep = vec3f(0.10, 0.42, 0.45) * (1.0 - absorb);
  refr = refr * absorb + deep;
  // 반사
  // 거울 연못: 물결을 줄이고 반사를 강하게
  let nm = normalize(mix(vec3f(0.0, 1.0, 0.0), n, 0.35));
  let r = reflect(-v, nm);
  var refl = skyColor(normalize(vec3f(r.x, abs(r.y), r.z))) * 1.05;
  let sd = normalize(F.sun.xyz);
  let spec = pow(max(dot(r, sd), 0.0), 600.0) * 40.0 + pow(max(dot(r, sd), 0.0), 60.0) * 0.6;
  let fres = 0.35 + 0.65 * pow(1.0 - max(dot(nm, v), 0.0), 5.0);
  var c = mix(refr, refl, fres) + SUNC * spec * shadowAt(i.wp, vec3f(0.0, 1.0, 0.0));
  // 물가 거품/얕은 물
  let foam = smoothstep(0.22, 0.0, depthY) * (0.5 + 0.5 * vnoise(i.wp.xz * 6.0 + F.cam.w * 0.4));
  c = mix(c, vec3f(1.0, 0.98, 0.95) * F.sun.w * 0.4, foam * 0.3);
  c = applyFog(c, i.wp);
  return vec4f(c, 1.0);
}
`;

// 후처리: 블룸 다운샘플/블러, 톤매핑, 그레이딩, 비네트, 디더
export const POST = /* wgsl */ `
@group(0) @binding(0) var src: texture_2d<f32>;
@group(0) @binding(1) var smp: sampler;
@group(0) @binding(2) var bloomTex: texture_2d<f32>;
struct P { texel: vec2f, exposure: f32, mode: f32 };
@group(0) @binding(3) var<uniform> U: P;

struct VO { @builtin(position) pos: vec4f, @location(0) uv: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> VO {
  let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
  var o: VO; o.pos = vec4f(p * 2.0 - 1.0, 0.0, 1.0); o.uv = vec2f(p.x, 1.0 - p.y); return o;
}

// 밝은 부분 추출 + 13탭 다운샘플
@fragment fn down(i: VO) -> @location(0) vec4f {
  let t = U.texel;
  var c = textureSampleLevel(src, smp, i.uv, 0.0).rgb * 0.125;
  c += (textureSampleLevel(src, smp, i.uv + vec2f(-t.x, -t.y), 0.0).rgb + textureSampleLevel(src, smp, i.uv + vec2f(t.x, -t.y), 0.0).rgb
      + textureSampleLevel(src, smp, i.uv + vec2f(-t.x, t.y), 0.0).rgb + textureSampleLevel(src, smp, i.uv + vec2f(t.x, t.y), 0.0).rgb) * 0.125;
  c += (textureSampleLevel(src, smp, i.uv + vec2f(-2.0 * t.x, 0.0), 0.0).rgb + textureSampleLevel(src, smp, i.uv + vec2f(2.0 * t.x, 0.0), 0.0).rgb
      + textureSampleLevel(src, smp, i.uv + vec2f(0.0, -2.0 * t.y), 0.0).rgb + textureSampleLevel(src, smp, i.uv + vec2f(0.0, 2.0 * t.y), 0.0).rgb) * 0.0625;
  c += (textureSampleLevel(src, smp, i.uv + vec2f(-2.0 * t.x, -2.0 * t.y), 0.0).rgb + textureSampleLevel(src, smp, i.uv + vec2f(2.0 * t.x, -2.0 * t.y), 0.0).rgb
      + textureSampleLevel(src, smp, i.uv + vec2f(-2.0 * t.x, 2.0 * t.y), 0.0).rgb + textureSampleLevel(src, smp, i.uv + vec2f(2.0 * t.x, 2.0 * t.y), 0.0).rgb) * 0.03125;
  if (U.mode > 0.5) {
    let l = dot(c, vec3f(0.2126, 0.7152, 0.0722));
    // 흰 털·구름은 덜 번지게 하고, 강한 발광도 색 비율을 유지하며 완만하게 제한한다.
    let bright = l * U.exposure;
    c *= smoothstep(1.55, 3.85, bright) / (1.0 + max(bright - 3.0, 0.0) * 0.16);
  }
  return vec4f(min(c, vec3f(60.0)), 1.0);
}
@fragment fn up(i: VO) -> @location(0) vec4f {
  let t = U.texel;
  var c = textureSampleLevel(src, smp, i.uv, 0.0).rgb * 4.0;
  c += textureSampleLevel(src, smp, i.uv + vec2f(t.x, 0.0), 0.0).rgb * 2.0 + textureSampleLevel(src, smp, i.uv - vec2f(t.x, 0.0), 0.0).rgb * 2.0;
  c += textureSampleLevel(src, smp, i.uv + vec2f(0.0, t.y), 0.0).rgb * 2.0 + textureSampleLevel(src, smp, i.uv - vec2f(0.0, t.y), 0.0).rgb * 2.0;
  c += textureSampleLevel(src, smp, i.uv + t, 0.0).rgb + textureSampleLevel(src, smp, i.uv - t, 0.0).rgb;
  c += textureSampleLevel(src, smp, i.uv + vec2f(t.x, -t.y), 0.0).rgb + textureSampleLevel(src, smp, i.uv + vec2f(-t.x, t.y), 0.0).rgb;
  // 가산 합성할 때 넓게 퍼지는 단계일수록 기여도를 낮춘다.
  return vec4f(c * (0.64 / 16.0), 1.0);
}

fn aces(x: vec3f) -> vec3f {
  let m1 = mat3x3f(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
  let m2 = mat3x3f(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
  let v = m1 * x;
  let a = v * (v + 0.0245786) - 0.000090537;
  let b = v * (0.983729 * v + 0.4329510) + 0.238081;
  return clamp(m2 * (a / b), vec3f(0.0), vec3f(1.0));
}

// 세계별 색보정 + 렌즈 효과. U.mode = 세계(0 천국, 1 지옥, 2 유배지, 3 생활동) + 4×가벼움 단계
@fragment fn tonemap(i: VO) -> @location(0) vec4f {
  let realm = U.mode - 4.0 * floor(U.mode / 4.0);
  let lite = U.mode >= 3.5;
  let d = i.uv - 0.5;
  // 색수차: 화면 가장자리에서 빨강·파랑이 살짝 어긋남 (렌즈 느낌)
  let ca = d * dot(d, d) * select(0.012, 0.0, lite);
  var c = vec3f(textureSampleLevel(src, smp, i.uv - ca, 0.0).r, textureSampleLevel(src, smp, i.uv, 0.0).g, textureSampleLevel(src, smp, i.uv + ca, 0.0).b);
  // 선명화(언샤프): 가벼움 단계 제외
  if (!lite) {
    let t = U.texel;
    let blur = (textureSampleLevel(src, smp, i.uv + vec2f(t.x, 0.0), 0.0).rgb + textureSampleLevel(src, smp, i.uv - vec2f(t.x, 0.0), 0.0).rgb
              + textureSampleLevel(src, smp, i.uv + vec2f(0.0, t.y), 0.0).rgb + textureSampleLevel(src, smp, i.uv - vec2f(0.0, t.y), 0.0).rgb) * 0.25;
    c = max(c + (c - blur) * 0.35, vec3f(0.0));
  }
  let b = textureSampleLevel(bloomTex, smp, i.uv, 0.0).rgb;
  // 원본 장면의 밝기 배율은 유지하고, 화면 중심으로 끌어 늘리지 않은 국소 블룸만 더한다.
  var base = 0.90;
  var glow = 0.105;
  if (realm > 2.5) { base = 1.19; glow = 0.07; } // 생활동 확산광
  else if (realm > 1.5) { base = 0.92; glow = 0.12; }       // 유배지 가로등
  else if (realm > 0.5) { base = 0.88; glow = 0.14; }  // 지옥도 용암
  c = c * base + b * glow;
  c *= U.exposure;
  c = aces(c);
  let l = dot(c, vec3f(0.2126, 0.7152, 0.0722));
  if (realm < 0.5) {        // 천국: 따뜻한 금빛 하이라이트, 맑은 하늘색 그림자, 부드러운 채도
    c = mix(c * vec3f(0.94, 0.97, 1.08), c * vec3f(1.06, 1.0, 0.9), smoothstep(0.1, 0.7, l));
    c = max(mix(vec3f(l), c, 1.4), vec3f(0.0));
    c += vec3f(0.03, 0.02, 0.0) * smoothstep(0.6, 1.0, l);
  } else if (realm < 1.5) { // 지옥: 붉은 하이라이트, 검붉은 그림자, 강한 대비
    c = mix(c * vec3f(0.9, 0.8, 0.85), c * vec3f(1.1, 0.95, 0.8), smoothstep(0.05, 0.6, l));
    c = max(mix(vec3f(l), c, 1.35), vec3f(0.0));
    c = c * c * (3.0 - 2.0 * c) * 0.35 + c * 0.65;
  } else if (realm > 2.5) {
    c = mix(vec3f(l), c, .91) * vec3f(.967,1.014,1.038);
  } else {                  // 유배지: 청록 그림자 / 나트륨 주황 하이라이트 (영화 같은 투톤), 살짝 바랜 검정
    c = mix(c * vec3f(0.82, 0.97, 1.1), c * vec3f(1.08, 0.98, 0.86), smoothstep(0.08, 0.55, l));
    c = max(mix(vec3f(l), c, 1.2), vec3f(0.0));
    c = c * 0.96 + vec3f(0.006, 0.01, 0.014);
  }
  c *= 1.0 - dot(d, d) * select(0.3, 0.55, realm > 0.5 && realm < 2.5);
  c = pow(max(c, vec3f(0.0)), vec3f(1.0 / 2.2));
  // 필름 그레인(움직이는 노이즈) + 밴딩 방지
  let n = fract(sin(dot(i.pos.xy + fract(U.texel.x * 1e5) * 0.0, vec2f(12.9898, 78.233)) + U.exposure * 0.0) * 43758.5453) - 0.5;
  let gr = select(1.0, select(6.0, 9.0, realm > 1.5), realm > 0.5 && realm < 2.5 && !lite);
  return vec4f(c + n * gr / 255.0, 1.0);
}
`;
