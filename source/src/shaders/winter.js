// 연말 겨울 천국도. 원래 셰이더는 그대로 두고, 겨울일 때만 문장을 갈아 끼운다.
// 갈아 끼울 자리를 찾지 못하면 바로 오류를 내서, 원본이 바뀌었을 때 조용히 깨지지 않게 한다.
import { BASE, HEAVEN } from './common.js';

export function swap(code, from, to) {
  if (!code.includes(from)) throw Error('겨울 셰이더가 바꿀 문장을 찾지 못했습니다: ' + from.slice(0, 60));
  return code.replace(from, () => to);
}
// 함수 하나를 통째로 바꾼다. head는 함수 첫 줄의 앞부분.
export function refn(code, head, next) {
  const a = code.indexOf(head), b = code.indexOf('\n}\n', a);
  if (a < 0 || b < 0) throw Error('겨울 셰이더가 바꿀 함수를 찾지 못했습니다: ' + head);
  return code.slice(0, a) + next.trim() + '\n' + code.slice(b + 3);
}

// 이름은 기존 호출부와 호환한다. 늦은 오전의 햇빛 [x, y, z, 세기].
const l = Math.hypot(-.42, .36, -.83);
export const MOONLIGHT = [-.42 / l, .36 / l, -.83 / l, 3.5];
// 트리 불빛이 켜진 정도(0~1)는 쓰이지 않던 F.misc.x 자리에 담는다.
const LIGHT = /* wgsl */ `
// 가운데 트리의 불빛. 전구마다 계산하지 않고, 빛나는 기둥 하나로 어림한다.
fn treeGlow(wp: vec3f, n: vec3f) -> vec3f {
  let to = vec3f(-wp.x, clamp(wp.y + 1.5, 4.0, 19.0) - wp.y, -wp.z);
  let d2 = dot(to, to);
  let face = clamp(dot(n, to) / sqrt(d2 + .01) * .62 + .38, 0.0, 1.0);
  return vec3f(1.0,.53,.19) * F.misc.x * face * 26.0 / (d2 + 34.0);
}
`;

const AIR = /* wgsl */ `
fn horizonAir(d: vec3f) -> vec3f {
  let sd = normalize(F.sun.xyz);
  let way = normalize(d.xz + vec2f(1e-5));
  let side = dot(way, normalize(sd.xz)) * .5 + .5;
  return mix(vec3f(.67,1.04,1.56), vec3f(1.52,1.61,1.72), side * side);
}
`;

const SKY = /* wgsl */ `
// 기존 이름을 유지하되, 구름바다와 같은 무늬로 볕을 받는 조각구름 한 겹만 그린다.
fn aurora(d: vec3f, sky: vec3f) -> vec3f {
  if (d.y < .05) { return sky; }
  let r = 1.0 / (.13 + d.y);
  let uv = d.xz * (.155 * r) + F.cam.w * vec2f(.0011,.0004);
  let lod = cloudLod(.155 * r * sqrt(r));
  let a = cloudAt(uv, lod);
  let body = a.r * .70 + a.b * .36 + (a.g - .5) * .18;
  let cover = smoothstep(.65,.81,body) * smoothstep(.05,.27,d.y);
  if (cover <= 0.0) { return sky; }
  let b = cloudAt(uv + normalize(F.sun.xz) * .022, lod);
  let lit = saturate(.82 + (a.r-b.r)*2.1 + (a.b-b.b) - .42*smoothstep(.61,.96,body));
  return mix(sky, mix(vec3f(.62,.95,1.45),vec3f(2.45,2.35,2.16),lit), cover);
}
fn skyAbove(d: vec3f) -> vec3f {
  let h = max(d.y, 0.0);
  let mu = max(dot(d, normalize(F.sun.xyz)), 0.0);
  let air = horizonAir(d);
  var c = mix(air, vec3f(.19,.58,1.42), 1.0 - exp(-h * 10.0));
  c = aurora(d, mix(c,vec3f(.045,.26,.92),smoothstep(.04,.87,h)));
  if (h < .24) {
    let az = atan2(d.z, d.x) / 6.2831853;
    let bank = tower(az, h, 4.0, .21, .103, cloudLod(.65));
    let cloud = towerColor(bank, pow(mu,6.0), .20, air);
    c = mix(c, cloud, bank.x * smoothstep(.0,.045,h));
  }
  // 따뜻한 해무리와 또렷한 태양. 구름에도 둥근 가장자리가 남는다.
  return c + SUNC * (.23*pow(mu,9.0) + 1.65*pow(mu,145.0) + 24.0*smoothstep(.9991,.99939,mu));
}
`;

const FOG = /* wgsl */ `
fn applyFog(col: vec3f, wp: vec3f) -> vec3f {
  let v = wp - F.cam.xyz;
  let dist = length(v);
  let d = v / max(dist, .001);
  let rim = pow(max(dot(d,normalize(F.sun.xyz)),0.0), 5.0);
  let haze = mix(vec3f(.55,.88,1.40), vec3f(1.46,1.51,1.62), rim);
  let mist = 1.0 - exp(-.0012 * dist - .0040 * max(dist - 18.0, 0.0) - .05 * max(-1.4 - wp.y, 0.0) * smoothstep(9.0, 27.0, dist));
  return mix(mix(col, haze, mist), vec3f(1.23,1.54,1.86), 1.0 - smoothstep(CLOUD_Y - 2.0, CLOUD_Y + 8.0, wp.y));
}
`;

