import { wgsl } from './lodge-shading.js';
import { HALL } from '../exile-hall.js';

// 입구나 승패 판정과 무관한 연출. 중앙에 가까워질수록 달이 붉은 해를 가린다.
const light = /* glsl */ `
  vec3 q = p-vec3(0.0,2.0,${HALL.z}.0);
  float alignMoon = 1.0-smoothstep(1.18,1.86,length(playerPos.xz-vec2(0.0,${HALL.z}.0)));
  if (m==34) {
    vec2 a = (q.xy-vec2(0.0,4.23))*.354;
    float r = length(a);
    float arc = abs(a.y)*1.71+a.x*a.x;
    float edge = 1.0-smoothstep(.98,1.015,arc);
    float flare = .67+.33*vnoise(normalize(a+vec2(.001))*27.0+time*.12);
    vec3 sunDisk = vec3(2.46,.12,.023)*flare*(1.0-smoothstep(.45,.50,r));
    vec3 sky = vec3(.012,.006,.011)+vec3(.35,.026,.005)*edge;
    sky += vec3(1.65,.33,.044)*(1.0-smoothstep(.0,.037,abs(arc-1.0)));
    float moon = length(a-vec2(.92*(1.0-alignMoon),0.0));
    vec3 corona = vec3(3.7,1.66,.49)*flare*(1.0-smoothstep(.0,.12,abs(moon-.44)));
    vec3 openEye = sky+sunDisk*smoothstep(.10,.14,length(a*vec2(2.6,.43)));
    return mix(openEye,mix(vec3(.012,.009,.021),sunDisk+sky,smoothstep(.43,.46,moon))+corona,alignMoon);
  }
  if (m==32) { return base*(1.6+.15*sin(time*2.5+q.x)+alignMoon); }
  vec2 uv = vec2(q.x+q.z,q.y);
  if (abs(n.y)>.6) { uv=q.xz; }
  float sand = vnoise(uv*1.48);
  float detail = 1.0-smoothstep(.019,.084,pixel);
  float dust = .5;
  if (detail>.0) { dust=vnoise(uv*21.0); }
  vec3 col = base*(.73+.37*sand+detail*.27*(dust-.5));
  if (m==31 || m==35) {
    // 같은 사암 입자로 줄눈 양쪽에 깨진 모서리와 빛을 받는 사면을 만든다.
    vec2 slabSize = vec2(2.6,1.19);
    vec2 b = (uv+vec2(.027*(sand-.5)+.012*(dust-.5)))/slabSize;
    b.x += fract(floor(b.y)*.5);
    vec2 seam = (fract(b+.5)-.5)*slabSize;
    float cut = seam.y;
    if (abs(seam.x)<abs(cut)) { cut = seam.x; }
    float joint = 1.0-smoothstep(.004,.022+.32*pixel,abs(cut));
    float lip = 1.0-smoothstep(.013,.049,abs(cut));
    col *= 1.0-joint*(.13+.39*detail)-.21*lip*sign(cut)*detail*(1.0-joint);
    col *= 1.0-.17*(1.0-abs(n.y))*(1.0-smoothstep(.0,.86,sand*.32+q.y));
  }
  vec2 corner = abs(q.xz);
  float side = min(11.0-corner.x,10.0-corner.y);
  float wall = .36+.64*smoothstep(.0,1.8,q.y)*(1.0-smoothstep(7.4,9.6,q.y));
  float spot = 1.0-smoothstep(1.6,7.6,length(q.xz));
  float wash = 1.0-smoothstep(0.0,4.5,abs(corner.x-7.25));
  float lamp = 1.0-smoothstep(.0,3.7,length(corner-vec2(10.6,3.1)));
  vec3 lit = vec3(.36,.36,.41)*(.87+.13*n.y);
  lit += vec3(.93,.86,.79)*wall*(.37+.55*wash+.52*lamp);
  lit += vec3(.44,.105,.062)*(1.0-smoothstep(1.0,7.7,length(q-vec3(0.0,4.23,-9.1))));
  float doorway = smoothstep(5.2,11.3,corner.x)*(1.0-smoothstep(1.1,3.8,corner.y))*(1.0-smoothstep(5.4,7.5,q.y));
  lit += vec3(.24,.37,.56)*doorway;
  if (m==33) {
    float gleam = max(.0,dot(n,vec3(-.43,.76,.48)));
    lit += vec3(1.0,.78,.49)*(.32+.52*gleam+1.26*gleam*gleam*gleam);
    col *= 1.0-.32*smoothstep(.59,.91,sand+.13*(dust-.5));
  }
  if (m==35 || (m==30 && q.y<.1 && n.y>.9)) {
    float floorEdge = max(side,doorway*1.84);
    lit *= .42+.58*smoothstep(.0,1.9,floorEdge);
    // 일식판과 배식창이 돌출된 폭만큼만 바닥에 짧게 드리운다.
    vec2 fixture = max(vec2(.0),vec2(corner.x-mix(4.0,2.45,step(.0,q.z)),9.08-corner.y));
    lit *= .62+.38*smoothstep(.0,.76,length(fixture));
    lit+=vec3(.76,.72,.66)*spot;
    lit *= footContact(p,playerPos);
    lit*=.5+.5*smoothstep(.0,1.2,length(max(vec2(0.0),abs(corner-vec2(9.0,7.3))-vec2(1.1,2.0))));
    float border = max(corner.x,corner.y);
    lit+=vec3(1.0,.46,.14)*alignMoon*(1.0-smoothstep(.02,.13,abs(border-2.05)));
    float imprint = 1.0-smoothstep(.15,.56,distance(p.xz,playerPos.xz));
    lit += vec3(.59,.31,.112)*imprint*(.26+.74*alignMoon);
  } else if (m==30 && n.y>.6 && q.y<1.0) {
    lit *= footContact(p,playerPos);
  }
  vec3 tone = col*lit;
  float grey = dot(tone,vec3(.2126,.7152,.0722));
  return mix(tone,vec3(grey),.42);
`;
export const exileGL = `vec3 exileLight(int m,vec3 base,vec3 p,vec3 n,vec3 playerPos,float time,float pixel){${light}}`;
export const exileGPU = `fn exileLight(m:i32,base:vec3f,p:vec3f,n:vec3f,playerPos:vec3f,time:f32,pixel:f32)->vec3f {${wgsl(light)}}`;
