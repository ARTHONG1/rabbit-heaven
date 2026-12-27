import { GLASS } from '../lodge-world.js';
import { DUEL, END, CEILING } from '../block-world.js';
import { wgsl } from './lodge-shading.js';

// 거울에 비친 맞은편 철제 프레임, 고리 조명, 테이블의 윤곽을 광선으로 계산한다.
// 별도 장면 복제나 프레임 버퍼 없이 모바일에서도 시점에 따라 움직인다.
const reflection = /* glsl */ `
  vec3 o = p-vec3(0.0,0.0,${DUEL});
  vec2 farWall = (vec2(7.0)-sign(r.xz)*o.xz)/max(abs(r.xz),vec2(.0001));
  float t = min(farWall.x,farWall.y);
  vec3 hit = o+t*r;
  float frame = abs(fract((hit.x+hit.z)*.5+.5)-.5);
  vec3 c = vec3(.079,.125,.176)+vec3(.05)*smoothstep(0.0,6.0,hit.y);
  c *= .24+.76*smoothstep(.003,.038,frame);
  c += vec3(1.35,.073,.019)*(1.0-smoothstep(.002,.022,abs(fract((hit.x+hit.z)*.25)-.5)));
  if (hit.z>6.99 && abs(hit.x)<2.7 && hit.y<5.0) { c = vec3(.021,.032,.055); }
  if (hit.y<0.0 || hit.y>7.0) { c = vec3(.027,.04,.064); }
  if (r.y>.001) {
    float tr = (5.69-o.y)/r.y;
    if (tr>0.0 && tr<t) {
      float rad = length(o.xz+tr*r.xz);
      c += vec3(.51,.89,1.45)*(1.0-smoothstep(.04,.12,abs(rad-2.25)));
      c += vec3(1.86,.04,.015)*(1.0-smoothstep(.04,.12,abs(rad-3.22)));
    }
  }
  if (r.y<-.001) {
    float d = -o.y/r.y;
    float ring = length(o.xz+d*r.xz);
    if (d<t) { c += vec3(.91,.061,.015)*(1.0-smoothstep(.025,.099,abs(ring-4.88))); }
    vec2 board = abs(o.xz+((1.28-o.y)/r.y)*r.xz);
    if (o.y>1.28 && board.x<2.0 && board.y<1.28) {
      c = vec3(.29,.038,.046);
      if (board.x<1.0 && board.y<1.0) { c = vec3(.025,.05,.074); }
    }
  }
  return c+vec3(.04,.06,.08)*vnoise(p.xy+p.zy);
`;
// 2층 바닥을 통과하는 광선에만 유리 색과 가장자리 반사광을 입힌다.
const glass = /* glsl */ `
  if (p.y<=${CEILING}.0 || v.y>=-.001) { return color; }
  vec2 hit = p.xz+v.xz*((${CEILING}.0-p.y)/v.y);
  vec2 uv = abs(hit)/vec2(${GLASS.rx}.0,${GLASS.rz}.0);
  float rim = smoothstep(.88,1.0,max(uv.x,uv.y));
  float shine = pow(1.0+v.y,3.0);
  float streak = 1.0-smoothstep(.0,.6,abs(hit.x+.47*hit.y-2.1));
  return mix(color*vec3(.93,.994,1.0),vec3(.38,.75,.84),.046+.22*rim+.42*shine+.084*streak);
`;
const lighting = /* glsl */ `
  vec3 r = reflect(-v,n);
  if (m==25) { return throughGlass(paint.rgb,p,v); }
  if (m==27) { return reflectedRoom(p,r); }
  vec3 cold = vec3(.57,.82,1.0);
  vec3 hot = vec3(1.0,.245,.064);
  vec3 light = vec3(.26,.31,.39)+.11*n.y;
  vec3 spec = vec3(0.0);
  float ao = 1.0;
  float clearance = 7.0;
  float ceiling = 6.93;
  if (p.y>=6.76 && p.z> -31.0) {
    light = vec3(1.05,.89,.71);
  } else if (p.z<${END}) {
    vec3 d = vec3(0.0,5.6,${DUEL})-p;
    vec3 strip = vec3(6.8*(2.0*step(0.0,p.x)-1.0)-p.x,1.8-p.y,0.0);
    clearance = 7.0-max(abs(p.x),abs(p.z-(${DUEL})));
    vec3 neon = vec3(1.0,.046,.027);
    light += cold*pool(d,n,12.0)*1.27+neon*pool(strip,n,4.8);
    spec = neon*lodgeGlint(strip,r)+cold*lodgeGlint(d,r);
    if (p.y<.08 && n.y>.9) {
      float rad = length((p.xz-vec2(0.0,${DUEL}))+r.xz*(5.69/max(r.y,.01)));
      spec += neon*.39*(1.0-smoothstep(.02,.47,abs(rad-3.22)))+cold*.27*(1.0-smoothstep(.03,.42,abs(rad-2.25)));
    }
  } else if (p.z< -10.0) {
    vec3 lamp = vec3(-p.x,4.56-p.y,round((p.z+10.0)/3.025)*3.025-10.0-p.z);
    vec3 edge = vec3(2.46*(2.0*step(0.0,p.x)-1.0)-p.x,.38-p.y,0.0);
    ceiling = 5.07;
    clearance = 2.7-abs(p.x);
    // 아치의 두 기둥 밑과 지나는 조명의 흐린 반사. 실제 프레임 간격과 일치시킨다.
    if (p.y<.12 && n.y>.9) {
      ao *= .47+.53*smoothstep(.03,.71,length(vec2(clearance, lamp.z)));
      vec2 projected = p.xz+r.xz*(4.56/max(.06,r.y));
      float dz = abs(fract((projected.y+10.0)/3.025+.5)-.5)*3.025;
      float reflectedPanel = (1.0-smoothstep(.08,.63,dz))*(1.0-smoothstep(.86,1.65,abs(projected.x)));
      spec += cold*.51*reflectedPanel*smoothstep(${END},-33.8,projected.y)*(1.0-smoothstep(-10.0,-9.6,projected.y));
    }
    light += cold*pool(lamp,n,4.5)+hot*pool(edge,n,2.0);
    spec += cold*lodgeGlint(lamp,r)+hot*lodgeGlint(edge,r);
  } else {
    vec2 a = abs(p.xz);
    vec2 nearest = vec2(3.83,9.24);
    if (a.x>a.y) { nearest = nearest.yx; }
    clearance = 10.5-length(a);
    vec2 quadrant = 2.0*step(vec2(0.0),p.xz)-1.0;
    vec3 lantern = vec3(nearest.x*quadrant.x,3.4,nearest.y*quadrant.y)-p;
    vec3 sky = vec3(-p.x,7.2-p.y,-p.z);
    light += cold*pool(sky,n,11.5)+hot*pool(lantern,n,4.7)*(1.36+.052*sin(time*4.0+p.x));
    spec = hot*lodgeGlint(lantern,r)*1.6+cold*lodgeGlint(sky,r)*.54;
    if (p.y<.1 && n.y>.9) {
      vec2 atGlass = abs(p.xz+r.xz*(7.0/max(.01,r.y)))/vec2(6.0,4.0);
      spec += cold*.17*(1.0-smoothstep(.77,1.18,max(atGlass.x,atGlass.y)));
      vec2 poolEdge = abs(p.xz)-vec2(6.0,4.0);
      light += cold*.16*(1.0-smoothstep(-1.5,2.7,max(poolEdge.x,poolEdge.y)));
    }
  }
  if (m>=21 && m<=26 && p.y<6.76) {
    float base = 1.0-smoothstep(.0,.84,min(p.y,ceiling-p.y));
    float wall = 1.0-smoothstep(.02,1.23,clearance);
    ao *= 1.0-.38*wall*abs(n.y)-.39*base*(1.0-abs(n.y));
    if (p.y<1.62 && n.y>.65) { ao *= footContact(p,playerPos); }
    if (m==26) {
      // 골재의 광택 변화로 축축한 얼룩과 바닥 부근의 붉은 녹물을 분리한다.
      float damp = smoothstep(.078,.16,paint.a)*(.47+.53*base);
      light *= 1.0-.22*damp;
      light += hot*(1.0-abs(n.y))*base*.16;
      spec *= 1.0+1.52*damp;
    }
  }
  float rim = pow(1.0-clamp(dot(n,v),0.0,1.0),3.0);
  if (m<21) { light += vec3(.26,.22,.19); }
  return throughGlass((paint.rgb*light+paint.a*(spec*.54+cold*rim*.13))*ao,p,v);
`;
export const blockGL = `
vec3 throughGlass(vec3 color,vec3 p,vec3 v) {${glass}}
vec3 reflectedRoom(vec3 p,vec3 r) {${reflection}}
vec3 blockLight(int m,vec4 paint,vec3 p,vec3 n,vec3 v,vec3 playerPos,float time) {${lighting}}
`;
export const blockGPU = `
fn throughGlass(color:vec3f,p:vec3f,v:vec3f) -> vec3f {${wgsl(glass)}}
fn reflectedRoom(p:vec3f,r:vec3f) -> vec3f {${wgsl(reflection)}}
fn blockLight(m:i32,paint:vec4f,p:vec3f,n:vec3f,v:vec3f,playerPos:vec3f,time:f32) -> vec3f {${wgsl(lighting)}}
`;