const SHADE = LIGHT + /* wgsl */ `
fn shade(albedo: vec3f, n: vec3f, wp: vec3f, rough: f32, ao: f32, sss: f32, matte: bool) -> vec3f {
  let sd = normalize(F.sun.xyz);
  let v = normalize(F.cam.xyz - wp);
  let ndl = dot(n, sd);
  let sh = shadowAt(wp, n);
  let diff = max(ndl, 0.0);
  let wrap = max((ndl + .5) / 1.5, 0.0) * sss;
  let sunlight = SUNC * F.sun.w;
  let trans = sss * pow(max(dot(-v, sd), 0.0), 4.0) * .8;
  var c = albedo * sunlight * (diff + wrap * .30 + trans) * sh;
  if (!matte) {
    let h = normalize(sd + v);
    let power = mix(160.0, 6.0, rough);
    let fres = .04 + .96 * pow(1.0 - max(dot(h, v), 0.0), 5.0);
    c += sunlight * fres * pow(max(dot(n, h), 0.0), power) * (power + 8.0) / 25.0 * (1.0 - rough * .85) * sh * diff;
  }
  // 푸른 오전 하늘빛과, 눈밭에서 다시 올라오는 빛
  let up = .5 + .5 * n.y;
  c += albedo * (vec3f(.33,.54,.91) * up * up + vec3f(.21,.24,.30) * (1.0 - .5 * abs(n.y)) + vec3f(.32,.31,.29) * (1.0 - up)) * ao;
  c += albedo * treeGlow(wp, n) * (.35 + .65 * ao);
  let rim = select(pow(1.0 - max(dot(n, v), 0.0), 4.0), 0.0, matte) * max(dot(-v, sd) * .5 + .5, 0.0);
  c += vec3f(.42,.58,.92) * rim * .20 * ao;
  let gloss = (1.0 - rough) * (1.0 - rough);
  if (gloss > .01) {
    let r = reflect(-v, n);
    let env = mix(vec3f(1.32,1.45,1.61), vec3f(.19,.56,1.26), smoothstep(-.1, .5, r.y)) + treeGlow(wp, r) * 1.5;
    c += env * (.03 + .45 * pow(1.0 - max(dot(n, v), 0.0), 5.0)) * gloss * ao;
  }
  return c;
}
// 눈 알갱이가 시선과 햇빛에 따라 하나씩 반짝인다. 가까이에서만 계산한다.
fn sparkle(p: vec2f, wp: vec3f, pixel: f32) -> f32 {
  if (pixel > .022 || F.misc.z < .7) { return 0.0; }
  let cell = floor(p * 46.0);
  let h = hash12(cell);
  if (h < .955) { return 0.0; }
  let v = normalize(F.cam.xyz - wp);
  let turn = fract(hash12(cell + 7.3) * 9.0 + dot(v, vec3f(3.1, 4.7, 2.3)) * 2.6);
  let d = length(fract(p * 46.0) - .5);
  return pow(max(1.0 - abs(turn - .5) * 2.0, 0.0), 14.0) * smoothstep(.5, .05, d) * (1.0 - smoothstep(.008, .022, pixel));
}
`;

function winterCommon() {
  let c = HEAVEN;
  c = swap(c, 'const SUNC = vec3f(1.0, 0.80, 0.56);', 'const SUNC = vec3f(1.0,.88,.65);');
  c = refn(c, 'fn horizonAir(', AIR);
  c = refn(c, 'fn skyAbove(', SKY);
  c = refn(c, 'fn applyFog(', FOG);
  c = refn(c, 'fn shade(', SHADE);
  // 구름바다의 푸른 골과 햇빛을 받은 흰 능선
  c = swap(c, 'mix(vec3f(.40,.41,.66), vec3f(1.46,1.17,.93), t.y * t.y * (3.0 - 2.0 * t.y))', 'mix(vec3f(.55,.84,1.36), vec3f(2.67,2.50,2.22), t.y * t.y * (3.0 - 2.0 * t.y))');
  c = swap(c, 'vec3f(.92,.66,.70)', 'vec3f(1.16,1.53,1.87)');
  c = swap(c, 'c += SUNC * sunward * (1.0 - t.z) * 1.5;', 'c += SUNC * sunward * (1.0 - t.z) * .45;');
  c = swap(c, 'mix(vec3f(.36,.36,.62), vec3f(1.36,1.09,.90), light * light * (3.0 - 2.0 * light))', 'mix(vec3f(.57,.89,1.41), vec3f(2.62,2.49,2.25), light * light * (3.0 - 2.0 * light))');
  c = swap(c, 'vec3f(.98,.70,.76)', 'vec3f(1.15,1.50,1.85)');
  c = swap(c, 'vec3f(.25,.29,.56)', 'vec3f(.30,.55,1.06)');
  c = swap(c, '* (.16 + .55 * light);', '* (.06 + .30 * light);');
  return c;
}
export const winterCommonCode = () => swap(BASE, '  // 회전된 포아송 디스크 PCF', `  if (F.misc.z < .95) {
    let lp = F.lvp * vec4f(wp + n * .08 + sd * .05, 1.0);
    let uv = lp.xy * vec2f(.5, -.5) + .5;
    if (any(uv < vec2f(0.0)) || any(uv > vec2f(1.0)) || lp.z > 1.0) { return 1.0; }
    return textureSampleCompareLevel(shadowMap, shadowSmp, uv, lp.z - .0006);
  }`) + winterCommon();

