import { GLASS, LOUNGE } from '../lodge-world.js';
// 생활동의 두 렌더러가 같은 선형 RGB와 미터 단위 결을 사용한다.
// 함수 본문은 양쪽 공통 연산만 사용하고 선언과 벡터 생성자만 바꾼다.
const surface = /* glsl */ `
  vec2 uv = vec2(p.x+p.z, p.y);
  if (abs(n.y) > .65) { uv = p.xz; }
  float fine = 1.0-smoothstep(.008,.045,pixel);
  float gloss = .1;
  vec3 c = base;
  if (m == 21) {
    // 호두나무: 길게 휜 섬유와 도관, 얇은 니스층.
    float bend = vnoise(uv*vec2(1.25,.31))-.5;
    float cut = uv.x+.14*bend+.018*sin(uv.y*2.1+uv.x);
    float rings = sin(cut*47.0+4.0*bend);
    float pore = .5;
    if (fine>.0) { pore = vnoise(vec2(88.0*cut,uv.y*4.3)); }
    float grain = vnoise(vec2(13.0*cut,uv.y*.84));
    c *= .79+.38*grain+.16*bend+fine*(.085*rings+.21*(pore-.5));
    gloss = .36+.26*grain+.09*fine*(pore-.5);
  } else if (m == 22) {
    // 구름처럼 번지는 석재 바탕과 비스듬히 갈라지는 광맥.
    float fog = vnoise(uv*.68);
    float chip = vnoise(uv*5.2+fog);
    float line = uv.x*.36+uv.y*.59+1.7*fog+.28*chip;
    if (fine>.0) { line += .035*fine*(vnoise(uv*27.0)-.5); }
    float vein = abs(fract(line*.53)-.5);
    c *= .82+.32*fog+.12*(chip-.5)-.21*(1.0-smoothstep(.0,.095,vein));
    c += vec3(.14,.105,.065)*(1.0-smoothstep(.0,.021,vein))*(.3+.7*fine);
    gloss = .57+.19*chip+.06*fog;
    // 실제 3×2m 타일과 같은 줄눈. 연마된 모서리 안쪽에만 좁게 빛이 걸린다.
    if (n.y>.95 && abs(p.y)<.003 && base.r>.35 && pixel<.11) {
      vec2 tileSize = vec2(3.0,2.0);
      vec2 joint = abs(fract((p.xz+vec2(0.0,1.0))/tileSize+.5)-.5)*tileSize;
      float dist = min(joint.x,joint.y);
      float bevel = (1.0-smoothstep(.018,.054,dist))*(1.0-smoothstep(.022,.11,pixel));
      c *= 1.0+bevel*(.23-.57*(1.0-smoothstep(.009,.025,dist)));
      gloss += .14*bevel;
    }
  } else if (m == 23) {
    // 직조한 벨벳. 해상도보다 촘촘한 실은 지워 모아레를 막는다.
    float nap = vnoise(uv*vec2(4.0,7.0));
    c *= .85+.29*nap;
    if (fine>.0) {
      vec2 thread = sin(uv*148.0+nap*2.4);
      c *= 1.0+fine*(.11*thread.x*thread.y+.16*(vnoise(uv*61.0)-.5));
    }
    gloss = .025;
  } else if (m == 24) {
    float patina = vnoise(uv*vec2(3.0,1.7));
    float brush = .0;
    if (fine>.0) { brush = fine*(vnoise(uv*vec2(4.0,106.0))-.5); }
    c *= .76+.27*patina+.21*brush;
    gloss = .78+.15*patina+.14*brush;
  } else if (m == 25) {
    c *= mix(2.18,1.07,step(c.r,c.b))*(.94+.25*abs(dot(n,v))+.06*vnoise(uv*6.0));
  } else if (m == 26) {
    float aggregate = vnoise(uv*8.2);
    float stain = vnoise(uv*vec2(1.32,.54));
    c *= .76+.29*stain+.18*aggregate;
    if (fine>.0) { c *= 1.0+.22*fine*(vnoise(uv*42.0)-.5); }
    gloss = .046+.16*aggregate*stain;
  }
  return vec4(c,gloss);
`;

// 발이 뜨면 접점은 먼저 사라지고 넓은 그림자만 부드럽게 남는다. 높이는 발바닥 기준.
const contact = /* glsl */ `
  vec3 d = feet-p;
  float h = max(.0,d.y);
  float r2 = dot(d.xz,d.xz);
  float penumbra = 1.0-smoothstep(.03,.78+.46*h,r2);
  float innerShade = (1.0-smoothstep(.014,.16,r2))*(1.0-smoothstep(.0,.44,h));
  return 1.0-(.45*penumbra+.29*innerShade)*(1.0-smoothstep(.0,2.15,h))*smoothstep(-.26,-.04,d.y);
`;

