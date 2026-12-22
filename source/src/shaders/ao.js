// 접촉 음영: 화면 깊이에서 가까운 틈과 구석이 하늘빛을 덜 받는 정도를 구한다.
// 절반 해상도 rg16float. r = 밝기(1 = 트임), g = 카메라 거리(합성할 때 윤곽 보존용)
export const AO = /* wgsl */ `
@group(0) @binding(0) var dep: texture_depth_multisampled_2d;
struct A { k: vec4f, size: vec4f };   // k = 시야 탄젠트 xy, 근평면, 반지름(m)
@group(0) @binding(1) var<uniform> U: A;
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  return vec4f(vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2.0 - 1.0, 0.0, 1.0);
}
fn at(p: vec2i) -> vec3f {
  let q = clamp(p, vec2i(0), vec2i(U.size.xy) - 1);
  let z = U.k.z / max(textureLoad(dep, q, 0), 1e-7);
  let ndc = (vec2f(q) + 0.5) / U.size.xy * 2.0 - 1.0;
  return vec3f(ndc * U.k.xy, 1.0) * z;
}
@fragment fn fs(@builtin(position) pos: vec4f) -> @location(0) vec2f {
  let c = vec2i(pos.xy) * 2;
  let p = at(c);
  if (p.z > 60.0) { return vec2f(1.0, min(p.z, 1000.0)); }
  // 좌우·상하 중 깊이가 덜 튀는 쪽으로 면을 세워 윤곽에서 법선이 무너지지 않게 한다.
  let l = p - at(c - vec2i(2, 0)); let r = at(c + vec2i(2, 0)) - p;
  let u = p - at(c - vec2i(0, 2)); let d = at(c + vec2i(0, 2)) - p;
  let dx = select(r, l, abs(l.z) < abs(r.z));
  let dy = select(d, u, abs(u.z) < abs(d.z));
  var n = normalize(cross(dx, dy) + vec3f(0.0, 0.0, 1e-9));
  if (dot(n, p) > 0.0) { n = -n; }
  let span = min(U.k.w * 0.5 * U.size.y / (U.k.y * p.z), 0.16 * U.size.y);
  if (span < 3.0) { return vec2f(1.0, p.z); }
  let R = span * U.k.y * p.z * 2.0 / U.size.y;
  // 4×4 화소마다 회전을 달리하고, 합성할 때 같은 크기로 평균 낸다.
  let turn = fract(52.9829189 * fract(dot(floor(pos.xy % 4.0), vec2f(0.0671106 * 9.0, 0.0583715 * 23.0)))) * 6.2831853;
  var sum = 0.0;
  for (var i = 0; i < 10; i++) {
    let t = (f32(i) + 0.5) / 10.0;
    let a = turn + f32(i) * 2.3999632;
    let v = at(c + vec2i(vec2f(cos(a), sin(a)) * span * sqrt(t))) - p;
    let d2 = dot(v, v);
    let f = max(1.0 - d2 / (R * R), 0.0);
    sum += f * f * max(dot(v, n) - 0.012 - 0.0016 * p.z, 0.0) / (sqrt(d2) + 0.02);
  }
  let open = clamp(1.0 - sum * 0.30, 0.25, 1.0);
  return vec2f(mix(open, 1.0, smoothstep(30.0, 60.0, p.z)), p.z);
}
`;