// 눈 덮인 땅. 절벽은 어두운 바위와 층마다 쌓인 눈, 길은 다져진 눈, 광장은 눈 사이로 드러난 돌.
// m.w는 양수일 때 접지 음영, 음수일 때 미리 구운 불빛이다.
export const winterAlb = () => /* wgsl */ `
fn terrainAlbedo(wp: vec3f, n: vec3f, m: vec4f, nOut: ptr<function, vec3f>, roughOut: ptr<function, f32>) -> vec3f {
  let p = wp.xz;
  let pixel = length(fwidth(p));
  let close = 1.0 - smoothstep(.03, .12, pixel);
  let wide = vnoise(p * .11);
  let wind = vec2f(dot(p,vec2f(.64,.77)), dot(p,vec2f(.77,-.64)));
  let drift = vnoise(wind * vec2f(.24,.55) + wide * 2.0);
  let lump = vnoise(p * 1.9 + drift);
  var fine = .5;
  if (close > 0.0) { fine += (vnoise(p * 13.0) - .5) * close; }
  *roughOut = .82;
  // 바람이 쓸고 간 잔물결 결은 넓은 눈밭에서만
  let comb = sin(wind.y * 3.1 + drift * 7.0 + lump * 2.0) * smoothstep(.45, .75, wide);
  let ridge = smoothstep(.24,.78,drift + .12*(lump-.5));
  var high = .13 * ridge + .031 * lump + .017 * comb + .005 * fine;
  var c = mix(vec3f(.66,.76,.91), vec3f(1.0,.98,.91), .12 + .64 * ridge + .21 * lump);
  // 발길에 다져진 길: 결이 거칠고 군데군데 언 흙과 자갈이 비친다.
  let path = smoothstep(.20, .80, m.x + .40 * (lump - .5)) * (1.0 - m.y);
  if (path > 0.0) {
    let trod = vnoise(p * 3.7 + 9.0);
    let bare = smoothstep(.60, .80, .55 * trod + .45 * vnoise(p * 1.1 + 4.0)) * smoothstep(.45, .95, path);
    let packed = mix(vec3f(.52,.585,.70), vec3f(.74,.79,.88), trod);
    let earth = mix(vec3f(.105,.085,.080), vec3f(.27,.235,.215), fine);
    c = mix(c, mix(packed, earth, bare * .80), path);
    high = mix(high, .030 * trod + .014 * fine - .022 * bare, path);
    *roughOut = mix(.82, .62, path * (1.0 - bare));
  }
  // 길섶에는 치운 눈이 두둑하게 쌓인다.
  let shoulder = m.x + .12*(lump-.5);
  let bank = smoothstep(.05,.32,shoulder)*(1.0-smoothstep(.32,.64,shoulder))*(1.0-m.y);
  high += (.095+.10*ridge)*bank;
  c = mix(c,vec3f(.97,.98,1.0),bank*.63);
  if (m.y > 0.0) {
    let hc = hexCell(p / 1.15);
    let r = length(p);
    let grout = smoothstep(.03, .07, hc.z);
    var stone = mix(vec3f(.20,.22,.27), vec3f(.38,.41,.48), hc.w * .6 + .4 * lump);
    var ring = 0.0;
    for (var i = 0; i < 5; i++) { ring = max(ring, smoothstep(.16, .06, abs(r - array<f32,5>(3.,5.,8.,13.,21.)[i] + .4))); }
    stone = mix(stone, vec3f(.52,.33,.12), ring * .8);
    // 사람이 자주 다니는 자리는 돌이 드러나고, 나머지는 얇은 눈에 덮인다.
    let sweep = vnoise(p * .31 + 5.0) * .65 + vnoise(p * 1.15) * .35;
    let bare = smoothstep(.47, .60, sweep + .10 * (hc.w - .5)) * smoothstep(5.0, 7.5, r);
    let dust = 1.0 - bare * grout * (.80 + .2 * fine);
    let tile = mix(stone, mix(vec3f(.72,.76,.82), vec3f(.97,.94,.86), lump), dust);
    c = mix(c, tile, m.y);
    high = mix(high, .045 * dust + .012 * grout * bare + .016 * lump * dust + .005 * fine * dust, m.y);
    *roughOut = mix(*roughOut, mix(.24 + .20 * fine, .80, dust), m.y);
  }
  let cliff = smoothstep(.25, .45, 1.0 - n.y + .16 * (lump - .3));
  if (cliff > 0.0) {
    let face = p + wp.y * vec2f(.38,-.81);
    let block = vnoise(face * .81 + drift);
    let bed = wp.y * .78 + drift * .62 + block * .26;
    let shelf = fract(bed);
    let grain = vnoise(face * 3.6);
    var rock = mix(vec3f(.090,.100,.135), vec3f(.27,.275,.32), block) * (.70 + .6 * grain);
    // 바위 턱마다 눈이 얹히고, 턱 밑으로 고드름이 자란다.
    let cap = smoothstep(.62, .90, shelf + .25 * (grain - .5)) * smoothstep(-13.0, -4.0, wp.y);
    let drip = smoothstep(.60, .85, vnoise(vec2f(dot(p, vec2f(.7,.7)) * 5.0, wp.y * .35))) * (1.0 - shelf);
    rock = mix(rock, vec3f(.26,.40,.58), drip * .55);
    rock = mix(rock, vec3f(.78,.84,.95), max(cap, smoothstep(.55,.80,n.y + .3 * (grain - .5))));
    c = mix(c, rock, cliff);
    high = mix(high, .28 * block + .09 * grain + .10 * cap, cliff);
  }
  *nOut = bump(n, wp, high, 1.0 - smoothstep(.12, .5, pixel));
  // 물가의 눈은 젖어 어둡다.
  c = mix(c, vec3f(.30,.38,.50), m.z * smoothstep(.55, -.25, wp.y) * .7);
  return c * (1.0 - .10 * max(m.w,0.0));
}
fn terrainEmit(wp: vec3f, n: vec3f, m: vec4f) -> vec3f {
  let p = wp.xz;
  let warm = max(0.0, -m.w);
  var c = vec3f(1.0,.47,.15) * min(warm, 1.3) * .40 * (1.0 - smoothstep(.3,.7,1.0 - n.y));
  let s = sparkle(p, wp, length(fwidth(p)));
  c += s * (vec3f(1.5,1.9,2.6) + treeGlow(wp, n) * 9.0) * (1.0 - m.x * .6);
  return c;
}
`;

