import { openingShader } from '../overlook.js';
// 역 Z: 위 세계 하늘은 아래 세계 앞에, 아래 세계 하늘은 맨 뒤에 둔다.
export const SKY = (COMMON, name) => COMMON + /* wgsl */ `
struct VO { @builtin(position) pos: vec4f, @location(0) ndc: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> VO {
  let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2.0 - 1.0;
  var o: VO; o.pos = vec4f(p, select(.00001, 0.0, F.misc.w > .5), 1.0); o.ndc = p; return o;
}
@fragment fn fs(i: VO) -> @location(0) vec4f {
  let d = normalize((F.ivp * vec4f(i.ndc, 0.0, 1.0)).xyz);
  ${openingShader(name)}
  return vec4f(skyColor(d), 1.0);
}
`;

// 풀잎: 카메라 주변 격자에서 해시로 흩뿌림. 높이/마스크는 텍스처에서.
export const GRASS = (COMMON) => COMMON + /* wgsl */ `
@group(1) @binding(0) var hmap: texture_2d<f32>;   // r = 높이
@group(1) @binding(1) var gmap: texture_2d<f32>;   // r = 풀 밀도, g = 꽃, b = 꽃 색상 인덱스, a = 천국 접촉 음영
struct Layer { spacing: f32, radius: f32, side: f32, width: f32, inner: f32, hmul: f32, p0: f32, p1: f32 };
@group(1) @binding(2) var<uniform> L: Layer;

const HALF = 180.0;
fn texel(t: texture_2d<f32>, xz: vec2f) -> vec4f {
  let dim = vec2f(textureDimensions(t));
  let f = clamp((xz + HALF) / (2.0 * HALF) * (dim - 1.0), vec2f(0.0), dim - 1.001);
  let i = vec2i(floor(f)); let t2 = f - floor(f);
  let a = textureLoad(t, i, 0); let b = textureLoad(t, i + vec2i(1, 0), 0);
  let c = textureLoad(t, i + vec2i(0, 1), 0); let d = textureLoad(t, i + vec2i(1, 1), 0);
  return mix(mix(a, b, t2.x), mix(c, d, t2.x), t2.y);
}

struct VO {
  @builtin(position) pos: vec4f,
  @location(0) wp: vec3f,
  @location(1) n: vec3f,
  @location(2) c: vec3f,
  @location(3) v: f32,
  @location(4) flower: f32,
};

fn clipOf(p: vec3f, shadow: bool) -> vec4f {
  if (shadow) { return F.lvp * vec4f(p, 1.0); }
  return F.vp * vec4f(p, 1.0);
}
fn blade(vi: u32, ii: u32, shadow: bool) -> VO {
  var o: VO;
  let side = u32(L.side);
  let gx = f32(ii % side); let gz = f32(ii / side);
  let base = floor(F.player.xz / L.spacing) * L.spacing;
  var xz = base + (vec2f(gx, gz) - f32(side) * 0.5) * L.spacing;
  let cell = floor(xz / L.spacing + 0.5);
  let r1 = hash12(cell); let r2 = hash12(cell + 19.7); let r3 = hash12(cell + 41.3);
  xz += (vec2f(r1, r2) - 0.5) * L.spacing * 1.6;
  let g = texel(gmap, xz);
  let dc = length(xz - F.player.xz);
  let fade = smoothstep(L.radius, L.radius * 0.72, dc);
  var dens = g.r * fade * smoothstep(L.inner * 0.8, L.inner, dc);
  if (r3 > dens) { o.pos = vec4f(0.0, 0.0, 2.0, 1.0); return o; }
  let isFlower = g.g > 0.5 && r1 < 0.35;
  var hgt = (0.35 + 0.55 * r2) * (0.6 + 0.6 * g.r) * smoothstep(0.0, 0.4, fade) * L.hmul;
  if (REALM == 0.0) {
    // 길가의 짧은 풀에서 키 큰 풀밭으로 이어진다. 지면과 같은 큰 색 무늬.
    hgt *= (0.48 + 0.29 * g.r) * (0.89 + 0.22 * r3);
  }
  if (isFlower) { hgt = 0.42 + 0.2 * r2; }
  let y0 = texel(hmap, xz).r;
  // 플레이어가 지나가면 눕힘
  let away = xz - F.player.xz;
  let push = smoothstep(1.1, 0.2, length(away)) * 0.9;
  let segs = 4.0;
  let seg = f32(vi / 2u);
  let t = seg / segs;
  let ang = r1 * 6.2831;
  let dir = vec2f(cos(ang), sin(ang));
  let perp = vec2f(-dir.y, dir.x);
  let w = L.width * (1.0 - t * 0.85) * select(1.0, 0.6, isFlower);
  let sideSign = select(-1.0, 1.0, (vi & 1u) == 1u);
  // 바람에 의한 굽힘
  let time = F.cam.w;
  let gust = sin(time * 1.3 + xz.x * 0.15 + xz.y * 0.11) * 0.5 + 0.5;
  let bend = (0.25 + 0.6 * gust + 0.35 * r3) * t * t;
  var lean = dir * 0.25 * t * t + vec2f(0.7, 0.35) * bend * 0.5 + normalize(away + 1e-4) * push * t;
  var p = vec3f(xz.x + perp.x * w * sideSign + lean.x * hgt, y0 + t * hgt * (1.0 - 0.5 * push), xz.y + perp.y * w * sideSign + lean.y * hgt);
  o.wp = p;
  o.pos = clipOf(p, shadow);
  // 둥글게 말린 잎 법선
  let nb = normalize(vec3f(dir.x, 0.0, dir.y) + vec3f(perp.x, 0.0, perp.y) * sideSign * 0.6 + vec3f(0.0, 0.8, 0.0));
  o.n = nb;
  var col: vec3f;
  if (REALM == 0.0) {
    // 찬 녹색 뿌리에서 빛을 받는 얇은 연둣빛 끝으로. 접촉 그림자는 밑동에 집중.
    let grove = vnoise(xz * 0.14);
    let straw = smoothstep(0.42, 0.86, 0.72 * grove + 0.28 * r3);
    let tip = mix(vec3f(0.167, 0.314, 0.078), vec3f(0.34, 0.40, 0.147), straw);
    col = mix(vec3f(0.018, 0.055, 0.032), tip, t * (1.16 - 0.16 * t));
    col *= (0.76 + 0.33 * r2 + 0.16 * grove) * (1.0 - g.a * (0.33 - 0.20 * t));
    o.n = normalize(nb + vec3f(0.0, 0.20 + 0.36 * t, 0.0));
  } else {
    let dry = smoothstep(0.45, 0.85, vnoise(xz * 0.08));
    col = mix(vec3f(0.14, 0.30, 0.05), vec3f(0.38, 0.50, 0.10), r2);
    col = mix(col, vec3f(0.62, 0.56, 0.22), dry * 0.4);
    col *= mix(0.35, 1.15, t);
  }
  o.flower = 0.0;
  if (isFlower && seg >= segs - 1.0) {
    let pal = array<vec3f, 4>(vec3f(1.2, 1.15, 1.1), vec3f(1.1, 0.55, 0.8), vec3f(1.2, 0.9, 0.3), vec3f(0.7, 0.7, 1.2));
    col = pal[u32(g.b * 3.99)] * (0.85 + 0.3 * r3);
    o.flower = 1.0;
    // 꽃 머리는 넓게
    o.wp += vec3f(perp.x, 0.0, perp.y) * sideSign * 0.03;
    o.pos = clipOf(o.wp, shadow);
  }
  o.c = col; o.v = t;
  return o;
}

@vertex fn vs(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> VO { return blade(vi, ii, false); }
@vertex fn vsShadow(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> @builtin(position) vec4f { return blade(vi, ii, true).pos; }

@fragment fn fs(i: VO, @builtin(front_facing) ff: bool) -> @location(0) vec4f {
  var n = normalize(i.n);
  let heaven = REALM == 0.0;
  // 천국 풀은 양면 모두 위쪽의 부드러운 빛을 받되 역광 투과는 잎끝에서만 강해진다.
  if (!heaven && !ff) { n = reflect(n, vec3f(0.0, 1.0, 0.0)) * vec3f(-1.0, 1.0, -1.0); }
  let ao = mix(0.35, 1.0, i.v);
  let transmission = select(1.0, 0.24 + 0.52 * i.v, heaven);
  var c = shade(i.c, n, i.wp, 0.7, ao, transmission, heaven);
  c = applyFog(c, i.wp);
  return vec4f(c, 1.0);
}
`;