const lighting = /* glsl */ `
  vec3 c = paint.rgb;
  float gloss = paint.a;
  float edge = 1.0-clamp(dot(n,v),0.0,1.0);
  float rim = edge*edge*edge;
  vec3 r = reflect(-v,n);
  vec2 q = abs(p.xz);
  float wall = min(18.0-q.x,21.0-q.y);
  float floorGlow = 1.0-smoothstep(.0,3.8,p.y);
  float ceiling = smoothstep(6.7,10.0,p.y);
  float corner = 1.0-smoothstep(.0,1.7,wall);
  float occlusion = 1.0-.27*corner*abs(n.y)-.33*(1.0-abs(n.y))*(floorGlow+ceiling);
  // 넓은 천장 면광원 + 목재 띠에 부딪혀 되돌아오는 간접광.
  vec3 bounce = mix(vec3(.39,.338,.267),vec3(.615,.68,.715),.5+.5*n.y);
  bounce += vec3(.12,.088,.05)*(floorGlow*max(-n.y,0.0)+ceiling*.72);
  float side = sign(p.x);
  vec2 lounge = p.xz-vec2(${LOUNGE.x},${LOUNGE.z});
  vec3 lamp = vec3(5.1-lounge.x,1.27-p.y,4.99*sign(lounge.y)-lounge.y);
  vec3 bedside = vec3(0.0,5.65-p.y,-20.28-p.z);
  if (p.x>12.0 && p.z > -14.8 && p.z < -2.0) { bedside = vec3(17.55-p.x,5.65-p.y,0.0); }
  vec3 dining = vec3(12.0*side,9.76,5.0*sign(p.z))-p;
  vec3 center = vec3(0.0,9.76,5.0*sign(p.z))-p;
  vec3 warm = vec3(1.0,.79,.51);
  float pools = pool(lamp,n,1.6)+pool(bedside,n,2.15);
  float wash = smoothstep(5.0,8.2,p.y)*(1.0-smoothstep(.0,2.9,wall));
  vec3 light = bounce+warm*(pools+.68*wash);
  light += vec3(.84,.896,.91)*(pool(dining,n,6.7)+pool(center,n,6.8));
  float niche = max(.0,1.0-abs(p.z+20.0)*.38)*smoothstep(1.0,7.7,p.y);
  light += warm*niche*.48;
  vec3 windowLight = vec3(-16.8-p.x,4.5-p.y,-.51*lounge.y);
  light += vec3(.55,.78,1.0)*pool(windowLight,n,4.45);
  if (p.y < -.36) {
    float depth = length(p.xz-vec2(0.0,${GLASS.z}.0));
    light = vec3(.46,.52,.59)+vec3(.6,.22,.09)/(1.0+abs(depth-3.38));
    occlusion = .72+.24*n.y;
  }
  vec2 glass = max(abs(p.xz-vec2(.0,${GLASS.z}.0))-vec2(${GLASS.rx}.0,${GLASS.rz}.0),vec2(0.0));
  light += vec3(.18,.42,.46)*(.55-.45*n.y)/(1.0+dot(glass,glass)+p.y*p.y*.48);
  if (m == 6 || m == 10 || (m >= 14 && m <= 19)) {
    // 털의 명암과 눈의 반짝임. 등불 밑에서도 흰 털은 날리지 않는다.
    if (matte) { rim = 0.0; }
    float key = max(0.0,dot(n,vec3(-.49,.71,.5)));
    return c*(.24+.36*key+.68*light/(1.0+.37*light))+vec3(.1,.083,.064)*rim;
  }
  if (m>=21 && m<=26 && n.y>.65 && p.y>=-.02 && p.y<2.25) { occlusion *= footContact(p,playerPos); }
  if (p.y >= -.02 && p.y < .74 && n.y > .65) {
    vec2 sofa = max(abs(vec2(lounge.x-.6,abs(lounge.y)-4.99))-vec2(3.45,.97),vec2(0.0));
    vec2 rear = max(abs(lounge+vec2(4.45,0.0))-vec2(.99,3.48),vec2(0.0));
    vec2 tableDist = max(abs(p.xz-vec2(-12.0,5.8))-vec2(1.97,3.17),vec2(0.0));
    vec2 island = max(abs(p.xz-vec2(11.8,2.0))-vec2(.93,3.12),vec2(0.0));
    float nearest = min(min(dot(sofa,sofa),dot(rear,rear)),min(dot(tableDist,tableDist),dot(island,island)));
    occlusion *= .53+.47*smoothstep(.0,1.15,nearest);
    // 창의 서늘한 빛이 소파 뒤에서 길게 퍼지고 걸레받이 밑으로 갈수록 가려진다.
    float daylight = (1.0-smoothstep(.0,10.3,lounge.x+6.25))*(1.0-smoothstep(5.8,8.1,abs(lounge.y)));
    light += vec3(.12,.215,.31)*daylight;
    occlusion *= .71+.29*smoothstep(.0,.49,wall);
  }
  // 광원 반사와 황동 위에 맺히는 천장·창틀 띠.
  vec3 result = c*light*occlusion;
  // 거울의 시선 방향에 따라 반대편 목재·천장 면광원의 흐린 상이 움직인다.
  if (m == 24 && c.b > .42 && abs(n.y)<.1) {
    vec3 room = mix(vec3(.29,.23,.17),vec3(.44,.56,.63),smoothstep(-.23,.07,r.y));
    float strip = abs(fract((r.x+r.z)*3.7)-.5);
    room += vec3(.68,.69,.62)*smoothstep(.11,.17,r.y)*(1.0-smoothstep(.28,.48,strip));
    return mix(room,c,.18);
  }
  if (m == 23) { result += sqrt(c)*rim*.21*occlusion; }
  if (gloss > .25) {
    float reflection = lodgeGlint(lamp,r)+lodgeGlint(center,r)+lodgeGlint(dining,r)+lodgeGlint(bedside,r);
    float band = 1.0-smoothstep(.015,.19,abs(r.y-.29));
    vec3 env = warm*(.12+.44*band+reflection*1.75)+vec3(.11,.16,.24)*max(r.y,0.0);
    if (m == 24) { result += (env*c*(1.16+rim)+warm*.14*rim)*gloss*occlusion; }
    else if (m == 22 && p.y < .01 && n.y > .9) {
      // 아트리움의 무광 타일에는 천장 패널의 흐린 윤곽만 비친다.
      vec2 atCeiling = p.xz+r.xz*(9.79/max(.08,r.y));
      vec2 cell = abs(fract(atCeiling/vec2(12.0,10.0)+vec2(.5,.0))-.5);
      float panel = 1.0-smoothstep(.26,.48,max(cell.x,cell.y));
      result += vec3(.117,.15,.164)*panel*(.46+rim)*occlusion*gloss;
    } else { result += env*gloss*gloss*(.17+.54*rim); }
  }
  return result;
`;