// 벚나무는 서리꽃 핀 눈나무로, 침엽수와 덤불은 눈을 얹은 모습으로. 씨앗 9는 가운데 큰 트리.
function cherry(c) {
  // 보통 이하의 큰 트리: 겹친 잎마다 그림자 맵과 안개를 읽지 않고 잎 깊이로 음영을 낸다.
  c = swap(c, '  let shadow = petalShadow(i.wp);', /* wgsl */ `  let needle = green && i.c.y < .75;
  let grand = i.seed > 8.5;
  // 솔잎 아틀라스의 파란 채널은 눈의 단면. 처진 잎은 바늘이 드러나고 위쪽은 눈이 이어진다.
  let snowLoad = clamp(n.y*.62+.32*i.c.z+.12*f.g,0.0,1.0);
  let powder = smoothstep(.16,.78,f.b + .28*snowLoad - select(.02,.18,grand)) * (.38+.62*snowLoad);
  let evergreen = vec3f(f.r*f.r*.49,f.g*f.g*.89,f.g*.235);
  let crest = mix(vec3f(.49,.62,.78),vec3f(.98,.98,.95),f.b);
  if (grand && F.misc.z < .95) {
    let depth = clamp(i.c.z, .0, 1.0);
    let albedo = mix(evergreen,crest,powder);
    let sunlight = vec3f(.39,.61,.92) + vec3f(2.6,2.26,1.71)*max(.0,ndl)*depth;
    let bulb = vec3f(1.0,.52,.20)*F.misc.x*(.18+.54*f.g)*(1.2-.5*depth);
    let c = albedo*(sunlight+bulb)*(.34+.66*depth);
    return Lit(vec4f(mix(c,vec3f(.72,1.04,1.48),smoothstep(25.0,195.0,dist)),1.0),bits[k]);
  }
  let shadow = petalShadow(i.wp);`);
  c = swap(c, '  let own = fract(i.seed*7.31);', /* wgsl */ `  let own = fract(i.seed*7.31);
  let tone = dot(f.rgb,vec3f(.33));`);
  c = swap(c, '  if (green) { base *= mix(vec3f(.82,.96,1.12),vec3f(1.22,1.04,.78),own); }\n  else { base *= mix(vec3f(1.0,.92,.95),vec3f(1.02,1.0,.99),own); }', /* wgsl */ `
  var laden = 1.0;
  if (needle) {
    laden = powder;
    base = mix(evergreen,crest,laden);
  } else if (green) {
    let grit = vnoise(i.lp.xz*7.0+i.lp.y*5.0);
    let tip = 1.0-fract(i.c.y*4.0);
    base *= vec3f(.72,.80,.92);
    laden = .95*smoothstep(.46,.98,.46*n.y+.40*grit+.28*tip+.22*clamp(i.c.z,0.0,1.0));
    // 열매는 눈 사이로 붉게 남긴다.
    let berry = smoothstep(.10,.28,f.r-max(f.g,f.b));
    laden *= 1.0-berry; base = mix(base,vec3f(.72,.035,.030),berry);
    base = mix(base,vec3f(.80,.87,.97)*(.72+.42*tone),laden);
  } else {
    // 꽃잎 그림의 결만 남기고 얼음 결정의 흰빛으로 바꾼다.
    base = mix(vec3f(.60,.71,.89),vec3f(.95,.975,1.0),smoothstep(.45,.95,tone))*(.86+.2*own);
  }`);
  c = swap(c, 'let through = select(vec3f(1.05,.88,.92),vec3f(1.1,1.15,.55),green);', 'let through = mix(vec3f(.95,1.0,1.05),vec3f(1.0),laden);');
  c = swap(c, 'let sky = mix(vec3f(.34,.30,.27),vec3f(.68,.74,.90),up)*select(vec3f(1.10,1.0,.97),vec3f(.92,1.0,.86),green)*(.14+.86*deep*deep);', 'let sky = mix(vec3f(.29,.33,.41),vec3f(.45,.68,1.05),up)*(.16+.84*deep*deep);');
  c = swap(c, 'let bounce = select(vec3f(.31,.24,.235),vec3f(.05,.085,.02),green)*(.4+.6*deep);', /* wgsl */ `var bounce = vec3f(.16,.19,.24)*(.4+.6*deep)+treeGlow(i.wp,n)*.8;
  if (grand) {
    // 큰 트리의 잎은 바로 곁 전구가 비춘다. 안쪽에서 바깥으로 새어 나오는 금빛.
    let spot = vnoise(i.lp.xz * 1.5 + i.lp.y * vec2f(.71,1.7));
    bounce = vec3f(.045,.062,.10)+vec3f(1.0,.50,.16)*F.misc.x*(.16+1.05*spot*spot*spot)*(1.15-.55*deep);
  }`);
  c = swap(c, 'pow(max(dot(n,h),0.0),22.0)*.035*', 'pow(max(dot(n,h),0.0),22.0)*(.035+.06*laden)*');
  // 눈앞의 가지는 일찍부터 옅어져 화면을 막지 않는다.
  c = swap(c, 'smoothstep(.6,1.5,dist)', 'smoothstep(.8,2.6,dist)');
  // 금줄·장식과 가지가 어긋나지 않게 대형 트리의 줄기는 바람을 덜 탄다. 그림자도 같은 변형.
  c = swap(c, 'return wp+sway(wp,', 'return wp+select(1.0,.23,ss.w>8.5)*sway(wp,');
  // 껍질: 이끼 대신 바람 받은 쪽에 붙은 눈
  c = swap(c, 'bark = mix(bark,mix(vec3f(.045,.075,.018),vec3f(.13,.17,.045),.5+fine),moss*.85);', /* wgsl */ `let rime = clamp(moss*.6+smoothstep(.25,.85,n.y+.55*patchy-.1)+smoothstep(.55,.9,dot(n,vec3f(-.72,.1,.68))+.5*patchy-.2),0.0,1.0);
  bark = mix(bark*vec3f(.80,.86,1.0),vec3f(.78,.85,.96),rime*.92);`);
  return c;
}

