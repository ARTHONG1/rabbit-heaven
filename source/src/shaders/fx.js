import { HALL } from '../exile-hall.js';


// 천국 효과: 폭포 띠, 빛기둥, 꽃잎·빛 알갱이 (모두 정점 셰이더에서 시간·해시로 생성)
// 인스턴스 = vec4(x, y, z, kind) + vec4(a, b, c, d)
//  kind 0 폭포: a = 방향각, b = 폭, c = 낙하 높이
//  kind 1 빛기둥: a = 반지름, b = 높이
//  kind 2 꽃잎 구름: a = 반경, b = 높이, c = 개수(정점 인스턴스로 반복)
export const FX = (COMMON) => COMMON + /* wgsl */ `
struct VO {
  @builtin(position) pos: vec4f,
  @location(0) uv: vec2f,
  @location(1) @interpolate(flat) kind: f32,
  @location(2) wp: vec3f,
  @location(3) tint: vec3f,
};
@vertex fn vs(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32,
              @location(0) a: vec4f, @location(1) b: vec4f) -> VO {
  var o: VO;
  let kind = a.w;
  let t = F.cam.w;
  o.kind = kind;
  o.tint = vec3f(1.0);
  // 사각형 모서리 (삼각형 스트립 4정점)
  let q = vec2f(f32(vi & 1u), f32((vi >> 1u) & 1u));
  o.uv = q;
  var wp = a.xyz;
  if (kind < 0.5) {
    // 폭포: 섬 가장자리에서 아래로 떨어지는 휘어진 띠
    let dir = vec2f(cos(b.x), sin(b.x));
    let side = vec2f(-dir.y, dir.x);
    let fall = q.y * b.z;
    let out = 1.2 + 2.2 * sqrt(q.y) * 3.0;
    wp = vec3f(a.x + side.x * (q.x - 0.5) * b.y * (1.0 + q.y * 0.6) + dir.x * out,
               a.y - fall,
               a.z + side.y * (q.x - 0.5) * b.y * (1.0 + q.y * 0.6) + dir.y * out);
  } else if (kind < 1.5) {
    // 빛기둥: 카메라를 향하는 세로 띠 (빌보드)
    let toC = normalize(vec2f(F.cam.x - a.x, F.cam.z - a.z));
    let side = vec2f(-toC.y, toC.x);
    wp = vec3f(a.x + side.x * (q.x - 0.5) * 2.0 * b.x, a.y + q.y * b.y, a.z + side.y * (q.x - 0.5) * 2.0 * b.x);
  } else {
    // 꽃잎/빛 알갱이: 인스턴스마다 해시로 위치, 천천히 나선 낙하
    let fi = f32(ii);
    let h1 = hash12(vec2f(fi, 1.7)); let h2 = hash12(vec2f(fi, 9.1)); let h3 = hash12(vec2f(fi, 4.3));
    let ang = h1 * 6.2831 + t * (0.05 + 0.1 * h3);
    let r = sqrt(h2) * b.x;
    let fallT = fract(h3 + t * (0.025 + 0.02 * h1));
    var c = vec3f(F.cam.x + cos(ang) * r, a.y + b.y * (1.0 - fallT), F.cam.z + sin(ang) * r);
    // 카메라 주변을 감싸도록 격자 반복 (항상 근처에 있음)
    c.x = F.cam.x + (fract((c.x - F.cam.x) / (2.0 * b.x) + 0.5) - 0.5) * 2.0 * b.x;
    c.y += F.cam.y - 2.0;
    c += vec3f(sin(t * 1.3 + fi), 0.0, cos(t * 1.1 + fi * 1.3)) * 0.6;
    let isMote = select(h2 > .82,h1 > .64,REALM == 1.0);
    if (REALM == 1.0 && isMote) { c.y += b.y*(2.*fallT-1.); }
    let s = select(0.07, 0.05, isMote);
    // 화면 정렬 빌보드: 역행렬에서 카메라 축을 구하는 대신 시선 수직 근사
    let fwd = normalize(c - F.cam.xyz);
    let rt = normalize(cross(fwd, vec3f(0.0, 1.0, 0.0)));
    let up = cross(rt, fwd);
    let spin = t * (1.0 + 2.0 * h1) + fi;
    let cs = cos(spin); let sn = sin(spin);
    let lq = (q - 0.5) * 2.0;
    let rq = vec2f(lq.x * cs - lq.y * sn, lq.x * sn + lq.y * cs) * vec2f(1.0, 0.6);
    wp = c + (rt * rq.x + up * rq.y) * s * 1.6;
    o.tint = select(vec3f(1.0, 0.70, 0.80), vec3f(2.4, 2.0, 1.3), isMote);
    if (REALM == 1.0) {
      let fade = smoothstep(1.9,5.,r)*smoothstep(0.,.115,min(fallT,1.-fallT));
      let heat = .73+.27*sin(fi+t*3.);
      wp = c+(rt*rq.x*.57+up*rq.y*select(.62,1.45,isMote))*s*fade;
      o.tint = select(vec3f(.21,.159,.16),vec3f(4.1,1.26,.127)*heat*fade,isMote);
    }
    o.kind = select(2.0, 3.0, isMote);
    if (REALM > 1.5) { // 유배지: 카메라 주변 22m 상자 안에서 비스듬히 빠르게 떨어지는 빗줄기
      let B = 22.0;
      var rp = vec3f(h1 * B, fract(h3 - t * (1.3 + 0.4 * h2)) * 14.0, h2 * B);
      rp.x = F.cam.x + (fract((rp.x - F.cam.x) / B) - 0.5) * B;
      rp.z = F.cam.z + (fract((rp.z - F.cam.z) / B) - 0.5) * B;
      rp.y += F.cam.y - 6.0;
      if (REALM == 2.0 && abs(rp.x)<${HALL.halfX+.8} && abs(rp.z-${HALL.z}.0)<${HALL.halfZ+.8} && rp.y<${HALL.roof+2}) {
        rp.y += 24.0;
      }
      let slant = vec3f(0.12, -1.0, 0.05);
      let fw = normalize(rp - F.cam.xyz);
      let rt2 = normalize(cross(fw, slant));
      wp = rp + rt2 * (q.x - 0.5) * 0.025 + slant * (q.y - 0.5) * 0.75;
      // 투광등 근처 빗줄기는 주황빛으로 반짝임
      let r = length(rp.xz);
      o.tint = mix(vec3f(0.35, 0.4, 0.5), vec3f(1.6, 0.8, 0.3), smoothstep(16.0, 34.0, r) * smoothstep(48.0, 36.0, r)) * (0.5 + h2);
      o.kind = 4.0;
    }
  }
  o.wp = wp;
  o.pos = F.vp * vec4f(wp, 1.0);
  return o;
}

@fragment fn fs(i: VO) -> @location(0) vec4f {
  let t = F.cam.w;
  if (i.kind < 0.5) {
    // 흐르는 물: 세로로 스크롤되는 줄무늬 노이즈 + 가장자리 흐림
    let streak = fbm2(vec2f(i.uv.x * 9.0, i.uv.y * 3.0 - t * 1.6), 3);
    let edge = smoothstep(0.0, 0.25, i.uv.x) * smoothstep(1.0, 0.75, i.uv.x);
    let fade = smoothstep(1.0, 0.55, i.uv.y);
    let a = clamp(edge * fade * (0.35 + 0.7 * streak), 0.0, 1.0);
    var c = mix(vec3f(0.85, 0.92, 1.0), vec3f(1.4, 1.35, 1.3), streak) * 1.2;
    if (REALM > 0.5) { c = mix(vec3f(0.5, 0.06, 0.02), vec3f(3.2, 1.0, 0.2), streak); } // 용암 폭포
    if (REALM == 1.0) {
      let stream = vnoise(vec2f(i.uv.x*21.,i.uv.y*2.6-t*.91)+streak*.69);
      c *= .39+.95*smoothstep(.28,.64,stream);
      c += vec3f(2.25,.87,.12)*smoothstep(.62,.83,stream);
    }
    // 물보라 (아래쪽에서 하얗게 퍼짐)
    let mist = smoothstep(0.5, 1.0, i.uv.y) * edge * 0.5;
    return vec4f(applyFog(c, i.wp) * (a + mist), a + mist);
  } else if (i.kind < 1.5) {
    let x = abs(i.uv.x - 0.5) * 2.0;
    let a = (1.0 - x * x) * smoothstep(1.0, 0.0, i.uv.y) * smoothstep(0.0, 0.08, i.uv.y);
    let flick = 0.85 + 0.15 * sin(t * 1.7 + i.uv.y * 9.0);
    var c = vec3f(1.4, 1.2, 0.85) * a * 0.55 * flick;
    if (REALM > 0.5) { c = vec3f(2.2, 0.6, 0.12) * a * (0.6 + 0.4 * fbm2(vec2f(i.uv.x * 4.0, i.uv.y * 6.0 - t * 2.5), 3)); } // 불기둥
    if (REALM > 1.5) { c = vec3f(0.9, 0.92, 1.0) * a * 0.45 * (0.7 + 0.3 * sin(t * 3.0 + i.uv.y * 20.0)); } // 탐조등 빛
    return vec4f(c, 0.0);
  }
  if (i.kind > 3.5) { // 빗줄기: 위아래 끝이 흐려지는 가는 선 (가산)
    let a = smoothstep(0.0, 0.3, i.uv.y) * smoothstep(1.0, 0.6, i.uv.y) * (1.0 - abs(i.uv.x - 0.5) * 2.0);
    let fade = smoothstep(22.0, 4.0, distance(i.wp, F.cam.xyz));
    return vec4f(i.tint * a * 0.22 * fade, 0.0);
  }
  let d = (i.uv - 0.5) * 2.0;
  let r2 = dot(d, d);
  if (r2 > 1.0) { discard; }
  if (i.kind > 2.5) {
    let g = exp(-r2 * 4.0);
    return vec4f(i.tint * g, 0.0);
  }
  // 꽃잎: 밝은 분홍, 가운데 살짝 진함
  let c = i.tint * (1.15 - 0.3 * r2) * (0.8 + 0.4 * max(dot(normalize(F.sun.xyz), vec3f(0.0, 1.0, 0.0)), 0.0));
  return vec4f(applyFog(c, i.wp), 1.0);
}
`;