const lamps = /* glsl */ `
  float d2 = dot(d,d);
  float nd = max(0.0,dot(n,d)/sqrt(d2+.08));
  return (.27+.73*nd)*2.15*radius*radius/(radius*radius+3.4*d2);
`;
const glint = /* glsl */ `
  float d2 = dot(d,d);
  float alignment = clamp(dot(d,r)/sqrt(d2+.018),0.0,1.0);
  return pow(alignment,54.0)/(1.0+.029*d2);
`;

export const lodgeGL = /* glsl */ `
float vnoise(vec2 uv) {
  vec2 i=floor(uv), f=fract(uv);
  vec2 u=f*f*(3.0-2.0*f);
  return mix(mix(starHash(i),starHash(i+vec2(1,0)),u.x),
             mix(starHash(i+vec2(0,1)),starHash(i+vec2(1,1)),u.x),u.y);
}
float footContact(vec3 p,vec3 feet) {${contact}}
float pool(vec3 d, vec3 n, float radius) {${lamps}}
float lodgeGlint(vec3 d, vec3 r) {${glint}}
vec4 lodgeSurface(int m, vec3 base, vec3 p, vec3 n, vec3 v, float pixel) {${surface}}
vec3 lodgeLight(int m, vec4 paint, vec3 p, vec3 n, vec3 v, vec3 playerPos, float time, bool matte) {${lighting}}
`;

export const wgsl = body => body.replace(/\b(?:float|vec[234]) (\w+) =/g,'var $1 =').replace(/\b(vec[234])\(/g,'$1f(');
export const lodgeGPU = /* wgsl */ `
fn footContact(p:vec3f,feet:vec3f) -> f32 {${wgsl(contact)}}
fn pool(d:vec3f, n:vec3f, radius:f32) -> f32 {${wgsl(lamps)}}
fn lodgeGlint(d:vec3f, r:vec3f) -> f32 {${wgsl(glint)}}
fn lodgeSurface(m:i32, base:vec3f, p:vec3f, n:vec3f, v:vec3f, pixel:f32) -> vec4f {${wgsl(surface)}}
fn lodgeLight(m:i32, paint:vec4f, p:vec3f, n:vec3f, v:vec3f, playerPos:vec3f, time:f32, matte:bool) -> vec3f {${wgsl(lighting)}}
`;