function object(c) {
  c = swap(c, '  var wp = place(faceMotion(p,mat,look), pr, ss);', `  var wp = place(faceMotion(p,mat,look), pr, ss);
  if (mat == 37u && length(pr.xz) > 5.0) {
    wp.x += .042*sin(F.cam.w*2.1+pr.z+p.y*3.0)*(1.0-smoothstep(.72,1.55,p.y));
  }`);
  c = swap(c, '  // 가벼움 단계에서는 생략한다.', /* wgsl */ `  // 하늘을 보는 면에 쌓인 눈. 지붕은 두껍게, 난간과 기단은 얇게.
  let plainMat = i.mat <= 4u || i.mat == 7u || i.mat == 11u || (i.mat >= 21u && i.mat <= 24u);
  let porch = i.wp.x > -65.5 && i.wp.x < -56.5 && i.wp.z < -108.6 && i.wp.y < 9.0;
  let burrow = abs(i.wp.x) < 2.35 && i.wp.z > 74.6 && i.wp.y < 5.2;
  if (plainMat && !porch && !burrow) {
    let bed = vnoise(i.wp.xz*2.7+i.wp.y*.6);
    let lie = smoothstep(.40,.66,n.y+.22*(bed-.5)-select(0.0,.10,i.mat == 0u || i.mat == 7u));
    alb = mix(alb*vec3f(.62,.64,.72),mix(vec3f(.76,.80,.86),vec3f(.98,.96,.88),bed),lie);
    rough = mix(rough,.84,lie); relief = mix(relief,.030*bed,lie); emit *= 1.0-lie;
    if (lie > .5) { emit += sparkle(i.wp.xz,i.wp,pixel)*vec3f(1.5,1.9,2.6); }
  }
  // 가벼움 단계에서는 생략한다.`);
  c = swap(c, '    default: { alb *= tint; }', /* wgsl */ `    case 36u: { rough = .16; }
    case 37u: { // 천: 올이 보이고 가장자리가 부드럽게 빛난다
      let weave = sin((lp.x+lp.z)*190.0)*sin(lp.y*190.0)*(1.0-smoothstep(.002,.008,pixel));
      alb *= .92+.16*weave; rough = .78; sss = .25;
    }
    case 38u: { // 뭉친 눈
      let packed = vnoise(lp.xz*9.0+lp.y*vec2f(7.0,-6.0));
      alb *= mix(vec3f(.82,.87,.95),vec3f(1.06,1.03,1.0),packed);
      rough = .90; sss = .48; relief = .010*packed;
      if (i.c.g > .56) { emit = sparkle(lp.xz+lp.y*.7,i.wp,pixel)*vec3f(1.5,1.9,2.6); }
    }
    case 39u: { emit = vec3f(5.2,3.3,1.15)*(.025+.975*smoothstep(.91,1.0,F.misc.x))*(.80+.35*abs(n.y+n.x*.5)); alb = vec3f(.3,.2,.08); }
    default: { alb *= tint; }`);
  c = swap(c, '  if (i.mat == 17u) { c = mix(alb, c, .33); }', /* wgsl */ `  if (i.mat == 36u) {
    // 유리공과 얼음: 낮 하늘과 이웃 전구가 비친다. 하늘을 다시 계산하지 않는 어림 반사.
    let v = normalize(i.wp-F.cam.xyz); let r = reflect(v,n);
    let fres = pow(1.0-max(dot(-v,n),0.0),4.0);
    let e = mix(vec3f(.56,.69,.87),vec3f(.13,.35,.79),smoothstep(-.05,.6,r.y))+vec3f(.9,.78,.48)*pow(max(dot(r,normalize(F.sun.xyz)),0.0),5.0);
    let dots = smoothstep(.74,.86,vnoise(r.xy*7.0+r.z*5.0+i.wp.xy*.7));
    c = c*.45+(alb*1.35+vec3f(.55)*fres)*(e*1.7+vec3f(1.0,.56,.21)*F.misc.x*(.18+2.7*dots)*(1.0-smoothstep(8.0,24.0,length(i.wp.xz))));
    c += vec3f(2.5,2.2,1.6)*pow(max(dot(r,normalize(F.sun.xyz)),0.0),240.0)*1.6;
  }
  if (i.mat == 17u) { c = mix(alb, c, .33); }`);
  return c;
}

