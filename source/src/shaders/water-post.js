// 포물선 다리의 실제 양 끝 높이와 폭으로 반사광선을 교차시킨다. 별도 렌더 패스 없음.
export function bridgeReflection(W) {
  if (W?.NAME !== 'heaven' || !W.BRIDGE || !W.bridgeY) return '';
  const b = W.BRIDGE;
  const f = x => x.toFixed(6);
  const y0 = W.bridgeY(0), y1 = W.bridgeY(1);
  const span = b.z1 - b.z0;
  return /* wgsl */ `
const BRIDGE_HALF = ${f(b.w / 2)};
const ARCH = ${f(4 * b.rise)};
const GRADE = ${f(y1 - y0 + 4 * b.rise)};
fn deckY(u: f32) -> f32 {
  return ${f(y0)} + u * (GRADE - ARCH * u);
}
// p.x는 다리 중심 기준, p.z는 다리 길이에 대한 비율. 난간 13칸, 양쪽 교각 각 3개.
fn bridgeSide(p: vec3f, ray: vec3f, side: f32) -> f32 {
  if (abs(ray.x) < .001) { return 0.0; }
  let t = (side * (BRIDGE_HALF - .15) - p.x) / ray.x;
  let u = p.z + ray.z * t;
  if (t < 0.0 || t > 70.0 || u < 0.0 || u > 1.0) { return 0.0; }
  let dh = p.y + ray.y * t - deckY(u);
  let beam = abs(dh + .45 + .30 * u * (1.0 - u)) - .38;
  let post = abs(fract(u * 13.0 + .5) - .5) * ${f(Math.abs(span) / 13)} - .065;
  let rail = min(abs(dh - .92) - .06, max(post, abs(dh - .42) - .53));
  let offset = abs(u - .5);
  let pier = max(min(offset, abs(offset - .2)) * ${f(Math.abs(span))} - .21, dh + .65);
  let aa = .024 + .003 * t;
  return 1.0 - smoothstep(-aa, aa, min(beam, min(rail, pier)));
}
fn bridgeMask(wp: vec3f, r: vec3f) -> f32 {
  let p = vec3f(wp.x - (${f(b.x)}), wp.y, (wp.z - (${f(b.z0)})) / (${f(span)}));
  let ray = vec3f(r.xy, r.z / (${f(span)}));
  var mask = max(bridgeSide(p,ray,-1.0), bridgeSide(p,ray,1.0));
  // 상판 아래쪽: 광선 높이와 포물선이 만나는 양의 근. 정면과 다리 바로 아래도 채운다.
  let a = ARCH * ray.z * ray.z;
  let b = ray.y - ray.z * (GRADE - 2.0 * ARCH * p.z);
  let c = p.y - deckY(p.z) + .18;
  if (c < 0.0 && mask < 1.0) {
    let root = sqrt(b * b - 4.0 * a * c);
    let t = select((root - b) / max(2.0 * a, 1e-8), -2.0 * c / max(root + b, 1e-8), b >= 0.0);
    let hit = p + ray * t;
    if (t < 70.0 && hit.z >= 0.0 && hit.z <= 1.0) {
      let aa = .024 + .003 * t;
      mask = max(mask, 1.0 - smoothstep(BRIDGE_HALF - aa, BRIDGE_HALF + aa, abs(hit.x)));
    }
  }
  return mask;
}
`;
}

