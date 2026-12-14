import { exileGPU } from './exile-light.js';
import { blockGPU } from './block-light.js';
import { lodgeGPU } from './lodge-shading.js';


// 인스턴스 메시. 재질: 0 무광, 1 나무, 2 돌, 3 잎, 4 기와, 5 발광, 6 털, 7 황동, 8 꽃잎, 9 나무껍질, 10 목도리, 14~19 토끼 전용
export const OBJECT = (COMMON) => COMMON + lodgeGPU + blockGPU + exileGPU + /* wgsl */ `
struct VO {
  @builtin(position) pos: vec4f,
  @location(0) wp: vec3f,
  @location(1) n: vec3f,
  @location(2) c: vec3f,
  @location(3) @interpolate(flat) mat: u32,
  @location(4) lp: vec3f,
  @location(5) seed: f32,
  @location(6) @interpolate(flat) glow: f32,
};

// player.js의 tilt와 같은 순서로 복원한다. 관절은 로컬 X, Z, 월드 Y 순서.
fn joint(q: vec3f, seed: f32) -> vec3f {
  if (seed > -1024.0) { return q; }
  let bits = bitcast<u32>(seed) & 0x7fffffu;
  let roll = (f32((bits >> 8u) & 511u)-256.0)/80.0;
  let pitch = (f32(bits & 255u)-128.0)*.01;
  let y = q.y*cos(pitch)-q.z*sin(pitch);
  return vec3f(q.x*cos(roll)-y*sin(roll), q.x*sin(roll)+y*cos(roll), q.y*sin(pitch)+q.z*cos(pitch));
}
fn faceMotion(p: vec3f, mat: u32, look: f32) -> vec3f {
  let t = F.cam.w + look*.671;
  if (mat == 17u) {
    let blink = 1.0-smoothstep(.012,.115,abs(fract(t*.197)-.5)*5.076);
    return vec3f(p.x, mix(p.y,.045,blink*.96),p.z);
  }
  if (mat == 18u || mat == 19u || (mat == 14u && p.z > .22)) {
    let sniff = sin(t*17.8 + .85*sin(t*4.3))*(.55+.45*sin(t*2.5));
    let motion = sniff*smoothstep(.22,.34,p.z);
    return p+vec3f(0.0,.008*motion,.004*motion);
  }
  return p;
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
  let mat = u32(m + 0.5);
  // player.js: 가수 상위 6비트는 외형, 1024(2^10)의 지수에서 증가한 만큼이 성장 단계.
  let bits = bitcast<u32>(-ss.w);
  let look = select(ss.w, f32((bits >> 17u) & 63u), ss.w <= -1024.0);
  o.glow = select(0.0, (f32(bits >> 23u) - 137.0) * .1, ss.w <= -1024.0);
  var wp = place(faceMotion(p,mat,look), pr, ss);
  if (mat == 3u || mat == 8u) { wp += wind(wp, max(p.y, 0.0) / 6.0, select(0.5, 0.25, mat == 8u) * ss.y); }
  o.pos = F.vp * vec4f(wp, 1.0);
  o.wp = wp; o.n = placeN(n, pr, ss); o.c = c; o.mat = mat; o.lp = p; o.seed = look;
  return o;
}
@vertex fn vsShadow(@location(0) p: vec3f, @location(3) m: f32, @location(4) pr: vec4f, @location(5) ss: vec4f) -> @builtin(position) vec4f {
  var wp = place(p, pr, ss);
  let mat = u32(m + 0.5);
  if (mat == 3u || mat == 8u) { wp += wind(wp, max(p.y, 0.0) / 6.0, 0.5 * ss.y); }
  return F.lvp * vec4f(wp, 1.0);
}

// 리넨, 눈빛 흰색, 친칠라, 아구티, 검은 갈색, 황갈색, 장밋빛 베이지, 청회색
fn furCol(look: u32) -> vec3f {
  let pal = array<vec3f, 8>(vec3f(.80,.69,.55),vec3f(.94,.92,.89),vec3f(.36,.35,.345),vec3f(.44,.206,.092),
    vec3f(.084,.063,.055),vec3f(.74,.404,.153),vec3f(.74,.504,.425),vec3f(.31,.319,.39));
  return pal[look & 7u];
}
// 부위 좌표에 고정한 털결. 얼굴은 코에서 볼로, 등은 뒤쪽으로, 귀는 끝을 향한다.
fn coatGrain(p: vec3f, mat: u32, dist: f32) -> f32 {
  if (dist > 10.0) { return 0.0; }
  var uv = vec2f(p.x, p.y - .48*p.z);
  if (mat == 14u) { uv = vec2f(p.x*(1.0 + p.z*1.6), p.y - p.z*.34); }
  if (mat == 15u) { uv = p.xy; }
  let wave = vnoise(uv*vec2f(39.0,16.0) + p.z*4.0) - .5;
  // 한 픽셀보다 가늘어지는 결은 멀어질수록 부드럽게 지운다.
  let f = uv*vec2f(82.0,26.0) + vec2f(wave*.8,p.z*10.0);
  let fine = .12*(vnoise(f)-.5)*(1.0-smoothstep(2.0,5.5,dist));
  return .14*wave*(1.0-smoothstep(4.0,10.0,dist)) + fine;
}
// 털의 로컬 좌표에 별을 고정하고, 각 별의 밝기만 서로 다른 주기로 바꾼다.
fn goldStars(p: vec3f, t: f32) -> vec3f {
  let uv = (p.xy + p.z*vec2f(.53,-.37))*11.0;
  let cell = floor(uv);
  let jitter = vec2f(hash12(cell),hash12(cell+13.7));
  let d = abs(fract(uv)-.5-(jitter-.5)*.42);
  let phase = hash12(cell+4.1);
  let pulse = .5+.5*sin(t*(3.4+2.3*jitter.x)+phase*2.0*PI);
  let star = 1.0-smoothstep(.04,.32,max(d.x,d.y)+5.0*min(d.x,d.y));
  let halo = 1.0-smoothstep(.01,.23,length(d));
  return pulse*pulse*(vec3f(8.0,6.0,3.1)*star + vec3f(1.7,.8,.12)*halo*halo);
}
@fragment fn fs(i: VO, @builtin(front_facing) ff: bool) -> @location(0) vec4f {
  let pixel = length(fwidth(i.wp));
  var n = normalize(i.n);
  if (!ff && i.mat != 6u && i.mat < 14u) { n = -n; }
  if (REALM == 2.0 && i.mat >= 30u && i.mat <= 35u) {
    return vec4f(exileLight(i32(i.mat),i.c,i.wp,n,F.player.xyz,F.cam.w,pixel),1.0);
  }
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
      if (REALM == 1.0) {
        let charred = vnoise(lp.xz*vec2f(1.8,34.)+.59*g);
        alb *= vec3f(1.5,1.41,1.48)*(.72+.55*charred);
        emit = vec3f(.095,.027,.008)*(.4+g)*(1.-n.y);
      }
      if (REALM == 0.0 && pixel < .065) {
        let uv = vec2f(lp.x+lp.z,lp.y+.32*lp.z);
        let streak = vnoise(uv*vec2f(5.0,84.0)+g*2.0);
        alb *= 1.0 + (.28*streak-.18)*(1.0-smoothstep(.012,.065,pixel));
      }
    }
    case 2u: { // 돌: 얼룩, 이끼
      let st = fbm2(lp.xz * 3.0 + lp.y * 2.3 + i.seed * 9.0, 4);
      alb *= (0.85 + 0.25 * st) * tint;
      let moss = smoothstep(0.5, 0.9, n.y + 0.4 * fbm2(i.wp.xz * 1.7, 3));
      alb = mix(alb, vec3f(0.98, 0.86, 0.62), moss * 0.25); // 금빛 먼지
      rough = 0.45;
      if (REALM == 1.0) {
        let fluting = vnoise(lp.xz*9.3 + lp.y*.23 + .34*st);
        alb = mix(i.c.rgb*(.53+.91*fluting),vec3f(.43,.37,.385)*(.61+.74*st),moss*.82)*tint;
        rough = .76;
      }
      if (REALM == 0.0 && pixel < .08) {
        let split = i.wp.xz + vec2f(.42,1.3)*i.wp.y;
        let vein = 1.0-smoothstep(.01,.051,abs(vnoise(split*2.3+st*.6)-.41));
        let fleck = vnoise(split*56.0)-.5;
        alb *= 1.0+(.29*fleck-.16*vein)*(1.0-smoothstep(.012,.08,pixel));
      }
      if (REALM == 2.0) { // 유배지 콘크리트: 거푸집 줄, 볼트 구멍, 빗물 자국, 밑동 때, 관공서 투톤 페인트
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
    case 6u, 14u, 15u, 16u: {
      let view = F.cam.xyz-i.wp;
      let grain = coatGrain(lp,i.mat,length(view));
      // 보간 오차로 이웃한 털 색 번호로 바뀌지 않도록 반올림한다.
      let base = furCol(u32(round(i.seed))) * (vec3f(1.0) + vec3f(.08,-.03,-.13)*i.c.b);
      let cream = vec3f(.94,.87,.761);
      let edge = clamp(i.c.g + grain*.41,0.0,1.0);
      alb = mix(base,cream,edge);
      if (i.mat == 15u) {
        let light = smoothstep(.04,.28,lp.y);
        let inner = mix(vec3f(.46,.136,.094),vec3f(.93,.424,.328),light);
        alb = mix(base,inner,edge);
        emit = vec3f(.12,.026,.012)*edge*max(0.0,-dot(normalize(view),F.sun.xyz));
      }
      alb *= i.c.r * (1.0+grain);
      // 천국도의 직사광에서 흰 털이 블룸에 날아가지 않도록 입사각에 따라 노출을 낮춘다.
      if (REALM < .5) { alb *= .86/(1.0 + 1.25*max(0.0,dot(n,F.sun.xyz))); }
      rough = .98; sss = .19 + .17*edge;
      if (i.glow > 0.0) {
        let rim = pow(1.0-clamp(dot(n,normalize(view)),0.0,1.0),3.0);
        emit += sqrt(alb)*vec3f(.065,.06,.055)*rim;
        emit += vec3f(1.0,.64,.22)*i.glow*(.13+1.65*rim);
        if (i.glow > .95) {
          emit += vec3f(1.0,.55,.12)*(.18+1.8*rim) + goldStars(lp,F.cam.w);
        }
      }
      // 부드러운 보조광: 유배지에서도 얼굴과 가슴의 볼륨은 읽히게 한다.
      if (REALM > .5 && REALM < 2.5) { emit += alb*(.09 + .19*max(0.0, dot(n,normalize(vec3f(-.43,.74,.52)+normalize(view))))); }
    }
    case 17u: { // 투명한 각막 아래 짙은 홍채, 하늘과 작은 광원의 반사
      let v = normalize(F.cam.xyz-i.wp);
      let radius = length(i.c.xy);
      let iris = smoothstep(.57,.71,radius)*(1.0-smoothstep(.84,1.0,radius));
      alb = mix(vec3f(.004,.002,.002),vec3f(.115,.048,.017),iris*(.78-.48*i.c.y));
      let refl = reflect(-v,n);
      let glint = clamp(dot(n,normalize(v + vec3f(-.29,.54,.09))),0.0,1.0);
      emit = vec3f(.065,.096,.14)*smoothstep(.07,.98,refl.y) + vec3f(.62,.65,.7)*pow(glint,150.0);
      rough = .17;
    }
    case 18u: { rough=.58; sss=.48; emit=alb*.106; }
    case 19u: { rough=.82; emit=alb*.21; }
    case 7u: { // 황동
      rough = 0.28;
      alb *= 0.85 + 0.2 * fbm2(lp.xz * 4.0 + lp.y, 3);
      if (REALM == 2.0) { // 유배지: 칠이 벗겨진 쇠 — 녹이 아래·이음새부터 번짐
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
      let h = f32((u32(round(i.seed)) >> 3u) & 7u) / 8.0 + 0.02;
      alb = clamp(abs(fract(h + vec3f(0.0, 0.667, 0.333)) * 6.0 - 3.0) - 1.0, vec3f(0.0), vec3f(1.0)) * 0.75 + 0.08;
      let stitch = sin(atan2(lp.x,lp.z-.25)*116.0 + sin(lp.y*291.0));
      alb *= i.c.r*(.94+.09*stitch); rough = .92; sss = .14;
    }
    case 11u: { // 흑요석: 매끈한 검은 유리
      rough = 0.12; alb *= tint;
      if (REALM == 2.0) { // 감시탑 유리: 안쪽 형광등이 비침 + 칸막이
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
    case 21u, 22u, 23u, 24u, 25u, 26u, 27u: {
      let v = normalize(F.cam.xyz-i.wp);
      let paint = lodgeSurface(i32(i.mat),alb,i.wp,n,v,pixel);
      alb = paint.rgb; rough = 1.0-paint.a;
      if (i.mat == 25u) { emit = alb; alb = vec3f(0.0); rough = 1.0; }
    }
    default: { alb *= tint; }
  }
  // 0승은 털과 목도리의 조명 반사·테두리광도 끈다. 눈은 별도 재질이다.
  let matte = i.glow == 0.0 && (i.mat == 6u || i.mat == 10u || (i.mat >= 14u && i.mat <= 16u));
  if (matte) { rough = 1.0; }
  if (REALM == 4.0) {
    if (i.mat == 25u) { return vec4f(throughGlass(emit,i.wp,normalize(F.cam.xyz-i.wp)),1.0); }
    let lit = blockLight(i32(i.mat),vec4f(alb,1.0-rough),i.wp,n,normalize(F.cam.xyz-i.wp),F.player.xyz,F.cam.w);
    return vec4f(lit+emit,1.0);
  }
  if (REALM == 3.0) {
    let paint = vec4f(alb,1.0-rough);
    let lit = lodgeLight(i32(i.mat),paint,i.wp,n,normalize(F.cam.xyz-i.wp),F.player.xyz,F.cam.w,matte);
    return vec4f(lit+emit,1.0);
  }
  var c = shade(alb, n, i.wp, rough, ao, sss, matte);
  if (i.mat == 7u || i.mat == 11u) {
    // 금속 반사: 하늘 반사
    let v = normalize(i.wp - F.cam.xyz);
    let r = reflect(v, n);
    if (REALM == 1.0) {
      // 용암 쪽으로 기운 면과 하늘 쪽 날을 구분한다. 추가 반사 패스는 없다.
      let hot = 1.-smoothstep(-.68,.12,r.y);
      let glint = exp(-abs(r.y-.22)*16.);
      let edge = pow(1.-clamp(abs(dot(n,v)),0.,1.),3.);
      let iron = vec3f(.064,.071,.13)+vec3f(.68,.73,.94)*glint+vec3f(1.31,.26,.034)*hot;
      if (i.mat == 7u) {
        c = c*.63+iron*(.28+.78*edge+.18*tint);
      } else {
        c = c*.51+iron*(.065+.44*edge);
        if (distance(i.wp.xz,vec2f(62.,-56.)) < 4.8 && abs(lp.z) < .31) {
          let ring = smoothstep(3.25,4.62,length(lp.xy));
          let smoke = fbm2(lp.xy*.57+r.xy*1.9+vec2f(0.,-.041)*F.cam.w,3);
          c += vec3f(.123,.072,.29)*smoke*smoke+vec3f(1.44,.19,.061)*ring*ring*(.17+smoke);
        }
      }
    } else {
      c = c * select(0.5, 0.85, REALM > 1.5) + alb * skyColor(r) * select(0.6, 0.25, REALM > 1.5);
    }
  }
  if (i.mat == 17u) { c = mix(alb, c, .33); }
  c += emit;
  c = applyFog(c, i.wp);
  // 다음 풀잎 패스용 마스크. 가까운 토끼의 윤곽 안에서만 풀빛을 줄인다.
  var grass = 1.0;
  if (i.mat == 6u || i.mat == 10u || (i.mat >= 14u && i.mat <= 19u)) {
    grass = smoothstep(7.0, 12.0, distance(F.cam.xyz, i.wp));
  }
  return vec4f(c, grass);
}
`;

