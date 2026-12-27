import { exileGPU } from './exile-light.js';
import { blockGPU } from './block-light.js';
import { lodgeGPU } from './lodge-shading.js';


// 인스턴스 메시. 재질: 0 무광, 1 나무, 2 돌, 3 잎, 4 기와, 5 발광, 6 털, 7 황동, 8 꽃잎, 9 나무껍질, 10 목도리, 14~19 토끼 전용, 46 붉은 양털, 47 짧은 솜털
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
  if (mat == 18u || mat == 19u || mat == 47u || (mat == 14u && p.z > .22)) {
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
fn coatGrain(p: vec3f, mat: u32, dist: f32, footprint: f32) -> f32 {
  if (dist > 10.0 || footprint > .045) { return 0.0; }
  let close = (1.-smoothstep(1.8,5.5,dist))*(1.-smoothstep(.004,.014,footprint));
  let visible = (1.-smoothstep(4.,10.,dist))*(1.-smoothstep(.018,.045,footprint));
  // 꼬인 양모 다발과 미세한 섬유. 국소 좌표를 휘어 옆면에도 결이 이어진다.
  if (mat == 46u) {
    let uv = vec2f(p.x+.63*p.z, p.y-.77*p.z);
    let twist = vec2f(vnoise(uv*21.0),vnoise(p.zy*24.0-p.x*16.0))-.5;
    // 꼬임 방향으로 굽은 골과 그 둘레의 작은 고리. 골 안은 어둡고 마루는 넓다.
    let fold = vnoise(uv*31.+twist*1.45)-.5;
    let ridge = .36-abs(fold)*2.;
    var locks = .37*fold+.29*ridge;
    if (close > 0.) {
      let curl = vnoise(uv*63.+twist*2.4+vec2f(fold,-fold)*2.6)-.5;
      let strand = vnoise(uv*vec2f(146.,94.)+twist*3.6+curl*2.7)-.5;
      locks += close*(.27*curl+.17*strand);
    }
    return locks*visible;
  }
  var uv = vec2f(p.x+.72*(p.y-.66*p.z),p.z+.48*p.y);
  if (mat == 14u || mat == 47u) {
    uv = vec2f(p.x*(1.+1.85*p.z),p.y-.54*p.z);
  }
  if (mat == 15u) { uv = vec2f(p.x*(1.16-.65*p.y),p.y); }
  let bundle = vnoise(uv*vec2f(46.,14.) + p.z*3.)-.5;
  var grain = .19*bundle;
  if (close > 0.) {
    let fibre = vnoise(uv*vec2f(154.,29.)+vec2f(bundle*1.25,p.z*8.))-.5;
    grain += close*(.24*fibre+.14*(fibre*fibre-.05));
  }
  return grain*visible;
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
    var hall = exileLight(i32(i.mat),i.c,i.wp,n,F.player.xyz,F.cam.w,pixel);
    if (F.misc.z > .7 && (i.mat <= 31u || i.mat == 35u)) {
      // 석실의 사암: 얼룩과 줄눈을 높낮이로 읽어 가운데 천장 쪽 빛에 비춘다.
      let height = .012*dot(hall,vec3f(1.0))/max(dot(i.c,vec3f(1.0)),.02);
      let carved = bump(n,i.wp,height,1.0-smoothstep(.02,.09,pixel));
      hall *= clamp(1.0+.7*dot(carved-n,normalize(vec3f(0.0,8.0,30.0)-i.wp)),.6,1.35);
    }
    return vec4f(hall,1.0);
  }
  var alb = i.c;
  var rough = 0.85;
  var sss = 0.0;
  var emit = vec3f(0.0);
  var ao = 1.0;
  var relief = 0.0; // 표면 높낮이(m)
  let lp = i.lp;
  let tint = 0.88 + 0.24 * fract(i.seed * 7.31);
  switch (i.mat) {
    case 1u: { // 나무: 결
      let g = sin(lp.y * 3.0 + vnoise(lp.xz * 6.0 + lp.y) * 6.0) * 0.5 + 0.5;
      alb *= (0.75 + 0.35 * g) * tint; rough = 0.7;
      relief = .004*g;
      if (REALM == 1.0) {
        let charred = vnoise(lp.xz*vec2f(1.8,34.)+.59*g);
        alb *= vec3f(1.5,1.41,1.48)*(.72+.55*charred);
        emit = vec3f(.095,.027,.008)*(.4+g)*(1.-n.y);
        relief += .009*charred*(1.0-smoothstep(.008,.04,pixel));
      }
      if (REALM == 0.0 && pixel < .065) {
        let uv = vec2f(lp.x+lp.z,lp.y+.32*lp.z);
        let streak = vnoise(uv*vec2f(5.0,84.0)+g*2.0);
        alb *= 1.0 + (.28*streak-.18)*(1.0-smoothstep(.012,.065,pixel));
        relief += .0024*streak*(1.0-smoothstep(.004,.016,pixel));
      }
    }
    case 2u: { // 돌: 얼룩, 이끼
      let st = fbm2(lp.xz * 3.0 + lp.y * 2.3 + i.seed * 9.0, 4);
      alb *= (0.85 + 0.25 * st) * tint;
      let moss = smoothstep(0.5, 0.9, n.y + 0.4 * fbm2(i.wp.xz * 1.7, 3));
      alb = mix(alb, vec3f(0.98, 0.86, 0.62), moss * 0.25); // 금빛 먼지
      rough = 0.45;
      relief = .022*st;
      if (REALM == 1.0) {
        let fluting = vnoise(lp.xz*9.3 + lp.y*.23 + .34*st);
        alb = mix(i.c.rgb*(.53+.91*fluting),vec3f(.43,.37,.385)*(.61+.74*st),moss*.82)*tint;
        rough = .76;
        relief = .05*st + .016*fluting*(1.0-smoothstep(.03,.12,pixel));
      }
      if (REALM == 0.0 && pixel < .08) {
        let split = i.wp.xz + vec2f(.42,1.3)*i.wp.y;
        let vein = 1.0-smoothstep(.01,.051,abs(vnoise(split*2.3+st*.6)-.41));
        let fleck = vnoise(split*56.0)-.5;
        alb *= 1.0+(.29*fleck-.16*vein)*(1.0-smoothstep(.012,.08,pixel));
        relief += (.0022*fleck-.003*vein)*(1.0-smoothstep(.005,.02,pixel));
        // 결이 드러난 자리는 덜 반들거린다.
        rough += (.16*vein+.12*st)*(1.0-smoothstep(.02,.08,pixel));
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
        relief = .03*st - (.012*board + .018*tie)*(1.0-smoothstep(.015,.06,pixel));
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
      relief = .11*rib*(1.0-smoothstep(.03,.12,pixel));
    }
    case 5u: { // 등불
      emit = i.c * 8.0 * (0.9 + 0.1 * sin(F.cam.w * 2.0 + i.seed * 6.0)); alb = i.c * 0.2;
    }
    case 6u, 14u, 15u, 16u, 46u, 47u: {
      let view = F.cam.xyz-i.wp;
      let grain = coatGrain(lp,i.mat,length(view),length(fwidth(lp)));
      let through = max(0.,-dot(n,F.sun.xyz))*(.42+.58*max(0.,-dot(normalize(view),F.sun.xyz)));
      // 보간 오차로 이웃한 털 색 번호로 바뀌지 않도록 반올림한다.
      let base = furCol(u32(round(i.seed))) * (vec3f(1.0) + vec3f(.08,-.03,-.13)*i.c.b);
      let cream = vec3f(.94,.87,.761);
      let edge = clamp(i.c.g + grain*.41,0.0,1.0);
      alb = mix(base,cream,edge);
      if (i.mat == 15u) {
        let light = smoothstep(.04,.28,lp.y);
        let inner = mix(vec3f(.46,.136,.094),vec3f(.93,.424,.328),light);
        alb = mix(base,inner,edge);
        let membrane = smoothstep(.055,.23,lp.y)*(1.-smoothstep(.058,.087,abs(lp.x)));
        emit = vec3f(.32,.066,.034)*through*membrane*(.4+.6*edge);
      }
      // Warm bounce from neighbouring locks keeps red fibres readable in blue snow shade.
      if (i.mat == 46u) {
        alb = i.c;
        let facing = clamp(dot(n,normalize(view)),0.,1.);
        let bounce = .55 + .24*n.y + .18*facing + .17*max(0.,dot(n,F.sun.xyz));
        emit = alb * vec3f(1.12,.92,.84) * bounce * (1.0+grain);
        emit += vec3f(.105,.034,.021)*pow(1.0-facing,3.)*(.5+.5*n.y);
      } else if (i.mat == 47u) {
        alb = i.c;
        // 눈밭의 푸른 그늘에서도 살구빛 솜털과 볼의 혈색을 살린다.
        emit = alb * vec3f(.42,.313,.257) * (.92+.15*n.y+.12*max(0.,dot(n,normalize(view)))+.6*grain);
        let pink = 1.-smoothstep(.37,.54,alb.g/max(.01,alb.r));
        emit += vec3f(.29,.052,.025)*through*pink;
      } else { alb *= i.c.r; }
      alb *= 1.0+grain;
      // 털 뭉치의 결을 따라 빛이 갈라지고, 안쪽 골에는 하늘빛이 덜 든다.
      relief = select(.009,.014,i.mat == 46u)*grain;
      ao = 1.0 + 1.5*min(grain,0.0);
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
      // 윗눈꺼풀의 그늘과 짙은 외곽 테 안쪽으로, 아래쪽 홍채가 반사광을 받는다.
      let uv = i.c.xy;
      let radius = length(uv);
      let pupil = length(uv*select(vec2f(1.46),vec2f(1.29,1.87),i.c.z > 1.5));
      let iris = smoothstep(.82,1.01,pupil)*(1.-smoothstep(.80,.99,radius));
      let small = smoothstep(.004,.016,pixel);
      var spokes = 0.;
      if (small < 1.) { spokes = (vnoise(uv*(19./max(.24,radius)))-.5)*(1.-small); }
      let amber = vec3f(.139,.054,.019)*(.89+.54*spokes-.65*uv.y);
      alb = mix(vec3f(.004,.002,.001),amber,iris);
      let glint = clamp(dot(n,normalize(v+vec3f(-.29,.54,.09))),0.,1.);
      let point = clamp(dot(n,normalize(v+vec3f(.23,.34,.06))),0.,1.);
      emit = vec3f(.046,.067,.099)*smoothstep(.18,.96,reflect(-v,n).y)
        + vec3f(1.,.96,.89)*mix(1.36,.65,small)*pow(glint,mix(132.,60.,small))
        + vec3f(.54,.64,.75)*(1.-small)*pow(point,420.);
      rough = .17;
    }
    case 18u: {
      rough=.52; sss=.48; emit=alb*.106;
      if (alb.r > .32) {
        let gleam = max(0.,dot(n,normalize(normalize(F.cam.xyz-i.wp)+vec3f(-.27,.45,.23))));
        emit += vec3f(.18,.092,.073)*pow(gleam,52.);
      }
    }
    case 19u: { rough=.82; emit=alb*.21; }
    case 7u: { // 황동
      rough = 0.28;
      alb *= 0.85 + 0.2 * fbm2(lp.xz * 4.0 + lp.y, 3);
      if (REALM == 2.0) { // 유배지: 칠이 벗겨진 쇠 — 녹이 아래·이음새부터 번짐
        let rn = fbm2(vec2f(i.wp.x + i.wp.z, i.wp.y) * 2.3 + i.seed * 3.0, 4);
        let rust = smoothstep(0.55, 0.75, rn + smoothstep(3.0, 0.0, i.wp.y - 2.0) * 0.2);
        alb = mix(alb, vec3f(0.3, 0.14, 0.07) * (0.7 + 0.6 * vnoise(i.wp.xz * 20.0 + i.wp.y * 9.0)), rust);
        rough = mix(0.45, 0.95, rust);
        relief = .004*rust + .012*rn;
      }
    }
    case 8u: { // 꽃잎
      sss = 1.0; rough = 0.5; alb *= tint;
    }
    case 9u: { // 나무껍질
      let bark = vnoise(vec2f(atan2(lp.z, lp.x) * 6.0, lp.y * 1.2));
      let furrow = vnoise(vec2f(atan2(lp.z, lp.x) * 17.0 + bark * 2.0, lp.y * 4.6)) - .5;
      let near = 1.0-smoothstep(.012,.05,pixel);
      alb *= (0.6 + 0.5 * bark + .3 * furrow * near) * tint; rough = 0.9;
      relief = .016*bark + .009*furrow*near;
    }
    case 10u: { // 목도리: 접속자마다 다른 색
      let h = f32((u32(round(i.seed)) >> 3u) & 7u) / 8.0 + 0.02;
      alb = clamp(abs(fract(h + vec3f(0.0, 0.667, 0.333)) * 6.0 - 3.0) - 1.0, vec3f(0.0), vec3f(1.0)) * 0.75 + 0.08;
      let stitch = sin(atan2(lp.x,lp.z-.25)*116.0 + sin(lp.y*291.0));
      alb *= i.c.r*(.94+.09*stitch); rough = .92; sss = .14;
      relief = .0008*stitch*(1.0-smoothstep(.002,.006,pixel));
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
      // 호두나무 결, 벨벳 올, 석재 표면을 색의 짙고 옅음에서 높낮이로 옮긴다.
      let tone = dot(paint.rgb,vec3f(1.0))/max(dot(alb,vec3f(1.0)),.02);
      if (i.mat == 21u) { relief = .0035*tone; }
      if (i.mat == 23u) { relief = .0045*tone; }
      alb = paint.rgb; rough = 1.0-paint.a;
      if (i.mat == 25u) { emit = alb; alb = vec3f(0.0); rough = 1.0; }
    }
    default: { alb *= tint; }
  }
  // 가벼움 단계에서는 생략한다.
  if (F.misc.z > .7) { n = bump(n, i.wp, relief, 1.0-smoothstep(.06,.2,pixel)); }
  // 0승은 털과 목도리의 조명 반사·테두리광도 끈다. 눈은 별도 재질이다.
  let matte = i.glow == 0.0 && (i.mat == 47u || i.mat == 46u || i.mat == 6u || i.mat == 10u || (i.mat >= 14u && i.mat <= 16u));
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
  if (i.mat == 47u || i.mat == 46u || i.mat == 6u || i.mat == 10u || (i.mat >= 14u && i.mat <= 19u)) {
    grass = smoothstep(7.0, 12.0, distance(F.cam.xyz, i.wp));
  }
  return vec4f(c, grass);
}
`;

// Independent tree pipeline: no rabbit, building or indoor material work in the layered sprays.
// 재질 28은 잔가지 카드(c = uv, 안쪽 그늘), 29는 벚나무 껍질, 30은 침엽수 껍질(c = 둘레, 길이 m, 무늬 칸 수).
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
  @location(5) @interpolate(flat) seed: f32,
};
fn turn(p: vec3f, a: f32) -> vec3f {
  return vec3f(p.x*cos(a)+p.z*sin(a),p.y,p.z*cos(a)-p.x*sin(a));
}
// 줄기는 천천히 휘고, 가지가 따라 흔들리고, 잔가지 끝이 가장 빨리 떨린다.
fn sway(wp: vec3f, h: f32, tip: f32) -> vec3f {
  let t = F.cam.w; let q = wp.x*.11+wp.z*.07;
  let gust = .55+.45*sin(t*.37+q*.6);
  let trunk = sin(t*.9+q)*.0011*h*h;
  let limb = sin(t*1.7+wp.x*.6+wp.y*.5+wp.z*.43)*.0042*h;
  let leaf = (sin(t*3.7+wp.x*2.3+wp.y*1.7)+.5*sin(t*6.1+wp.z*3.9))*.02*tip;
  return vec3f(.86,.0,.51)*(trunk+limb)*gust+vec3f(.6,.55,-.58)*leaf*gust;
}
fn plant(p: vec3f, c: vec3f, m: f32, pr: vec4f, ss: vec4f) -> vec3f {
  let wp = turn(p*ss.xyz,pr.w)+pr.xyz;
  return wp+sway(wp,max(p.y,0.0)*ss.y,select(0.0,1.0-fract(c.y*4.0),m == 28.0));
}
@vertex fn vs(@location(0) p: vec3f, @location(1) n: vec3f, @location(2) c: vec3f, @location(3) m: f32,
              @location(4) pr: vec4f, @location(5) ss: vec4f) -> Twig {
  let wp = plant(p,c,m,pr,ss);
  return Twig(F.vp*vec4f(wp,1.0),wp,turn(n/ss.xyz,pr.w),c,u32(m),p,ss.w);
}
struct Silhouette {
  @builtin(position) pos: vec4f,
  @location(0) uv: vec2f,
  @location(1) @interpolate(flat) mat: u32,
};
@vertex fn vsShadow(@location(0) p: vec3f, @location(2) c: vec3f, @location(3) m: f32,
                    @location(4) pr: vec4f, @location(5) ss: vec4f) -> Silhouette {
  return Silhouette(F.lvp*vec4f(plant(p,c,m,pr,ss),1.0),c.xy,u32(m));
}
@fragment fn fsShadow(i: Silhouette) {
  if (i.mat == 28u && textureSampleLevel(flowers,flowerSampler,i.uv,3.0).a < .42) { discard; }
}
// 둘레 방향으로 이음매 없이 되풀이되는 잡음
fn ring(p: vec2f, period: f32) -> f32 {
  let i = floor(p); let f = fract(p); let u = f*f*(3.0-2.0*f);
  let x0 = i.x-period*floor(i.x/period); let x1 = i.x+1.0-period*floor((i.x+1.0)/period);
  return mix(mix(hash12(vec2f(x0,i.y)),hash12(vec2f(x1,i.y)),u.x),
             mix(hash12(vec2f(x0,i.y+1.0)),hash12(vec2f(x1,i.y+1.0)),u.x),u.y);
}
struct Lit { @location(0) c: vec4f, @builtin(sample_mask) mask: u32 };
@fragment fn fs(i: Twig) -> Lit {
  let f = textureSampleGrad(flowers,flowerSampler,i.c.xy,dpdx(i.c.xy)*.75,dpdy(i.c.xy)*.75);
  let edge = max(fwidth(f.a),.02);
  let face = normalize(cross(dpdx(i.wp),dpdy(i.wp))+vec3f(0.0,1e-9,0.0));
  let sd = normalize(F.sun.xyz);
  let toEye = F.cam.xyz-i.wp; let dist = length(toEye); let v = toEye/dist;
  var n = normalize(i.n);
  // 잎 가장자리를 화소 네 조각으로 나눠 덮어, 톱니와 반짝임 없이 얇은 윤곽을 남긴다.
  let cover = clamp((f.a-.4)/edge+.5,0.0,1.0)*smoothstep(.6,1.5,dist);
  let k = u32(round(cover*4.0));
  if (k == 0u) { discard; }
  let bits = array<u32,5>(0u,1u,9u,11u,15u);
  let green = i.c.y > .75 || (i.c.y > .5 && i.c.x > .5);
  n = normalize(n+face*select(-.42,.42,dot(face,n) > 0.0));
  let ndl = dot(n,sd);
  let shadow = petalShadow(i.wp);
  let deep = clamp(i.c.z,0.0,1.1);
  // 해를 마주 볼 때 얇은 꽃잎과 잎을 뚫고 나오는 빛
  let glow = pow(max(dot(-v,sd),0.0),4.0);
  var base = mix(f.rgb*f.rgb,f.rgb,select(.55,.05,green));
  let own = fract(i.seed*7.31);
  if (green) { base *= mix(vec3f(.82,.96,1.12),vec3f(1.22,1.04,.78),own); }
  else { base *= mix(vec3f(1.0,.92,.95),vec3f(1.02,1.0,.99),own); }
  let direct = (clamp((ndl+.3)/1.3,0.0,1.0)*.95+(.16+.95*glow)*max(.25,-ndl+.35))*shadow*(.42+.58*deep);
  let through = select(vec3f(1.05,.88,.92),vec3f(1.1,1.15,.55),green);
  let up = .5+.5*n.y;
  let sky = mix(vec3f(.34,.30,.27),vec3f(.68,.74,.90),up)*select(vec3f(1.10,1.0,.97),vec3f(.92,1.0,.86),green)*(.14+.86*deep*deep);
  // 서로 비추는 꽃잎은 그늘에서도 분홍빛을 머금는다.
  let bounce = select(vec3f(.31,.24,.235),vec3f(.05,.085,.02),green)*(.4+.6*deep);
  var c = base*(sky+bounce+SUNC*F.sun.w*.92*direct*mix(vec3f(1.0),through,glow));
  let h = normalize(sd+v);
  c += SUNC*F.sun.w*pow(max(dot(n,h),0.0),22.0)*.035*shadow*deep*select(.35,1.0,green);
  return Lit(vec4f(applyFog(c,i.wp),1.0),bits[k]);
}
// 껍질은 구멍이 없어 따로 그린다. 먼저 깊이를 채우면 뒤에 가려진 꽃잎을 계산하지 않는다.
@fragment fn fsWood(i: Twig) -> @location(0) vec4f {
  let pixel = length(fwidth(i.wp));
  var n = normalize(i.n);
  let cells = max(3.0,round(i.c.z)); let x = i.c.x*cells; let y = i.c.y;
  let near = 1.0-smoothstep(.006,.03,pixel);
  let old = smoothstep(4.0,9.0,cells);
  var bark: vec3f; var height: f32; var ao: f32;
  let broad = ring(vec2f(x,y*2.3),cells);
  let fine = ring(vec2f(x*7.0,y*62.0),cells*7.0)-.5;
  if (i.mat == 29u) {
    // 벚나무: 매끈한 적갈색 바탕에 가로로 터진 껍질눈, 밑동은 세로로 갈라진다
    let row = ring(vec2f(x*1.5+broad,y*46.0),cells*1.5);
    let lent = smoothstep(.62,.80,row)*smoothstep(.34,.6,ring(vec2f(x*2.0,y*7.0),cells*2.0));
    let split = abs(ring(vec2f(x*1.5+1.4*broad,y*2.1),cells*1.5)-.5)*2.0;
    let crack = (1.0-smoothstep(.02,.24,split))*old*(1.0-smoothstep(1.2,3.4,i.lp.y));
    let peel = smoothstep(.45,.5,fract(y*3.1+broad*1.6))*.5;
    bark = mix(vec3f(.075,.043,.040),vec3f(.185,.128,.118),broad*.75+peel*.4+fine*.4*near);
    bark = mix(bark,vec3f(.33,.235,.18),lent*.62*near);
    bark *= 1.0-.8*crack;
    height = .010*broad+.006*lent-.026*crack+.003*peel+.0035*fine;
    ao = 1.0-.55*crack;
  } else {
    // 침엽수: 깊은 세로 골 사이로 겹쳐 붙은 비늘 껍질
    let warp = ring(vec2f(x*.5+3.0,y*3.0),max(2.0,cells*.5));
    let split = abs(ring(vec2f(x*1.5+1.6*warp,y*4.4),cells*1.5)-.5)*2.0;
    let groove = 1.0-smoothstep(.03,.34,split);
    let scale = ring(vec2f(x*3.0,y*13.0),cells*3.0);
    bark = mix(vec3f(.105,.070,.052),vec3f(.27,.165,.108),scale*.7+broad*.3+fine*.3*near)*(1.0-.78*groove);
    height = .009*scale-.024*groove+.003*fine;
    ao = 1.0-.5*groove;
  }
  // 이끼는 밑동과 하늘을 보는 면에 낀다.
  let patchy = vnoise(i.lp.xz*5.0+i.lp.y*3.1)+.5*fine;
  let moss = smoothstep(.62,.92,patchy+.42*n.y+.34*exp(-max(i.lp.y,0.0)*1.5)-.12)*old;
  bark = mix(bark,mix(vec3f(.045,.075,.018),vec3f(.13,.17,.045),.5+fine),moss*.85);
  height += .008*moss*(.6+fine);
  n = bump(n,i.wp,height*(.35+.65*old),near);
  bark *= .82+.36*fract(i.seed*5.17);
  let shade0 = (.34+.66*smoothstep(-.1,1.1,i.lp.y))*mix(1.0,.62,smoothstep(2.4,5.0,i.lp.y))*ao;
  return vec4f(applyFog(shade(bark,n,i.wp,.86,shade0,.0,false),i.wp),1.0);
}
`;