// 눈에 묻힌 마른 풀
function grass(c) {
  c = swap(c, 'let tip = mix(vec3f(0.167, 0.314, 0.078), vec3f(0.34, 0.40, 0.147), straw);', 'let tip = mix(vec3f(.46,.52,.62), vec3f(.74,.80,.90), straw);');
  c = swap(c, 'mix(vec3f(0.018, 0.055, 0.032), tip,', 'mix(vec3f(.20,.165,.125), tip,');
  c = swap(c, 'let isFlower = g.g > 0.5 && r1 < 0.35;', 'let isFlower = false;');
  c = swap(c, 'if (r3 > dens)', 'dens *= smoothstep(.50,.74,vnoise(xz*.21+7.0))*.75;\n  if (r3 > dens)');
  return c;
}

const ICE = /* wgsl */ `
@fragment fn fs(i: VO) -> @location(0) vec4f {
  let toCam = F.cam.xyz - i.wp;
  let dist = length(toCam); let v = toCam / dist;
  let uv0 = i.pos.xy * F.res.zw;
  let pixel = length(fwidth(i.wp.xz));
  let depthY = max(i.wp.y - groundH(i.wp.xz), 0.0);
  let sh = shadowAt(i.wp, vec3f(0.0,1.0,0.0));
  let p = i.wp.xz;
  // 물가에서 가운데로 갈수록 얇아지는 얼음. 가장자리는 판이 갈라져 떠 있다.
  let grain = cloudAt(p * .052, 0.0);
  let sheet = depthY + (grain.r - .5) * 1.5 + (grain.g - .5) * .5;
  let ice = 1.0 - smoothstep(1.02, 1.10, sheet);
  let warp = vec2f(grain.g, grain.b) * 2.6;
  let c1 = abs(vnoise(p * .55 + warp) - .5); let c2 = abs(vnoise(p * 1.7 + warp.yx) - .5);
  let width = .006 + pixel * .6;
  let crack = max(1.0 - smoothstep(width * .5, width * 2.2, c1), .55 * (1.0 - smoothstep(width, width * 3.0, c2)));
  let powder = smoothstep(.46, .66, cloudAt(p * .11 + .4, 0.0).r + .25 * (1.0 - smoothstep(.0, .5, depthY)));
  let wave = waves(p);
  let nm = normalize(vec3f(-wave.x * (1.0 - .88 * ice), 1.0, -wave.y * (1.0 - .88 * ice)));
  let refr = textureSampleLevel(sceneCol, linSmp, uv0, 0.0).rgb;
  var r = reflect(-v, nm); r = normalize(vec3f(r.x, abs(r.y) + .002, r.z));
  let seen = mirror(i.wp, normalize(vec3f(r.x, r.y, r.z)), i.pos.xy, i.pos.z);
  var refl = vec3f(0.0);
  if (seen.w < .999) { refl = skyColor(r); }
  refl = mix(min(refl, vec3f(4.0)), seen.rgb, seen.w);
  let fres = .035 + .965 * pow(1.0 - saturate(dot(nm, v)), 5.0);
  let deep = mix(refr * exp(-vec3f(.78,.15,.31) * depthY * 2.0), vec3f(.018,.39,.31), smoothstep(.1, 1.8, depthY));
  let water = mix(deep, refl, clamp(fres + .10, 0.0, 1.0));
  // 얼음: 속이 비치는 청록 판, 흰 금, 바람에 쓸린 가루눈
  let light = SUNC * F.sun.w * max(normalize(F.sun.xyz).y, .1) * sh + vec3f(.44,.69,1.03) + treeGlow(i.wp, vec3f(0.0,1.0,0.0));
  var plate = mix(vec3f(.058,.60,.48) * light + refr * .10, refl, clamp(fres * .85 + .10, 0.0, 1.0));
  plate = mix(plate, vec3f(.70,.83,.95) * light, crack * .62 * (1.0 - smoothstep(.10, .5, pixel)));
  plate = mix(plate, vec3f(.80,.87,.96) * light, powder * .88);
  let lip = smoothstep(.93, 1.05, sheet) * ice; // 물에 닿은 얼음 턱
  plate += vec3f(.31,.68,.58) * lip * light;
  var c = mix(water, plate, ice);
  let g = pow(max(dot(r, normalize(F.sun.xyz)), 0.0), mix(260.0, 60.0, ice)) * mix(2.4, .5, ice);
  c += SUNC * g * sh * (1.0 - seen.w) * (1.0 - .8 * powder * ice);
  c = mix(applyFog(c, i.wp), refr, 1.0 - smoothstep(0.0, .05, depthY));
  return vec4f(c, 1.0);
}
`;