// 물: 장면 색과 깊이를 읽어 굴절, 물속 두께, 주변 물체의 반사, 바닥 빛무늬, 물가를 만든다.
export const WATER = (COMMON, W) => {
  const bridge = bridgeReflection(W);
  return COMMON + bridge + /* wgsl */ `
@group(1) @binding(0) var sceneCol: texture_2d<f32>;
@group(1) @binding(1) var hmap: texture_2d<f32>;
@group(1) @binding(2) var linSmp: sampler;
@group(1) @binding(3) var sceneDepth: texture_depth_multisampled_2d;
const NEAR = .08;   // draw.js 원근 투영의 가까운 면. 시야 깊이 = NEAR / 깊이값, 하늘은 0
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

fn depthAt(uv: vec2f) -> f32 {
  return textureLoad(sceneDepth, vec2i(clamp(uv, vec2f(0.0), vec2f(.9999)) * F.res.xy), 0);
}
// 크기와 방향이 다른 잔물결 세 겹. 멀어지면 축소본이 잔결을 저절로 지운다. xy = 기울기, z = 마루
fn waves(p: vec2f) -> vec3f {
  let t = F.cam.w;
  let turn = mat2x2f(.74,.67,-.67,.74);
  let a = textureSample(rippleTex, tileSmp, p * .137 + vec2f(.021,.013) * t);
  let b = textureSample(rippleTex, tileSmp, turn * p * .41 + vec2f(-.047,.031) * t);
  let c = textureSample(rippleTex, tileSmp, p * .043 + vec2f(-.006,.009) * t);
  // 바람이 스치는 자리만 잘게 일고, 나머지는 거울처럼 잔잔하다.
  let gust = smoothstep(.34, .72, cloudAt(p * .017 + vec2f(.008,.005) * t, 0.0).b);
  let slope = a.xy * mix(.016, .036, gust) + (b.xy * turn) * mix(.007, .027, gust) + c.xy * .014;
  return vec3f(slope, gust);
}
// 화면에 보이는 물체의 반사. 광선을 화면 위 직선으로 옮겨 깊이와 견준다. w = 믿을 수 있는 정도
fn mirror(wp: vec3f, r: vec3f, pix: vec2f, z0: f32) -> vec4f {
  let steps = select(select(0, 12, F.misc.z > .7), 22, F.misc.z > .95);
  if (steps == 0) { return vec4f(0.0); }
  let origin = pix * F.res.zw;
  let clip = F.vp * vec4f(wp + r * 170.0, 1.0);
  if (clip.w < .5) { return vec4f(0.0); }
  let way = clip.xy / clip.w * vec2f(.5,-.5) + .5 - origin;
  let fall = NEAR / clip.w - z0;
  // 화면을 벗어나기 직전까지만 나눠 걷는다.
  let room = select(select(-origin, 1.0 - origin, way > vec2f(0.0)) / way, vec2f(9.0), abs(way) < vec2f(1e-5));
  let far = min(1.0, min(room.x, room.y));
  let jitter = fract(52.9829189 * fract(dot(pix, vec2f(.06711056, .00583715))));
  var before = 0.0;
  for (var i = 0; i < steps; i++) {
    let u = (f32(i) + .75 + .25 * jitter) / f32(steps);
    let s = far * u * (.35 + .65 * u);
    let zr = z0 + fall * s;
    let zs = depthAt(origin + way * s);
    if (zs > zr) {
      let gap = NEAR / zr - NEAR / zs;
      let stride = NEAR / zr - NEAR / (z0 + fall * before);
      if (gap < max(3.0, stride * 3.0)) {
        var lo = before; var hi = s;
        for (var k = 0; k < 5; k++) {
          let m = (lo + hi) * .5;
          if (depthAt(origin + way * m) > z0 + fall * m) { hi = m; } else { lo = m; }
        }
        let uv = origin + way * hi;
        let miss = NEAR / (z0 + fall * hi) - NEAR / max(depthAt(uv), 1e-6);
        let border = min(min(uv.x, 1.0 - uv.x) * 14.0, min(uv.y, 1.0 - uv.y) * 9.0);
        let sure = saturate(border) * (1.0 - smoothstep(2.0, 9.0, miss));
        // 잔물결은 반사를 위아래로 길게 번지게 한다. 먼 물체일수록 넓게 읽어 잎과 가지가 점으로 튀지 않는다.
        let reach = length(way * hi * F.res.xy);
        let soft = F.res.zw * vec2f(1.0 + reach * .014, 2.0 + reach * .045);
        var sum = vec3f(0.0);
        for (var k = 0; k < 6; k++) {
          let o = vec2f(f32(k % 2) * 2.0 - 1.0, (f32(k) + jitter) / 3.0 - 1.0);
          sum += min(textureSampleLevel(sceneCol, linSmp, clamp(uv + o * soft, vec2f(.001), vec2f(.999)), 0.0).rgb, vec3f(2.2));
        }
        return vec4f(sum / 6.0, sure);
      }
    }
    before = s;
  }
  return vec4f(0.0);
}

@fragment fn fs(i: VO) -> @location(0) vec4f {
  let wave = waves(i.wp.xz);
  let grain = fwidth(i.wp.x) + fwidth(i.wp.z);
  let toCam = F.cam.xyz - i.wp;
  let dist = length(toCam);
  let v = toCam / dist;
  let uv0 = i.pos.xy * F.res.zw;
  let sd = normalize(F.sun.xyz);
  let depthY = max(i.wp.y - groundH(i.wp.xz), 0.0);
  // 굴절: 물 앞에 선 물체가 번져 들어오면 원래 자리를 읽는다.
  let ripple = (F.vp * vec4f(wave.x, 0.0, wave.y, 0.0)).xy;
  var ruv = clamp(uv0 + ripple * vec2f(-.040,.040) * smoothstep(.03,1.6,depthY), vec2f(.001), vec2f(.999));
  var floorZ = depthAt(ruv);
  if (floorZ > i.pos.z) { ruv = uv0; floorZ = depthAt(uv0); }
  let scene = textureSampleLevel(sceneCol, linSmp, ruv, 0.0).rgb;
  // 시선이 지나는 실제 물속 거리. 잠긴 돌과 연잎 줄기도 깊이에 맞게 흐려진다.
  let flatThick = depthY / max(v.y, .12);
  let span = (NEAR / max(floorZ, 1e-6) - NEAR / i.pos.z) * dist * i.pos.z / NEAR;
  let thick = clamp(select(span, flatThick, floorZ <= 0.0), 0.0, 24.0);
  let sh = shadowAt(i.wp, vec3f(0.0, 1.0, 0.0));
  let ground = i.wp - v * thick;
  let under = max(i.wp.y - ground.y, 0.0);
  // 물결이 볼록렌즈처럼 모은 빛이 바닥에 그물무늬로 맺힌다.
  let shallows = smoothstep(.03,.30,under) * (1.0 - smoothstep(.5,3.0,under));
  var refr = scene;
  if (shallows * sh > .01) {
    let p = ground.xz + sd.xz / sd.y * under * .6;
    let k1 = textureSample(rippleTex, tileSmp, p * .19 + vec2f(.024,.017) * F.cam.w).b;
    let k2 = textureSample(rippleTex, tileSmp, p.yx * .23 - vec2f(.019,.022) * F.cam.w).b;
    let net = 1.0 - smoothstep(0.0, .20, abs(k1 - k2));
    refr *= 1.0 + (net * net * 1.15 - .22) * sh * shallows;
  }
  let absorb = exp(-vec3f(.27,.062,.070) * thick);
  refr = refr * absorb + vec3f(.10,.36,.43) * (.62 + .38 * sh) * (1.0 - absorb);
  // 반사: 화면에 있는 섬과 나무를 먼저 찾고, 없으면 하늘을 비춘다.
  let nm = normalize(vec3f(-wave.x, 1.0, -wave.y));
  var r = reflect(-v, nm);
  r = normalize(vec3f(r.x, abs(r.y) + .002, r.z));
  let bridge = ${bridge ? 'bridgeMask(i.wp, r)' : '0.0'};
  // 물체 반사는 물결을 절반쯤만 따라가게 해, 움직일 때 가지와 난간이 잘게 깜빡이지 않는다.
  let calm = reflect(-v, normalize(vec3f(-wave.x * .45, 1.0, -wave.y * .45)));
  let seen = mirror(i.wp, normalize(vec3f(calm.x, abs(calm.y) + .002, calm.z)), i.pos.xy, i.pos.z);
  var refl = vec3f(0.0);
  if (seen.w < .999) { refl = mix(skyColor(r) * .97, vec3f(.16,.095,.11) + .09 * SUNC * sh, bridge * .98); }
  refl = mix(min(refl, vec3f(7.0)), seen.rgb, seen.w);
  let base = mix(.03, .15, smoothstep(.04,1.9,depthY));
  let fres = base + (1.0 - base) * pow(1.0 - saturate(dot(nm, v)), 5.0);
  // 멀수록 한 픽셀에 여러 물결이 들어와 햇빛 반짝임이 넓게 번진다.
  let gloss = mix(1100.0, 170.0, smoothstep(.01, .30, grain));
  let glint = pow(max(dot(r, sd), 0.0), gloss) * gloss * .032 + pow(max(dot(r, sd), 0.0), 70.0) * .35;
  var c = mix(refr, refl, fres) + SUNC * min(glint * .45, 2.5) * sh * (1.0 - max(bridge, seen.w)) * (.35 + .65 * fres);
  // 물가: 얇은 물막은 바닥에 스며들고, 드나드는 가장자리에만 잔거품이 남는다.
  let lap = depthY + (textureSample(rippleTex, tileSmp, i.wp.xz * .11 + vec2f(.012,-.016) * F.cam.w).b - .5) * .09;
  let froth = cloudAt(i.wp.xz * .55 + wave.xy * .4 + vec2f(.010,.006) * F.cam.w, max(log2(grain * 140.0), 0.0)).g;
  let foam = smoothstep(.13, .035, lap) * smoothstep(-.03, .03, lap) * smoothstep(.42, .74, froth);
  c = mix(c, vec3f(.95,.93,.92) * (.50 + .75 * sh), foam * .55);
  c = mix(applyFog(c, i.wp), textureSampleLevel(sceneCol, linSmp, uv0, 0.0).rgb, 1.0 - smoothstep(0.0, .045, depthY));
  return vec4f(c, 1.0);
}
`;
};

