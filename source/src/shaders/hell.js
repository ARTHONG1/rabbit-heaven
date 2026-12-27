// 지옥도 WGSL: 핏빛 하늘, 재 구름, 핏빛 달, 먼 번개, 용암 바다, 붉은 안개, 아래에서 올라오는 용암빛
export const HELL = /* wgsl */ `
const REALM = 1.0;
const SUNC = vec3f(1.0, 0.42, 0.22);
const LAVA_C = vec3f(2.6, 0.75, 0.16);
const CLOUD_Y = -14.0;
const MOON_DIR = vec3f(-.29,.215,-1.);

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
// 핏빛 월면과 불규칙한 화산재 구름. 방위각의 이음새 없이 지평선을 두 겹으로 그린다.
fn skyAbove(d: vec3f) -> vec3f {
  let t = F.cam.w;
  let h = max(d.y,0.0);
  let wide = smoothstep(.45,1.1,F.res.x/F.res.y);
  let moon = normalize(vec3f(mix(-.096,MOON_DIR.x,wide),MOON_DIR.yz));
  let r = length(d-moon)/.112;
  let bloom = exp(-1.35*abs(r-1.0));
  var c = mix(vec3f(.024,.014,.057),vec3f(.73,.145,.044),exp(-h*6.6));
  c += vec3f(1.32,.24,.052)*exp(-h*18.0) + vec3f(1.3,.135,.034)*bloom;
  if (r < 1.03) {
    let u = vec2f(dot(d-moon,normalize(vec3f(-moon.z,0.,moon.x))),d.y-moon.y)/.112;
    let v = u*(1.0+.19*r*r);
    let sea = fbm2(4.2*v + vnoise(7.2*v),5);
    let pits = vnoise(v*76.);
    let limb = smoothstep(.86,1.,r);
    let relief = .4+.52*smoothstep(.28,.61,sea)+.18*pits;
    let disk = mix(vec3f(2.6,.38,.066),vec3f(5.5,1.62,.48),clamp(.5+.46*u.y-.23*u.x,0.,1.));
    c = mix(c,disk*relief*relief + limb*vec3f(1.6,.39,.072),1.-smoothstep(.986,1.006,r));
  }
  if (d.y > 0.) {
    let uv = d.xz/(h+.15)*vec2f(1.45,1.02)+vec2f(.008,.001)*t;
    let eddy = fbm2(uv*.96+vec2f(.006*t,2.1),3);
    let density = fbm2(uv*1.78+eddy*1.62,5)+.18*eddy;
    let bank = smoothstep(.405,.734,density)*smoothstep(.01,.13,h);
    let edge = 1.-smoothstep(.41,.66,density);
    let lining = vec3f(.92,.192,.034)*edge*(.33+1.6*bloom+exp(-h*6.));
    let smoke = mix(vec3f(.027,.019,.045),vec3f(.171,.044,.038),exp(-h*5.2));
    c = mix(c,smoke+lining+vec3f(.42,.24,.36)*lightning()*eddy,bank*(1.-.55*exp(-r*r)));
  }
  // 높은 봉우리는 멀리 옅게, 앞 능선은 역광으로 어둡게.
  if (d.y < .235) {
    let az = normalize(d.xz);
    let grit = fbm2(az*18.,4);
    let peaks = vnoise(az*3.1+4.);
    let ridge = .018+.143*peaks*peaks+.053*grit;
    let near = .012+.077*vnoise(az*6.2)+.038*grit;
    let vents = smoothstep(.63,.9,peaks)*exp(-abs(h-ridge)*26.);
    c += vec3f(1.85,.275,.019)*vents;
    c = mix(c,vec3f(.235,.056,.054)+vec3f(.27,.054,.034)*grit+vec3f(1.55,.184,.013)*vents,1.-smoothstep(ridge-.002,ridge,d.y));
    c = mix(c,vec3f(.061,.024,.045)+vec3f(.79,.127,.029)*exp(-h*39.),1.-smoothstep(near-.0016,near,d.y));
  }
  return c;
}
// 전단을 받으며 흐르는 큰 용암판, 점성이 다른 작은 파쇄대, 가장 뜨거운 중심선.
fn lavaAt(p: vec2f) -> vec3f {
  let t = F.cam.w;
  let q = p+vec2f(.115,-.072)*t;
  let dist = distance(p,F.cam.xz);
  let detail = 1.-smoothstep(38.,115.,dist);
  let swirl = vec2f(fbm2(q*.054+.008*t,3),fbm2(q*.048-.009*t+12.,3));
  let flow = q*vec2f(.107,.155)+swirl*1.39;
  let rubble = fbm2(q*.81+swirl*3.,3);
  let plates = voronoi(flow+(rubble-.42)*.21*detail);
  let split = abs(vnoise(flow*3.4+swirl)-.5);
  let hot = smoothstep(.21,.63,swirl.x+.28*rubble);
  let vein = max(0.,plates.y*(1.48-.76*hot)+.038*(rubble-.53)*detail);
  let skin = smoothstep(.009,.134,vein);
  let hair = (1.-smoothstep(.004,.048,split))*smoothstep(.54,.73,rubble+.29*hot)*detail;
  let crust = mix(vec3f(.019,.012,.024),vec3f(.19,.039,.03),rubble)*(.7+hot);
  let edge = exp(-vein*5.4);
  let pulse = .78+.22*sin(swirl.y*18.+q.x*.28+t*.8);
  let melt = mix(vec3f(2.75,.235,.009),vec3f(5.6,2.66,.46),1.-smoothstep(.002,.046,vein));
  return crust + vec3f(.89,.051,.003)*edge*edge + (melt*(1.-skin)+vec3f(1.7,.33,.02)*hair)*pulse;
}
fn cloudSea(d: vec3f) -> vec3f {
  let t = (CLOUD_Y - F.cam.y) / min(d.y, -1e-4);
  let p = F.cam.xz + d.xz * t;
  let c = lavaAt(p);
  let far = 1.0 - exp(-t * 0.0055);
  return mix(c, vec3f(.83, .139, .042), far);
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
  c += albedo * vec3f(1.6, 1.4, 1.9) * lightning() * 0.16 * max(n.y, 0.0);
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

// 정점 마스크: 길·광장·못·등불. 색과 발광이 같은 절리/입자를 사용한다.
export const HELL_ALB = /* wgsl */ `
var<private> basaltGlow: vec3f;
fn terrainAlbedo(wp: vec3f, n: vec3f, m: vec4f, nOut: ptr<function, vec3f>, roughOut: ptr<function, f32>) -> vec3f {
  let p = wp.xz;
  let uv = p+vec2f(.48,-.72)*wp.y;
  let px = length(fwidth(wp));
  let close = 1.-smoothstep(.034,.175,px);
  let mottling = fbm2(uv*.41,3);
  let grit = vnoise(uv*7.7);
  let pores = textureSampleLevel(stoneTex,tileSmp,uv*.84,log2(max(1.,px*53.76)));
  let flecks = clamp(.5 + (pores.a-.808)*1.6 + (pores.b-.95)*.8,0.,1.);
  let grain = (grit-.5)*close + (flecks-.5)*.69*(1.-smoothstep(.014,.047,px));
  let dust = clamp(.16+1.18*mottling+.33*grain,0.,1.);
  let joint = voronoi(p*.46 + .38*mottling + .065*grain);
  let seam = 1.-smoothstep(.007,.067,joint.y);
  let weather = smoothstep(.22,.69,mottling+.16*grain);
  let slope = 1.-n.y;
  let uplift = .5+.5*sin(wp.y*8.6+mottling*6.+.7*grain);
  let strata = mix(vec3f(.105,.09,.125),vec3f(.34,.246,.211),uplift);
  let basalt = mix(vec3f(.122,.108,.147),vec3f(.415,.387,.419),dust);
  let ash = mix(vec3f(.33,.269,.252),vec3f(.625,.525,.437),dust);
  let cliff = smoothstep(.18,.49,slope);
  var col = mix(mix(basalt,ash,m.x),strata,cliff);
  let plaza = hexCell(p/1.9);
  col = mix(col,vec3f(.345,.32,.342)*(.73+.3*plaza.w+.4*mottling),m.y);
  col *= (.84+.42*grain+.27*mottling)*(1.-.52*seam*(1.-m.x));
  let radius = length(p-vec2f(0.,40.));
  let ledge = clamp(round((radius-6.)*.25),0.,8.)*4.+6.;
  let offset = radius-ledge + .21*(mottling-.45)+.061*grain;
  let face = 1.-smoothstep(.34,.81,abs(offset));
  let lip = 1.-smoothstep(.015,.16,abs(offset-.51));
  let foot = abs(offset+.34);
  let groove = exp(-foot*5.);
  col *= 1.-.38*face+.39*lip-.34*groove;
  let chipped = (1.-smoothstep(.011,.093+min(px*.34,.094),foot)) * (.19+.81*weather);
  let hotSpot = smoothstep(.24,.61,vnoise(p*.56)+.23*grain);
  let incandescent = chipped*hotSpot*(.54+.46*grit*close);
  let cracks = (1.-smoothstep(.002,.04,joint.y))*(1.-m.x)*(1.-m.y);
  let vents = smoothstep(.50,.71,mottling+.22*vnoise(p*.098+7.));
  let lava = cracks*vents*(.14+.68*cliff+.7*face);
  let pool = vec3f(.79,.089,.008)*(.41+.85*weather)+vec3f(2.5,.86,.095)*seam;
  let embers = vec3f(2.9,.45,.032)*incandescent+vec3f(.63,.057,.006)*groove*(.12+.61*hotSpot);
  let lamp = vec3f(.68,.223,.039)*m.w*(.42+.83*dust);
  let blue = vec3f(.046,.125,.31)*(1.-smoothstep(3.,8.4,radius));
  basaltGlow = lamp + blue + embers + vec3f(2.8,.393,.021)*lava + m.z*pool;
  let chips = (pores.a-.808)*close;
  // 현무암 알갱이와 절리의 실제 높낮이. 용암이 비치는 틈은 안쪽으로 패인다.
  let coarse = .017*(grit-.5)*close+.02*chips;
  let sand = .0022*(flecks-.5)*(1.-smoothstep(.006,.02,px));
  let rise = (coarse+sand)*(1.+.5*face)-.022*seam*close+.10*mottling;
  let rock = close*(1.-m.z)*(1.-.7*m.x);
  let macroN = bump(n, wp, rise, 1.-smoothstep(.1,.4,px));
  *nOut = aggregateNormal(macroN,pores.rg,rock*.68);
  col *= 1.05*mix(1.,pores.b,rock*.82);
  *roughOut = mix(mix(.83,pores.a,rock*.72),.35,smoothstep(.71,.94,dust)*.74+.22*m.y);
  return col;
}
fn terrainEmit(wp: vec3f, n: vec3f, m: vec4f) -> vec3f {
  return basaltGlow;
}
`;