// 효과: 5 전구, 6 불꽃. 꽃잎 자리(2)는 내리는 눈이 된다.
function fx(c) {
  // 일반 버퍼의 불꽃도 2027년 한국 시각 첫 1분에만. 프레임 시계(F.cam.w)는 초 단위다.
  const midnight = ((Date.UTC(2026,11,31,15) - Date.now() + performance.now()) / 1000).toFixed(3);
  c = swap(c, '  o.uv = q;\n', /* wgsl */ `  o.uv = q;
  if (kind > 1.5 && kind < 2.5) { return snowfall(q, f32(ii)); }
  if (kind == 6.0 && (t < ${midnight} || t >= ${midnight} + 60.0)) {
    o.pos = vec4f(0.0,0.0,2.0,1.0); return o;
  }
  if (kind > 4.5) { return spark(q, a, b); }
`);
  c = swap(c, '@vertex fn vs(', /* wgsl */ `
fn facing(c: vec3f, q: vec2f, s: vec2f) -> vec3f {
  let f = normalize(c - F.cam.xyz);
  let r = normalize(cross(f, vec3f(0.0,1.0,0.0)) + vec3f(1e-5,0.0,0.0));
  return c + r * (q.x - .5) * 2.0 * s.x + cross(r, f) * (q.y - .5) * 2.0 * s.y;
}
// 세계에 고정된 상자를 카메라 둘레로 되풀이한다. 걸으면 눈송이 사이를 지나간다.
fn snowfall(q: vec2f, id: f32) -> VO {
  // 7번은 발자국과 눈가루. 큰 낙설에만 별도의 회전 결정 무늬를 쓴다.
  var o: VO; o.uv = q; o.kind = 7.0;
  let t = F.cam.w;
  let h1 = hash12(vec2f(id,1.7)); let h2 = hash12(vec2f(id,9.1)); let h3 = hash12(vec2f(id,4.3)); let h4 = hash12(vec2f(id,6.7));
  let layer = u32(id) % 8u;
  let B = select(select(46.0, 22.0, layer < 5u), 8.0, layer < 2u);
  // 120초의 눈발과 82초의 산들바람. 속도 대신 변위를 더해 오래 켜둬도 튀지 않는다.
  let snow = .5 + .5 * sin(t * .05236 + .45);
  let amount = .31 + .77 * snow;
  let fade = 1.0 - smoothstep(amount - .16, amount, fract(h1 + h3));
  if (fade <= 0.0) { o.pos = vec4f(0.0,0.0,2.0,1.0); return o; }
  let wind = .22*t + 8.0*sin(.076*t) + .62*sin(.51*t);
  let drift = vec3f(wind, -t * (.75 + .55 * h4), 4.0*cos(t*.051));
  var p = vec3f(h1,h2,h3) * B + drift + vec3f(sin(t * (.7 + h1) + id), 0.0, cos(t * (.6 + h2) + id * 1.3)) * .28;
  p = (fract((p - F.cam.xyz) / B + .5) - .5) * B;
  let far = length(p);
  var c = p + F.cam.xyz;
  let shelter = (abs(c.x) < 3.0 && c.z > 73.0 && c.z < 90.0) || (c.x > -66.5 && c.x < -55.5 && c.z < -109.0 && c.z > -122.0);
  let size = (.012 + .018 * h4 * h4) * (.74 + .58 * snow) * select(1.0, 1.5, B > 40.0);
  let px = far * .95 / F.res.y; // 한 화소의 크기(m)
  let s = min(max(size,px * 1.05),max(px*15.0,.001));
  let energy = fade * min(1.0, size * size / (s * s) * 1.8) * smoothstep(.35, 1.4, far) * (1.0 - smoothstep(B * .40, B * .5, far));
  let glow = treeGlow(c, normalize(F.cam.xyz - c + vec3f(0.0,.01,0.0)));
  let back = pow(max(dot(p / max(far,.01), normalize(F.sun.xyz)), 0.0), 3.0);
  o.tint = vec3f(2.45,2.65,3.0) + SUNC * (2.0 * back) + glow;
  o.wp = vec3f(energy * .92,0.0,0.0);
  if (s > 3.5*px) {
    let angle = h2*6.28 + t*(h1-.5)*.86;
    let detail = smoothstep(3.5,9.0,s/max(px,.00001));
    o.kind = 8.0 + detail;
    o.wp = vec3f(energy*.92,cos(angle),sin(angle));
    o.tint *= 1.0-.28*detail;
  }
  o.pos = F.vp * vec4f(facing(c, q, vec2f(s)), 1.0);
  if (shelter || energy < .01) { o.pos = vec4f(0.0,0.0,2.0,1.0); }
  return o;
}
fn spark(q: vec2f, a: vec4f, b: vec4f) -> VO {
  var o: VO; o.uv = q; o.kind = a.w;
  let t = F.cam.w; var c = a.xyz; var s = b.x * 4.2; var gain = 1.0;
  if (a.w > 8.5) {
    let life = fract(t * .30 + b.z);
    c += vec3f(b.x, .28, b.y) * (life*3.5) + vec3f(.12, .24, -.1)*sin(b.w*2.7+t);
    o.tint = vec3f(1.6,1.9,2.3); o.kind = 7.0;
    gain = sin(life*3.14159)*.42; s = .14+.38*life;
  } else if (a.w > 7.5) {
    let age = t - b.x;
    let side = (q.x-.5)*.19; let along = (q.y-.5)*.32;
    c += vec3f(side*b.z+along*b.y,0.0,along*b.z-side*b.y);
    o.pos = F.vp * vec4f(c,1.0);
    o.wp = vec3f(select(0.0,.62*(1.0-smoothstep(.2,7.0,age)),F.misc.z>.7));
    o.kind=7.0; o.tint=vec3f(.32,.50,.82); return o;
  } else if (a.w > 6.5) {
    s = 1.75; o.tint=vec3f(1.0,.64,.27); o.kind=6.0; gain=.75+.12*sin(t*1.8);
  } else if (a.w < 5.5) {
    // 점등 순서와 별개로, 트리 전구마다 다른 위상에서 짧게 반짝인다.
    let pulse = smoothstep(.82,1.0,sin(t*(1.3+.45*fract(b.z))+b.z*4.0));
    let ruby = b.y == 2.0 || (b.w > 0.0 && b.z < 2.0);
    let gold = select(vec3f(1.0,.67,.23),vec3f(1.0,.44,.052),b.y == 1.0);
    o.tint = select(gold, vec3f(1.0,.046,.017), ruby);
    if (b.w > 0.0) { s *= 1.13 + .34*pulse; o.tint *= 1.0 + pulse; }
    let far = max(.001, distance(c, F.cam.xyz));
    c += (F.cam.xyz - c) / far * .12;
    // 가까이서는 전구끼리 후광이 겹치는 면적을 제한한다.
    s = min(s, far * 16.0 / F.res.y);
    let least = far * .95 / F.res.y * 3.4;
    gain = min(1.0, s * s / (least * least) * 1.8); s = max(s, least);
    if (b.w > 0.0) { gain *= smoothstep(b.w*.88,b.w*.88+.08,F.misc.x); }
  } else {
    // 불꽃: 부드럽게 피었다가 흘러내린다. b = 벌어지는 방향, 순번
    let period = 17.0; let slot = b.w;
    let clock = t + slot * 5.3; let age = fract(clock / period) * period; let round = floor(clock / period);
    let live = smoothstep(0.0, .5, age) * (1.0 - smoothstep(1.9, 4.2, age));
    let h = vec2f(hash12(vec2f(round, slot + 2.0)), hash12(vec2f(round, slot + 7.0)));
    c += vec3f((h.x - .5) * 34.0, h.y * 9.0, (h.x - h.y) * 14.0) * select(1.0, 0.0, a.w > 6.5);
    c += b.xyz * (1.0 - exp(-age * 1.9)) - vec3f(0.0, .42 * age * age, 0.0);
    let far = distance(c, F.cam.xyz);
    s = max(.42, far * .95 / F.res.y * 2.2); gain = live;
    let hue = hash12(vec2f(round * 3.0 + slot, 5.0));
    o.tint = mix(vec3f(1.0,.60,.22), mix(vec3f(1.0,.24,.30), vec3f(.36,.72,1.0), step(.5, hue)), step(.42, hue)) * 1.5;
    o.kind = 6.0;
    if (live <= .001) { gain = 0.0; s = 0.0; }
  }
  o.wp = vec3f(gain);
  o.pos = F.vp * vec4f(facing(c, q, vec2f(s)), 1.0);
  return o;
}
@vertex fn vs(`);
  c = swap(c, '@fragment fn fs(i: VO) -> @location(0) vec4f {\n  let t = F.cam.w;', /* wgsl */ `@fragment fn fs(i: VO) -> @location(0) vec4f {
  let t = F.cam.w;
  if (i.kind > 4.5) {
    let e = (i.uv - .5) * 2.0; let rr = dot(e, e);
    if (rr > 1.0) { discard; }
    if (i.kind > 6.5) { // 눈송이
      var a = (1.0 - rr) * (1.0 - rr);
      if (i.kind > 7.5) {
        let p = abs(mat2x2f(i.wp.yz,vec2f(-i.wp.z,i.wp.y))*e);
        let arm = min(p.y,abs(.866*p.x-.5*p.y));
        let spoke = (1.0-smoothstep(.035,.14,arm))*(1.0-smoothstep(.42,.85,rr));
        a = mix(a,.32*a+.68*spoke,i.kind-8.0);
      }
      a *= i.wp.x;
      return vec4f(i.tint * a, a);
    }
    let halo = (1.0 - rr) * (1.0 - rr) / (1.0 + 4.0*rr);
    let core = exp(-rr * 39.0);
    let lamp = i.tint * (.56*halo + 5.1*core) + vec3f(1.0,.89,.69)*core*core*1.55;
    return vec4f(lamp * i.wp.x, 0.0);
  }`);
  // 폭포는 얼어붙어 천천히 흐르고, 빛기둥은 은은한 햇빛이 된다.
  c = swap(c, 'i.uv.y * 3.0 - t * 1.6', 'i.uv.y * 3.0 - t * .22');
  c = swap(c, 'mix(vec3f(0.85, 0.92, 1.0), vec3f(1.4, 1.35, 1.3), streak) * 1.2', 'mix(vec3f(.32,1.04,1.09), vec3f(1.88,2.16,2.24), streak * streak)');
  c = swap(c, 'vec3f(1.4, 1.2, 0.85) * a * 0.55 * flick', 'vec3f(1.0,.89,.59) * a * .23 * flick');
  return c;
}