// Independent tree pipeline: no rabbit, building or indoor material work in the layered sprays.
export const CHERRY = common => common + /* wgsl */ `
@group(1) @binding(0) var flowers: texture_2d<f32>;
@group(1) @binding(1) var flowerSampler: sampler;
struct Twig {
  @builtin(position) pos: vec4f,
  @location(0) wp: vec3f,
  @location(1) n: vec3f,
  @location(2) c: vec3f,
  @location(3) @interpolate(flat) mat: u32,
  @location(4) lp: vec3f,
};
fn turn(p: vec3f, a: f32) -> vec3f {
  return vec3f(p.x*cos(a)+p.z*sin(a),p.y,p.z*cos(a)-p.x*sin(a));
}
@vertex fn vs(@location(0) p: vec3f, @location(1) n: vec3f, @location(2) c: vec3f, @location(3) m: f32,
              @location(4) pr: vec4f, @location(5) ss: vec4f) -> Twig {
  var wp = turn(p*ss.xyz,pr.w) + pr.xyz;
  if (m == 28.0) {
    let tip = 1.0 - fract(c.y*2.0);
    let breeze = sin(F.cam.w*1.3+wp.x*.52+wp.z*.29)+.35*sin(F.cam.w*2.4+wp.z*1.23);
    wp += vec3f(.034,.009,.019)*breeze*tip*ss.y;
  }
  return Twig(F.vp*vec4f(wp,1.0),wp,turn(n/ss.xyz,pr.w),c,u32(m),p);
}
struct Silhouette {
  @builtin(position) pos: vec4f,
  @location(0) uv: vec2f,
  @location(1) @interpolate(flat) mat: u32,
};
@vertex fn vsShadow(@location(0) p: vec3f, @location(2) c: vec3f, @location(3) m: f32,
                    @location(4) pr: vec4f, @location(5) ss: vec4f) -> Silhouette {
  let wp = turn(p*ss.xyz,pr.w)+pr.xyz;
  return Silhouette(F.lvp*vec4f(wp,1.0),c.xy,u32(m));
}
@fragment fn fsShadow(i: Silhouette) {
  if (i.mat == 28u && textureSampleLevel(flowers,flowerSampler,i.uv,4.0).a < .44) { discard; }
}
@fragment fn fs(i: Twig, @builtin(front_facing) ff: bool) -> @location(0) vec4f {
  let dx = dpdx(i.c.xy); let dy = dpdy(i.c.xy);
  let pixel = length(fwidth(i.wp));
  var n = normalize(i.n);
  let sd = normalize(F.sun.xyz);
  if (i.mat == 28u) {
    let f = textureSampleGrad(flowers,flowerSampler,i.c.xy,dx,dy);
    let dist = distance(i.wp,F.cam.xyz);
    if (f.a < .42-.19*smoothstep(12.0,84.0,dist) || dist < .61) { discard; }
    if (!ff) { n = -n; }
    let l = dot(sd,n);
    let proj = F.lvp*vec4f(i.wp+sd*.12,1.0);
    let shadow = textureSampleCompareLevel(shadowMap,shadowSmp,proj.xy*vec2f(.5,-.5)+.5,proj.z-.0006);
    let trans = pow(max(dot(normalize(i.wp-F.cam.xyz),sd),0.0),5.0);
    let sun = (.28 + .77*abs(l) + .45*trans)*shadow;
    // Pink bounce from nearby petals keeps shadowed flowers luminous under the game tone curve.
    let sky = vec3f(.91,.78,.83)+vec3f(.085,.11,.145)*n.y;
    let pigment = mix(f.rgb*f.rgb,f.rgb,.36);
    let base = (pigment*vec3f(.99,.91,.92)+vec3f(.05,.09,.066)*f.r)*i.c.z;
    return vec4f(applyFog(base*(sky+SUNC*sun*F.sun.w*.68),i.wp),1.0);
  }
  let p = i.lp;
  let uv = vec2f(p.x+.71*p.z,p.y)+vec2f(.28*p.z,.11*p.x);
  let g = vnoise(uv*vec2f(9.0,2.7));
  let ridge = vnoise(uv*vec2f(36.0,4.2)+vec2f(1.63*g,0.0));
  let fine = (vnoise(uv*158.0)-.5)*(1.0-smoothstep(.008,.042,pixel));
  let crack = smoothstep(.61,.83,ridge);
  let lent = smoothstep(.68,.9,vnoise(uv*vec2f(14.0,105.0)))*g;
  var bark = mix(vec3f(.032,.016,.021),i.c,ridge*ridge+.23*g+.18*fine)*(1.0-.76*crack)+vec3f(.16,.12,.08)*lent;
  let moss = smoothstep(.5,.75,vnoise(uv*3.4)+.16*fine-.33*p.y);
  bark = mix(bark,vec3f(.071,.129,.03)*(1.0+fine),moss);
  n=normalize(n+vec3f(ridge-.5,fine,g-.5)*.53);
  return vec4f(applyFog(shade(bark,n,i.wp,.94,.56+.44*smoothstep(.0,1.4,p.y),.0,false),i.wp),1.0);
}
`;