// 후처리: 블룸 다운샘플/블러, 톤매핑, 그레이딩, 비네트, 디더
export const POST = /* wgsl */ `
@group(0) @binding(0) var src: texture_2d<f32>;
@group(0) @binding(1) var smp: sampler;
@group(0) @binding(2) var bloomTex: texture_2d<f32>;
struct P { texel: vec2f, exposure: f32, mode: f32 };
@group(0) @binding(3) var<uniform> U: P;
@group(0) @binding(4) var contact: texture_2d<f32>;   // ao.js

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

// 4×4 평균. 거리가 다른 물체의 음영은 섞지 않아 윤곽 둘레에 띠가 생기지 않는다.
fn contactAt(uv: vec2f) -> f32 {
  let dim = vec2i(textureDimensions(contact));
  if (dim.x < 2) { return 1.0; }
  let p = vec2i(uv * vec2f(dim));
  let z = textureLoad(contact, clamp(p, vec2i(0), dim - 1), 0).g;
  if (z > 60.0) { return 1.0; }
  var sum = 0.0; var total = 0.0;
  for (var i = 0; i < 16; i++) {
    let s = textureLoad(contact, clamp(p + vec2i(i % 4 - 2, i / 4 - 2), vec2i(0), dim - 1), 0).rg;
    let w = max(0.001, 1.0 - abs(s.g - z) / (0.12 + 0.03 * z));
    sum += s.r * w; total += w;
  }
  return sum / total;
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
  // 햇빛을 바로 받아 밝은 면은 덜, 하늘빛만 받는 그늘은 온전히 어둡게 한다.
  c *= mix(contactAt(i.uv), 1.0, 0.6 * smoothstep(0.3, 1.5, dot(c, vec3f(0.2126, 0.7152, 0.0722))));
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