// 색보정: 그늘은 푸르게, 불빛은 금빛으로. 채도는 과하지 않게 둔다.
export function winterPost(c) {
  c = swap(c, 'if (realm > 2.5) { base = 1.19;', 'if (realm < .5) { base = 1.03; glow = .075; }\n  else if (realm > 2.5) { base = 1.19;');
  c = swap(c, 'c = mix(c * vec3f(0.94, 0.97, 1.08), c * vec3f(1.06, 1.0, 0.9), smoothstep(0.1, 0.7, l));\n    c = max(mix(vec3f(l), c, 1.4), vec3f(0.0));\n    c += vec3f(0.03, 0.02, 0.0) * smoothstep(0.6, 1.0, l);',
    'c = mix(c * vec3f(.93,.99,1.07), c * vec3f(1.045,1.018,.965), smoothstep(.26,.78,l));\n    c = max(mix(vec3f(l), c, 1.14), vec3f(0.0));');
  return c;
}

export function winterPatch(kind, code) {
  if (kind === 'terrain') return swap(code, '0.32 * i.m.w', '0.32 * max(i.m.w, 0.0)');
  if (kind === 'cherry') return cherry(code);
  if (kind === 'object') return object(code);
  if (kind === 'grass') return grass(code);
  if (kind === 'water') return refn(code, '@fragment fn fs(i: VO)', ICE);
  if (kind === 'fx') return fx(code);
  return code;
}
