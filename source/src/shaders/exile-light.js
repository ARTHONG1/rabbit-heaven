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
  float detail = 1.0-smoothstep(.025,.16,pixel);
  float dust = .5;
  if (detail>.0) { dust=vnoise(uv*21.0); }
  vec3 col = base*(.73+.37*sand+detail*.27*(dust-.5));
  if (m==31 || m==35) {
    vec2 b = uv/vec2(2.6,1.19);
    b.x+=fract(floor(b.y)*.5);
    vec2 seam = abs(fract(b+.5)-.5);
    col*=.61+.39*smoothstep(.001,.009+pixel*.2,min(seam.x,seam.y));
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
  if (m==33) { lit+=vec3(.88,.82,.74)*(.4+max(n.y,0.0)); }
  if (m==35 || (m==30 && q.y<.1 && n.y>.9)) {
    lit*=.45+.55*smoothstep(.0,1.9,side);
    lit+=vec3(.76,.72,.66)*spot;
    lit*=.36+.64*smoothstep(.18,1.0,length(p.xz-playerPos.xz));
    lit*=.5+.5*smoothstep(.0,1.2,length(max(vec2(0.0),abs(corner-vec2(9.0,7.3))-vec2(1.1,2.0))));
    float border = max(corner.x,corner.y);
    lit+=vec3(1.0,.46,.14)*alignMoon*(1.0-smoothstep(.02,.13,abs(border-2.05)));
    float imprint = 1.0-smoothstep(.15,.56,distance(p.xz,playerPos.xz));
    lit+=vec3(.85,.52,.21)*imprint;
  }
  vec3 tone = col*lit;
  float grey = dot(tone,vec3(.2126,.7152,.0722));
  return mix(tone,vec3(grey),.42);
`;
export const exileGL = `vec3 exileLight(int m,vec3 base,vec3 p,vec3 n,vec3 playerPos,float time,float pixel){${light}}`;
export const exileGPU = `fn exileLight(m:i32,base:vec3f,p:vec3f,n:vec3f,playerPos:vec3f,time:f32,pixel:f32)->vec3f {${wgsl(light)}}`;
