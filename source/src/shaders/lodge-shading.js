// 산장의 두 렌더러가 같은 선형 RGB와 미터 단위 결을 사용한다.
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
    float pore = vnoise(vec2(88.0*cut,uv.y*4.3));
    float grain = vnoise(vec2(13.0*cut,uv.y*.84));
    c *= .79+.38*grain+.16*bend+fine*(.085*rings+.21*(pore-.5));
    gloss = .39+.23*grain;
  } else if (m == 22) {
    // 구름처럼 번지는 석재 바탕과 비스듬히 갈라지는 광맥.
    float fog = vnoise(uv*.68);
    float chip = vnoise(uv*5.2+fog);
    float line = uv.x*.36+uv.y*.59+1.7*fog+.28*chip+.035*vnoise(uv*27.0);
    float vein = abs(fract(line*.53)-.5);
    c *= .82+.32*fog+.12*(chip-.5)-.21*(1.0-smoothstep(.0,.095,vein));
    c += vec3(.14,.105,.065)*(1.0-smoothstep(.0,.021,vein))*(.3+.7*fine);
    gloss = .71;
  } else if (m == 23) {
    // 직조한 벨벳. 해상도보다 촘촘한 실은 지워 모아레를 막는다.
    vec2 thread = sin(uv*148.0);
    c *= .9+.19*vnoise(uv*5.0)+fine*(.11*thread.x*thread.y+.16*(vnoise(uv*61.0)-.5));
    gloss = .025;
  } else if (m == 24) {
    float brush = vnoise(uv*vec2(4.0,106.0));
    c *= .8+.18*vnoise(uv*3.0)+.16*(brush-.5)*fine;
    gloss = .95;
  } else if (m == 25) {
    c *= mix(2.18,1.07,step(c.r,c.b))*(.94+.25*abs(dot(n,v))+.06*vnoise(uv*6.0));
  } else if (m == 26) {
    c *= .88+.14*vnoise(uv*.95)+.1*vnoise(uv*8.2)+.14*fine*(vnoise(uv*42.0)-.5);
  }
  return vec4(c,gloss);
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
  vec3 bounce = mix(vec3(.42,.26,.18),vec3(.57,.52,.49),.5+.5*n.y);
  bounce += vec3(.19,.10,.043)*(floorGlow*max(-n.y,0.0)+ceiling*.72);
  // 창 쪽 차가운 달빛과 입구의 부드러운 역광.
  float moon = smoothstep(10.0,18.0,q.x)*(1.0-smoothstep(1.0,5.0,abs(p.y-4.0)));
  bounce += vec3(.19,.31,.58)*moon*(.65+.35*n.x*sign(p.x));
  bounce += vec3(.3,.23,.19)*smoothstep(10.0,20.0,p.z)*(1.0-smoothstep(.0,6.5,q.x));
  // 양쪽 장스탠드, 침대 협탁, 식탁 펜던트, 거실 샹들리에.
  float side = sign(p.x);
  vec3 lamp = vec3(4.7*side,2.92,-.15)-p;
  vec3 bedside = vec3((13.25+3.35*sign(q.x-13.25))*side,2.1,-19.0)-p;
  vec3 dining = vec3(12.0*side,5.0,5.0)-p;
  vec3 center = vec3(0.0,6.8,-5.0)-p;
  float pools = pool(lamp,n,2.8)+pool(bedside,n,2.4)+pool(dining,n,5.1)+pool(center,n,7.2);
  vec3 warm = vec3(1.0,.655,.35);
  vec3 light = bounce+warm*pools;
  vec3 fire = vec3(0.0,1.25,-18.2)-p;
  float flicker = .97+.045*sin(time*4.1)+.024*sin(time*9.3);
  light += vec3(2.1,.57,.12)*pool(fire,n,4.4)*flicker;
  vec2 glass = max(abs(p.xz-vec2(.0,9.0))-vec2(4.0,3.0),vec2(0.0));
  light += vec3(.74,.18,.05)*(.55-.45*n.y)/(1.0+dot(glass,glass)+p.y*p.y*.48);
  if (m == 6 || m == 10 || (m >= 14 && m <= 19)) {
    // 털의 명암과 눈의 반짝임. 등불 밑에서도 흰 털은 날리지 않는다.
    float key = max(0.0,dot(n,vec3(-.49,.71,.5)));
    return c*(.24+.36*key+.68*light/(1.0+.37*light))+vec3(.1,.083,.064)*rim;
  }
  if (p.y < .25 && n.y > .65) {
    vec3 delta = p-playerPos;
    occlusion *= .42+.58*smoothstep(.0,.69,dot(delta,delta));
    vec2 sofa = max(abs(vec2(q.x,p.z)-vec2(4.7,-5.0))-vec2(.97,3.45),vec2(0.0));
    vec2 bed = max(abs(vec2(q.x,p.z)-vec2(13.25,-17.0))-vec2(2.3,3.05),vec2(0.0));
    occlusion *= .47+.53*smoothstep(.0,.83,min(dot(sofa,sofa),dot(bed,bed)));
  }
  // 광원 반사와 황동 위에 맺히는 천장·창틀 띠.
  vec3 result = c*light*occlusion;
  if (m == 23) { result += sqrt(c)*rim*.21; }
  if (gloss > .25) {
    float reflection = lodgeGlint(lamp,r)+lodgeGlint(center,r)+lodgeGlint(dining,r)+lodgeGlint(bedside,r);
    float band = 1.0-smoothstep(.015,.19,abs(r.y-.29));
    vec3 env = warm*(.12+.44*band+reflection*1.75)+vec3(.11,.16,.24)*max(r.y,0.0);
    if (m == 24) { result += env*c*(1.1+rim)+warm*.14*rim; }
    else { result += env*gloss*gloss*(.17+.54*rim); }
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
float pool(vec3 d, vec3 n, float radius) {${lamps}}
float lodgeGlint(vec3 d, vec3 r) {${glint}}
vec4 lodgeSurface(int m, vec3 base, vec3 p, vec3 n, vec3 v, float pixel) {${surface}}
vec3 lodgeLight(int m, vec4 paint, vec3 p, vec3 n, vec3 v, vec3 playerPos, float time) {${lighting}}
`;

const wgsl = body => body.replace(/\b(?:float|vec[234]) (\w+) =/g,'var $1 =').replace(/\b(vec[234])\(/g,'$1f(');
export const lodgeGPU = /* wgsl */ `
fn pool(d:vec3f, n:vec3f, radius:f32) -> f32 {${wgsl(lamps)}}
fn lodgeGlint(d:vec3f, r:vec3f) -> f32 {${wgsl(glint)}}
fn lodgeSurface(m:i32, base:vec3f, p:vec3f, n:vec3f, v:vec3f, pixel:f32) -> vec4f {${wgsl(surface)}}
fn lodgeLight(m:i32, paint:vec4f, p:vec3f, n:vec3f, v:vec3f, playerPos:vec3f, time:f32) -> vec3f {${wgsl(lighting)}}
`;
