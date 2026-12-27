// 100% 코드로 만든 3D 달토끼 야구장 & 투구/타격 애니메이션 (WebGL2 + 2D 폴백)
import { webgl } from './webgl.js';
import { Mesh, xf, box, cyl, sphere, lathe, torus } from './mesh.js';
import { rabbitBody, rabbitHead, rabbitEar, rabbitLeg, rabbitPaintGL } from './rabbit.js';
import { rabbitScale } from './growth.js';
import { lambMeshes } from './lamb.js';

const HOME_Z = 5.2;
const MOUND_Z = -1.2;

function mat4Identity() {
  return new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]);
}
function mat4Mul(a, b) {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    const b0 = b[c*4], b1 = b[c*4+1], b2 = b[c*4+2], b3 = b[c*4+3];
    o[c*4]   = a[0]*b0 + a[4]*b1 + a[8]*b2 + a[12]*b3;
    o[c*4+1] = a[1]*b0 + a[5]*b1 + a[9]*b2 + a[13]*b3;
    o[c*4+2] = a[2]*b0 + a[6]*b1 + a[10]*b2 + a[14]*b3;
    o[c*4+3] = a[3]*b0 + a[7]*b1 + a[11]*b2 + a[15]*b3;
  }
  return o;
}
function mat4Perspective(fovRad, aspect, near, far) {
  const f = 1 / Math.tan(fovRad / 2), nf = 1 / (near - far);
  return new Float32Array([f/aspect,0,0,0, 0,f,0,0, 0,0,(far+near)*nf,-1, 0,0,2*far*near*nf,0]);
}
function mat4Ortho(l, r, b, t, n, f) {
  return new Float32Array([
    2/(r-l),0,0,0, 0,2/(t-b),0,0, 0,0,-2/(f-n),0,
    -(r+l)/(r-l),-(t+b)/(t-b),-(f+n)/(f-n),1,
  ]);
}
function mat4LookAt(eye, target, up = [0,1,0]) {
  let zx = eye[0]-target[0], zy = eye[1]-target[1], zz = eye[2]-target[2];
  const zl = Math.hypot(zx, zy, zz) || 1; zx /= zl; zy /= zl; zz /= zl;
  let xx = up[1]*zz - up[2]*zy, xy = up[2]*zx - up[0]*zz, xz = up[0]*zy - up[1]*zx;
  const xl = Math.hypot(xx, xy, xz) || 1; xx /= xl; xy /= xl; xz /= xl;
  const yx = zy*xz - zz*xy, yy = zz*xx - zx*xz, yz = zx*xy - zy*xx;
  return new Float32Array([
    xx,yx,zx,0, xy,yy,zy,0, xz,yz,zz,0,
    -(xx*eye[0]+xy*eye[1]+xz*eye[2]),
    -(yx*eye[0]+yy*eye[1]+yz*eye[2]),
    -(zx*eye[0]+zy*eye[1]+zz*eye[2]), 1,
  ]);
}
function mat4TRS(x, y, z, yaw = 0, pitch = 0, roll = 0, sx = 1, sy = sx, sz = sx) {
  const cy = Math.cos(yaw), syr = Math.sin(yaw);
  const cx = Math.cos(pitch), sxr = Math.sin(pitch);
  const cz = Math.cos(roll), szr = Math.sin(roll);
  const r00 = cy*cz + syr*sxr*szr, r01 = -cy*szr + syr*sxr*cz, r02 = syr*cx;
  const r10 = cx*szr,              r11 = cx*cz,                r12 = -sxr;
  const r20 = -syr*cz + cy*sxr*szr, r21 = syr*szr + cy*sxr*cz, r22 = cy*cx;
  return new Float32Array([
    r00*sx, r10*sx, r20*sx, 0,
    r01*sy, r11*sy, r21*sy, 0,
    r02*sz, r12*sz, r22*sz, 0,
    x, y, z, 1,
  ]);
}

const VS = `#version 300 es
layout(location=0) in vec3 vertex;
layout(location=1) in vec3 normal;
layout(location=2) in vec4 paint;
uniform mat4 uModel, uVP, uLightVP;
uniform int uLook;
uniform bool uDepth;
${rabbitPaintGL}
out vec3 vPos, vNorm, vLight;
out vec4 vTint;
void main() {
  vec4 wp = uModel * vec4(vertex, 1.0);
  vPos = wp.xyz;
  vNorm = normalize(mat3(uModel) * normal);
  vTint = paint;
  if (uLook >= 0) {
    int mat = int(paint.a + 0.5);
    vTint = vec4(rabbitPaint(mat, paint.rgb, uLook), mat == 17 ? 9.0 : 8.0);
  }
  vec4 lp = uLightVP * wp;
  vLight = lp.xyz / lp.w;
  gl_Position = uDepth ? lp : (uVP * wp);
}`;

const FS = `#version 300 es
precision highp float;
precision highp sampler2DShadow;
in vec3 vPos, vNorm, vLight;
in vec4 vTint;
uniform vec3 uCamPos;
uniform bool uDepth;
uniform sampler2DShadow uSun;
out vec4 frag;

float hash(vec2 p) {
  vec3 a = fract(p.xyx * vec3(0.1031, 0.103, 0.0973));
  a += dot(a, a.yzx + 33.33);
  return fract((a.x + a.y) * a.z);
}
float softShadow(vec3 n) {
  vec3 uv = vLight * 0.5 + 0.5;
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0 || uv.z > 1.0) return 1.0;
  float vis = 0.0;
  vec2 r = vec2(0.00052, 0.0);
  uv.z -= (0.0014 + 0.0022 * (1.0 - max(0.0, n.y)));
  for (int i = 0; i < 12; i++) {
    vis += texture(uSun, uv + vec3(r * sqrt(float(i) + 0.1) * 2.1, 0.0));
    r = mat2(-0.737, 0.676, -0.676, -0.737) * r;
  }
  return vis / 12.0;
}
float lineMask(float d, float w) {
  float px = max(fwidth(d), 0.012);
  return 1.0 - smoothstep(w, w + px * 1.4, abs(d));
}
vec3 fieldColor(vec2 xz) {
  float noise = (hash(floor(xz * 18.0)) - 0.5) * 0.035 + (hash(gl_FragCoord.xy) - 0.5) * 0.015;
  vec2 fromHome = vec2(xz.x, ${HOME_Z.toFixed(2)} - xz.y);
  float distHome = length(fromHome), absX = abs(fromHome.x), forward = fromHome.y;

  float stripeA = smoothstep(-0.18, 0.18, sin(xz.x * 1.65));
  float stripeB = smoothstep(-0.18, 0.18, sin(xz.y * 1.65));
  float mow = mix(stripeA, 0.5 + 0.5 * (stripeA - 0.5) * (stripeB - 0.5) * 2.0, 0.35);
  vec3 grass = mix(vec3(0.115, 0.445, 0.215), vec3(0.165, 0.555, 0.265), mow) + noise * 0.6;
  bool fair = (forward >= absX - 0.08) && (forward >= -0.2);
  vec3 foulGrass = mix(vec3(0.082, 0.33, 0.175), vec3(0.11, 0.39, 0.205), stripeA) + noise * 0.5;
  vec3 c = fair ? grass : foulGrass;

  vec3 dirt = vec3(0.68, 0.44, 0.255) + noise * 1.2;
  vec3 track = vec3(0.56, 0.355, 0.215) + noise * 1.1;
  float warn = smoothstep(17.3, 17.65, distHome) * (1.0 - smoothstep(19.45, 19.8, distHome));
  if (forward > absX - 1.2) c = mix(c, track, warn);
  c = mix(c, vec3(0.09, 0.11, 0.18) + noise * 0.4, smoothstep(19.55, 19.85, distHome));

  vec2 dCenter = xz - vec2(0.0, -0.2);
  float diamond = (abs(dCenter.x) + abs(dCenter.y)) / 5.4;
  float infieldArc = length(xz - vec2(0.0, -1.2));
  float outerDirt = (1.0 - smoothstep(8.2, 8.5, infieldArc)) * smoothstep(-0.4, 0.1, forward - absX + 0.55);
  float innerGrass = 1.0 - smoothstep(0.84, 0.90, diamond);
  float basePath = (1.0 - smoothstep(0.09, 0.15, abs(diamond - 1.0))) * (1.0 - smoothstep(5.9, 6.2, abs(dCenter.x) + abs(dCenter.y)));
  float dirtMask = clamp(max(outerDirt * (1.0 - innerGrass), basePath), 0.0, 1.0);
  float homeCircle = 1.0 - smoothstep(2.15, 2.35, distHome);
  float moundCircle = 1.0 - smoothstep(1.38, 1.56, length(xz - vec2(0.0, ${MOUND_Z.toFixed(2)})));
  c = mix(c, dirt, max(dirtMask, max(homeCircle, moundCircle)));

  float dFoul = abs(forward - absX) * 0.7071;
  float foulLine = lineMask(dFoul, 0.065) * step(0.15, forward) * (1.0 - smoothstep(19.35, 19.55, distHome));
  float boxMask = 0.0;
  for (int s = -1; s <= 1; s += 2) {
    vec2 bp = xz - vec2(float(s) * 1.05, ${HOME_Z.toFixed(2)} - 0.06);
    vec2 q = abs(bp) - vec2(0.56, 0.92);
    boxMask = max(boxMask, lineMask(abs(max(q.x, q.y)), 0.04) * step(max(q.x, q.y), 0.08));
  }
  vec2 cp = xz - vec2(0.0, ${HOME_Z.toFixed(2)} + 1.05);
  vec2 cq = abs(cp) - vec2(0.62, 0.45);
  float catchBox = lineMask(abs(max(cq.x, cq.y)), 0.036) * step(max(cq.x, cq.y), 0.07);
  float onDeck = lineMask(length(vec2(abs(xz.x) - 5.2, xz.y - 4.7)) - 0.85, 0.045);
  float chalk = clamp(max(max(foulLine, boxMask), max(catchBox, onDeck * 0.7)), 0.0, 1.0);
  return mix(c, vec3(0.96, 0.97, 0.95), chalk * 0.92);
}

void main() {
  if (uDepth) { frag = vec4(1.0); return; }
  int m = int(vTint.a + 0.5);
  if (m == 6) { frag = vec4(vTint.rgb, 1.0); return; }

  vec3 n = normalize(vNorm);
  vec3 v = normalize(uCamPos - vPos);
  vec3 l = normalize(vec3(-0.42, 0.82, 0.38));
  vec3 l2 = normalize(vec3(0.55, 0.62, -0.52));
  float vis = softShadow(n);

  if (m == 20) {
    vec3 fc = fieldColor(vPos.xz);
    float lam = max(dot(n, l), 0.0);
    float spot = 0.82 + 0.24 * exp(-dot(vPos.xz - vec2(0.0, 1.2), vPos.xz - vec2(0.0, 1.2)) * 0.006);
    vec3 lit = fc * (vec3(0.46, 0.48, 0.56) + (0.22 + 0.78 * vis) * lam * vec3(0.76, 0.69, 0.58)) * spot;
    lit = mix(lit, vec3(0.11, 0.14, 0.27), smoothstep(24.0, 48.0, length(vPos.xz)));
    frag = vec4(lit, 1.0);
    return;
  }

  vec3 c = vTint.rgb;
  float lambert = max(dot(n, l), 0.0), fill = max(dot(n, l2), 0.0);
  float fres = pow(1.0 - max(0.0, dot(v, n)), 3.0);

  if (m == 8 || m == 9) {
    vec3 fur = c * (0.68 + 0.22 * n.y + 0.34 * lambert + 0.12 * fill) * (0.68 + 0.32 * vis);
    if (m == 9) fur += vec3(0.78) * pow(max(0.0, dot(n, normalize(v + vec3(-0.25, 0.55, 0.25)))), 85.0);
    else fur += vec3(0.08, 0.075, 0.09) * fres;
    frag = vec4(sqrt(fur / (0.78 + 0.52 * fur)), 1.0);
    return;
  }
  if (m == 3) c *= 1.0 + sin(vPos.y * 55.0 + vPos.x * 22.0) * 0.06;

  vec3 lit = c * (vec3(0.42, 0.44, 0.53) + n.y * 0.14 + (0.18 + 0.82 * vis) * lambert * vec3(0.72, 0.66, 0.56) + fill * vec3(0.16, 0.18, 0.24));
  if (m == 2) {
    float spec = pow(max(0.0, dot(n, normalize(l + v))), 48.0);
    lit += vec3(0.95, 0.94, 0.9) * spec * (0.35 + 0.65 * vis) + vec3(0.22, 0.28, 0.4) * fres;
  }
  frag = vec4(lit, 1.0);
}`;

function buildGroundMesh() {
  const m = new Mesh(), s = 44;
  const a = m.vert([-s,0,-s],[0,1,0],[0.2,0.5,0.2],20);
  const b = m.vert([s,0,-s],[0,1,0],[0.2,0.5,0.2],20);
  const c = m.vert([s,0,s],[0,1,0],[0.2,0.5,0.2],20);
  const d = m.vert([-s,0,s],[0,1,0],[0.2,0.5,0.2],20);
  m.tri(a,c,b); m.tri(a,d,c);
  return m;
}

function buildStadiumProps() {
  const m = new Mesh();
  const dirt = [0.68,0.44,0.255], white = [0.96,0.96,0.94], fenceGreen = [0.09,0.34,0.22];
  const yellow = [0.98,0.82,0.18], steel = [0.35,0.39,0.48], stand = [0.16,0.21,0.35], boardBg = [0.08,0.11,0.22];

  m.merge(lathe([[1.48,0.0],[1.08,0.11],[0.62,0.215],[0.01,0.22]], 32, dirt, 0), xf(0,0,MOUND_Z));
  m.merge(box(0.66,0.04,0.18,white,0), xf(0,0.215,MOUND_Z));
  m.merge(box(0.52,0.035,0.32,white,0), xf(0,0,HOME_Z-0.12));
  m.merge(box(0.37,0.035,0.37,white,0), xf(0,0,HOME_Z+0.04,Math.PI/4));
  for (const [bx,bz] of [[5.4,-0.2],[0,-5.6],[-5.4,-0.2]]) m.merge(box(0.56,0.07,0.56,white,0), xf(bx,0,bz,Math.PI/4));

  const R = 19.6, segs = 28, startA = -Math.PI*0.285, endA = Math.PI*0.285;
  const seatPalette = [[0.95,0.42,0.42],[0.38,0.78,0.95],[0.98,0.82,0.32],[0.52,0.92,0.74],[0.88,0.62,0.96]];
  for (let i = 0; i < segs; i++) {
    const a0 = startA + ((endA-startA)*i)/segs, a1 = startA + ((endA-startA)*(i+1))/segs, am = (a0+a1)*0.5;
    const segW = 2*R*Math.sin((a1-a0)*0.5)+0.06, fx = Math.sin(am)*R, fz = HOME_Z-Math.cos(am)*R;
    m.merge(box(segW,1.5,0.42,fenceGreen,0), xf(fx,0,fz,-am));
    m.merge(box(segW,0.18,0.48,yellow,2), xf(fx,1.5,fz,-am));
    for (let tier = 0; tier < 3; tier++) {
      const rt = R+1.15+tier*1.1, sx = Math.sin(am)*rt, sz = HOME_Z-Math.cos(am)*rt;
      const tw = 2*rt*Math.sin((a1-a0)*0.5)+0.06;
      m.merge(box(tw,0.65+tier*0.62,1.05,stand,0), xf(sx,0,sz,-am));
      if ((i+tier)%2===0) m.merge(sphere(0.22,6,seatPalette[(i*3+tier*2)%seatPalette.length],0), xf(sx,0.86+tier*0.62,sz));
    }
  }
  for (const s of [-1,1]) {
    const a = s*(Math.PI*0.25), px = Math.sin(a)*R, pz = HOME_Z-Math.cos(a)*R;
    m.merge(cyl(0.11,0.08,7.8,10,yellow,2), xf(px,0,pz));
    m.merge(box(0.55,2.2,0.06,[0.99,0.88,0.28],2), xf(px-s*0.26,5.2,pz+0.26,-a));
  }
  for (const a of [-0.52,-0.23,0.23,0.52]) {
    const rt = R+3.6, tx = Math.sin(a)*rt, tz = HOME_Z-Math.cos(a)*rt;
    m.merge(cyl(0.24,0.15,7.6,10,steel,0), xf(tx,0,tz));
    m.merge(box(2.9,1.35,0.34,[0.18,0.21,0.3],0), xf(tx,7.1,tz,-a));
    m.merge(box(2.55,1.02,0.12,[1.0,0.98,0.90],6), xf(tx-Math.sin(a)*0.22,7.26,tz+Math.cos(a)*0.22,-a));
  }
  const sbZ = HOME_Z-(R+2.4);
  m.merge(cyl(0.24,0.22,3.8,10,steel,0), xf(-3.1,0,sbZ));
  m.merge(cyl(0.24,0.22,3.8,10,steel,0), xf(3.1,0,sbZ));
  m.merge(box(8.8,3.4,0.55,boardBg,0), xf(0,3.4,sbZ));
  m.merge(box(9.1,0.24,0.65,yellow,2), xf(0,6.75,sbZ));
  m.merge(box(8.2,2.55,0.1,[0.13,0.20,0.34],0), xf(0,3.82,sbZ+0.28));
  m.merge(sphere(0.45,10,white,2), xf(0,7.32,sbZ));
  for (let k = -3; k <= 3; k++) {
    const col = k < -1 ? [0.99,0.85,0.3] : k < 2 ? [0.46,0.95,0.78] : [0.99,0.48,0.54];
    m.merge(box(0.42,0.24,0.08,col,6), xf(k*0.98,5.55,sbZ+0.34));
    m.merge(box(0.68,0.18,0.08,[0.72,0.84,1.0],6), xf(k*0.98,4.75,sbZ+0.34));
    m.merge(box(0.55,0.18,0.08,[0.95,0.88,0.62],6), xf(k*0.98,4.18,sbZ+0.34));
  }
  return m;
}

function buildRabbitRig() {
  const body = new Mesh();
  body.merge(rabbitBody(true), xf(0,0,0));
  const backLeg = rabbitLeg(true, true);
  body.merge(backLeg, xf(-0.242,0.38,-0.201,-0.072));
  body.merge(backLeg, xf(0.242,0.38,-0.201,0.072));

  const head = new Mesh();
  head.merge(rabbitHead(true), xf(0,0,0,0,1,1,1,-0.04));
  const ear = rabbitEar(true);
  for (const side of [-1,1]) head.merge(ear, xf(side*0.095,0.16,-0.06,side*0.24,1,1,1,-0.18));

  return { body, head, front: rabbitLeg(false, true) };
}

function buildEquipment() {
  const makeCap = (color, visor) => {
    const cap = new Mesh();
    cap.merge(lathe([[0.23,-0.02],[0.225,0.045],[0.165,0.12],[0.01,0.145]], 24, color, 2), xf(0,0.13,0.02));
    cap.merge(box(0.28,0.032,0.24,visor,2), xf(0,0.135,0.22,0,1,1,1,0.12));
    cap.merge(sphere(0.038,8,[0.99,0.9,0.45],2), xf(0,0.28,0.02));
    return cap;
  };
  const bat = new Mesh();
  bat.merge(lathe([[0.042,0],[0.025,0.04],[0.024,0.36],[0.048,0.72],[0.068,1.08],[0.064,1.24],[0.01,1.28]], 18, [0.86,0.64,0.36], 3), xf(0,0,0));
  bat.merge(cyl(0.029,0.028,0.32,14,[0.14,0.15,0.22],0), xf(0,0.03,0));

  const ball = new Mesh();
  ball.merge(sphere(0.145,14,[0.98,0.97,0.94],2), xf(0,0,0));
  ball.merge(torus(0.141,0.012,24,6,[0.88,0.16,0.18],0), xf(0,0,0,0.45,1,1,1,0.65));
  ball.merge(torus(0.141,0.012,24,6,[0.88,0.16,0.18],0), xf(0,0,0,-0.45,1,1,1,-0.65));

  const glove = new Mesh();
  glove.merge(sphere(0.15,10,[0.58,0.31,0.14],0), xf(0,-0.34,0.05,0,1.15,0.95,0.72));

  return {
    capBlue: makeCap([0.16,0.58,0.88],[0.1,0.38,0.65]),
    capRed: makeCap([0.88,0.28,0.36],[0.64,0.16,0.24]),
    bat, ball, glove,
    spark: sphere(0.11,8,[1.0,0.92,0.45],6),
    sparkMint: sphere(0.085,8,[0.52,0.98,0.85],6),
  };
}

const quadBezier = (p0, p1, p2, t) => {
  const u = 1 - t;
  return [u*u*p0[0]+2*u*t*p1[0]+t*t*p2[0], u*u*p0[1]+2*u*t*p1[1]+t*t*p2[1], u*u*p0[2]+2*u*t*p1[2]+t*t*p2[2]];
};
const clamp01 = x => Math.max(0, Math.min(1, x));
const easeOutCubic = t => 1 - (1 - t) ** 3;
const easeInOutQuad = t => (t < 0.5 ? 2*t*t : 1 - (-2*t + 2) ** 2 / 2);

export function createStadiumStage(canvas, { lambs = [] } = {}) {
  // 외형은 나/상대 순서로 고정하고 공수 교대 때 역할만 바꾼다.
  const players = [!!lambs[0], !!lambs[1]];
  const gl = webgl(canvas,{ alpha: true, antialias: true });
  if (!gl) return createFallback2D(canvas, players);

  let program, shadowFb, shadowTex, meshes, rafId = 0, disposed = false;
  const resources = [];
  const state = { viewMode: 'broadcast', batterLook: 65, pitcherLook: 19, batterIsPlayer: true, action: null };

  try {
    program = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh));
      gl.attachShader(program, sh); gl.deleteShader(sh);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);

    const shadowSize = 1536;
    shadowFb = gl.createFramebuffer();
    shadowTex = gl.createTexture();
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFb);
    gl.bindTexture(gl.TEXTURE_2D, shadowTex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, shadowSize, shadowSize);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadowTex, 0);
    gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.enable(gl.DEPTH_TEST);

    const loc = n => gl.getUniformLocation(program, n);
    const uModel = loc('uModel'), uLook = loc('uLook');
    function upload(mesh) {
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(mesh.v), gl.STATIC_DRAW);
      const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(mesh.i), gl.STATIC_DRAW);
      for (let k = 0; k < 3; k++) { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, k===2?4:3, gl.FLOAT, false, 40, k*12); }
      resources.push(() => { gl.deleteBuffer(vb); gl.deleteBuffer(ib); gl.deleteVertexArray(vao); });
      const count = mesh.i.length;
      return (modelMat, lookVal = -1) => {
        gl.uniformMatrix4fv(uModel, false, modelMat);
        gl.uniform1i(uLook, lookVal);
        gl.bindVertexArray(vao);
        gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0);
      };
    }

    const uploadParts = parts => Object.fromEntries(Object.entries(parts).map(([name, mesh]) => [name, upload(mesh)]));
    meshes = {
      shadowSize, uVP: loc('uVP'), uLightVP: loc('uLightVP'), uDepth: loc('uDepth'), uCamPos: loc('uCamPos'),
      ground: upload(buildGroundMesh()), props: upload(buildStadiumProps()),
      ...uploadParts(buildEquipment()),
      rabbit: players.includes(false) ? uploadParts(buildRabbitRig()) : null,
      lamb: players.includes(true) ? uploadParts(lambMeshes(false)) : null,
    };
  } catch (e) {
    console.warn('3D 야구장을 2D로 표시합니다.', e);
    return createFallback2D(canvas, players);
  }

  const lightVP = mat4Mul(mat4Ortho(-17,17,-15,17,1,60), mat4LookAt([-12,24,11],[0,0,-2]));

  function drawPlayer(cmds, o, lamb, time) {
    const rig = lamb ? meshes.lamb : meshes.rabbit;
    const root = mat4TRS(o.x, o.y, o.z, o.yaw, o.pitch, o.roll, o.scale);
    // 양털은 정점 고유색을 쓰며 눈은 토끼와 같은 각막 재질(17)이다.
    cmds.push(() => rig.body(root, o.look));
    const headM = mat4Mul(root, mat4TRS(0, lamb ? 1.097 : 1.03, lamb ? 0.431 : 0.35, o.headYaw, o.headPitch, o.headRoll));
    cmds.push(() => rig.head(headM, o.look));
    if (lamb) {
      // 상체가 기울어도 뒷발굽은 바닥 기준으로 딛고, 점프할 때만 접는다.
      const stance = mat4TRS(o.x, o.y, o.z, o.yaw, 0, 0, o.scale);
      const jump = clamp01((o.y - (o.withGlove ? 0.22 : 0)) * 2);
      for (const side of [-1, 1]) {
        const back = mat4Mul(stance, mat4TRS(side*0.184, 0.526, -0.359, side*0.045, jump*(0.53 + side*0.13)));
        const droop = 1.78 + 0.063*Math.sin(time*2.6 + side) - 0.21*jump;
        const ear = mat4Mul(headM, mat4TRS(side*0.313, 0.053, 0.083, 0, 0.18, -side*droop));
        cmds.push(() => rig.back(back, o.look), () => rig.ear(ear, o.look));
      }
    }
    const cap = lamb ? mat4Mul(headM, mat4TRS(0, 0.16, 0, 0, 0, 0, 1.23)) : headM;
    cmds.push(() => (o.cap === 'blue' ? meshes.capBlue : meshes.capRed)(cap));
    const armX = lamb ? 0.24 : 0.19, armY = lamb ? 0.59 : 0.56, armZ = lamb ? 0.36 : 0.32;
    // 발굽을 높이 들 때는 공과 글러브가 볼을 파고들지 않게 벌린다.
    const spread = lamb ? 0.58 * clamp01(-o.rightArmPitch - 1.5) : 0;
    const lArmM = mat4Mul(root, mat4TRS(-armX, armY, armZ, 0, o.leftArmPitch, 0.14 + spread));
    cmds.push(() => rig.front(lArmM, o.look));
    if (o.withGlove) {
      const glove = lamb ? mat4Mul(lArmM, mat4TRS(0, -0.14, 0)) : lArmM;
      cmds.push(() => meshes.glove(glove));
    }
    const rArmM = mat4Mul(root, mat4TRS(armX, armY, armZ, 0, o.rightArmPitch, (o.rightArmRoll ?? -0.14) - spread));
    cmds.push(() => rig.front(rArmM, o.look));
    if (o.withBat) {
      const batM = mat4Mul(rArmM, mat4TRS(0.02, lamb ? -0.49 : -0.36, 0.08, o.batExtraYaw, o.batPitch, o.batRoll, 1.06));
      cmds.push(() => meshes.bat(batM));
    }
    return rArmM;
  }

  function frame(nowMs) {
    if (disposed) return;
    rafId = requestAnimationFrame(frame);
    if (gl.isContextLost()) return;
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.floor(rect.width)), h = Math.max(1, Math.floor(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w*dpr) || canvas.height !== Math.round(h*dpr)) {
      canvas.width = Math.round(w*dpr); canvas.height = Math.round(h*dpr);
    }

    const tSec = nowMs * 0.001, act = state.action;
    let p = 0;
    if (act) {
      p = (nowMs - act.startedAt) * 0.001;
      if (!act.impactFired && p >= 0.72) { act.impactFired = true; act.onImpact?.(); }
      if (!act.doneFired && p >= act.duration) { act.doneFired = true; const done = act.onDone; state.action = null; done?.(); }
    }

    const batterScale = 1.26 * rabbitScale(state.batterLook, 0);
    const pitcherScale = 1.24 * rabbitScale(state.pitcherLook, 0);
    const idleBreath = Math.sin(tSec * 2.4);

    const pitcherPose = {
      x: 0, y: 0.22 + Math.abs(Math.sin(tSec * 2.1)) * 0.02, z: MOUND_Z, yaw: 0,
      pitch: 0.03 * idleBreath, roll: 0, scale: pitcherScale, look: state.pitcherLook,
      headYaw: Math.sin(tSec * 1.1) * 0.08, headPitch: 0.04,
      leftArmPitch: -0.55, rightArmPitch: -0.45,
      cap: state.batterIsPlayer ? 'red' : 'blue', withGlove: true,
    };
    const batterPose = {
      x: -1.04, y: 0, z: HOME_Z - 0.08, yaw: 1.48,
      pitch: 0.02 * Math.sin(tSec * 2.8), roll: 0, scale: batterScale, look: state.batterLook,
      headYaw: -0.68, headPitch: 0.03,
      leftArmPitch: -0.82, rightArmPitch: -1.15 + Math.sin(tSec * 3.8) * 0.08, rightArmRoll: -0.35,
      cap: state.batterIsPlayer ? 'blue' : 'red', withBat: true,
      batExtraYaw: 0.35, batPitch: 0.32 + Math.sin(tSec * 3.8) * 0.14, batRoll: -0.42,
    };

    let ballPos = [0.22, 0.92, MOUND_Z + 0.35], ballSpin = tSec * 3, ballVisible = true;
    const trails = [];
    let camEye = state.viewMode === 'broadcast' ? [2.45, 4.75, 12.1] : [0, 11.4, 15.6];
    let camTarget = state.viewMode === 'broadcast' ? [-0.25, 1.55, -2.0] : [0, 0.2, -2.5];

    if (act) {
      const kind = act.kind;
      if (p < 0.32) {
        const u = easeInOutQuad(p / 0.32);
        pitcherPose.pitch = -0.26 * u; pitcherPose.yaw = -0.35 * u;
        pitcherPose.y = 0.22 + 0.14 * Math.sin(u * Math.PI);
        pitcherPose.rightArmPitch = -0.45 - 2.25 * u; pitcherPose.leftArmPitch = -0.55 - 0.45 * u;
        ballPos = [0.26 + 0.22*u, 0.95 + 0.62*u, MOUND_Z + 0.25 - 0.35*u];
      } else if (p < 0.72) {
        const u = (p - 0.32) / 0.40, follow = clamp01(u * 2.2);
        pitcherPose.pitch = -0.26 + 0.56 * easeOutCubic(follow);
        pitcherPose.yaw = -0.35 + 0.72 * easeOutCubic(follow);
        pitcherPose.z = MOUND_Z + 0.42 * easeOutCubic(follow);
        pitcherPose.rightArmPitch = -2.7 + 3.2 * easeOutCubic(follow);
        const start = [0.22, 1.25, MOUND_Z + 0.55];
        const end = kind === 'ball' ? [0.68, 0.85, HOME_Z + 0.25] : [0.02, 0.96, HOME_Z - 0.02];
        const mid = [kind === 'ball' ? 0.52 : -0.18, 1.48, (MOUND_Z + HOME_Z) * 0.5];
        ballPos = quadBezier(start, mid, end, u); ballSpin = p * 26;
        for (let k = 1; k <= 4; k++) trails.push({ pos: quadBezier(start, mid, end, Math.max(0, u - k*0.065)), scale: 0.58 - k*0.09, gold: false });
        if (p > 0.52) {
          const load = clamp01((p - 0.52) / 0.2);
          batterPose.yaw = 1.48 + 0.35 * load; batterPose.batPitch = 0.32 + 0.38 * load;
        }
      } else {
        const q = p - 0.72;
        pitcherPose.z = MOUND_Z + 0.42 * Math.max(0, 1 - q*0.8);
        pitcherPose.pitch = 0.2 * Math.max(0, 1 - q*1.3);
        if (kind === 'homerun') {
          const sw = clamp01(q / 0.24);
          batterPose.yaw = 1.83 - 3.05 * easeOutCubic(sw); batterPose.rightArmPitch = -1.25 + 0.55*sw;
          batterPose.batExtraYaw = 0.35 + 1.1*sw; batterPose.batPitch = 1.45; batterPose.batRoll = -0.15;
          const fly = clamp01(q / 1.55);
          const p0 = [0.02, 0.96, HOME_Z - 0.02], p1 = [-0.6, 14.5, -7.0], p2 = [-1.4, 7.5, -24.5];
          ballPos = quadBezier(p0, p1, p2, fly); ballSpin = p * 34;
          for (let k = 1; k <= 8; k++) trails.push({ pos: quadBezier(p0, p1, p2, Math.max(0, fly - k*0.036)), scale: 1.0 - k*0.09, gold: true });
          const shake = q < 0.16 ? Math.sin(q * 85) * 0.14 * (1 - q / 0.16) : 0;
          camEye = [camEye[0] + shake, camEye[1] + fly*0.65, camEye[2] + fly*0.4];
          camTarget = [camTarget[0] - fly*0.5, camTarget[1] + 2.8*Math.sin(fly*Math.PI*0.85), camTarget[2] - fly*5.2];
          if (q > 0.45) {
            const cel = q - 0.45;
            batterPose.y = Math.abs(Math.sin(cel * 7.2)) * 0.85; batterPose.yaw = -1.22 + cel * 4.8;
            batterPose.leftArmPitch = -2.6; batterPose.rightArmPitch = -2.6; batterPose.batPitch = 0.1;
            pitcherPose.headPitch = 0.42; pitcherPose.pitch = 0.16;
          }
        } else if (kind === 'strike') {
          const sw = clamp01(q / 0.24);
          batterPose.yaw = 1.83 - 2.75 * easeOutCubic(sw); batterPose.batPitch = 1.42; batterPose.batRoll = -0.15;
          const fly = clamp01(q / 1.05);
          const p0 = [0.02, 0.96, HOME_Z - 0.02], p1 = [3.4, 5.4, -3.5], p2 = [6.8, 0.3, -12.2];
          ballPos = quadBezier(p0, p1, p2, fly); ballSpin = p * 28;
          for (let k = 1; k <= 6; k++) trails.push({ pos: quadBezier(p0, p1, p2, Math.max(0, fly - k*0.045)), scale: 0.75 - k*0.08, gold: false });
          if (q > 0.35) batterPose.y = Math.abs(Math.sin((q - 0.35) * 6.5)) * 0.36;
        } else if (kind === 'ball') {
          const chk = Math.sin(clamp01(q / 0.45) * Math.PI);
          batterPose.yaw = 1.48 - 0.48 * chk; batterPose.headRoll = 0.28 * clamp01(q / 0.4); batterPose.batPitch = 0.55 + 0.3*chk;
          const pass = clamp01(q / 0.55);
          ballPos = [0.68 + 0.35*pass, 0.85 - 0.25*pass, HOME_Z + 0.25 + 3.2*pass];
          if (pass >= 1) ballVisible = false;
        } else {
          const sw = clamp01(q / 0.26);
          batterPose.yaw = 1.83 - 3.35 * easeOutCubic(sw); batterPose.batPitch = 1.48;
          batterPose.roll = Math.sin(clamp01(q / 0.7) * Math.PI) * 0.24;
          if (q > 0.35) batterPose.headPitch = 0.32;
          const pass = clamp01(q / 0.42);
          ballPos = [0.02, 0.96 - 0.15*pass, HOME_Z - 0.02 + 3.6*pass];
          if (pass >= 1) ballVisible = false;
          if (q > 0.25) {
            const cel = q - 0.25;
            pitcherPose.y = 0.22 + Math.abs(Math.sin(cel * 7.5)) * 0.45;
            pitcherPose.rightArmPitch = -2.4; pitcherPose.leftArmPitch = -2.2;
          }
        }
      }
    }

    const cmds = [
      () => meshes.ground(mat4Identity(), -1),
      () => meshes.props(mat4Identity(), -1),
    ];
    const batter = state.batterIsPlayer ? 0 : 1;
    const pitcherLamb = players[1 - batter];
    const throwingArm = drawPlayer(cmds, pitcherPose, pitcherLamb, tSec);
    drawPlayer(cmds, batterPose, players[batter], tSec);
    if (pitcherLamb && p < 0.4) {
      // 와인드업 중에는 오른쪽 앞발굽에 붙이고 릴리스 직후 투구 궤도로 잇는다.
      const held = mat4Mul(throwingArm, mat4TRS(0, -0.58, 0.1));
      const release = clamp01((p - 0.32) / 0.08);
      ballPos = ballPos.map((v, i) => held[12+i]*(1-release) + v*release);
    }
    if (ballVisible) cmds.push(() => meshes.ball(mat4TRS(ballPos[0], ballPos[1], ballPos[2], ballSpin, ballSpin*0.7, 0, 1.08), -1));

    gl.useProgram(program);
    gl.uniformMatrix4fv(meshes.uLightVP, false, lightVP);

    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFb);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.viewport(0, 0, meshes.shadowSize, meshes.shadowSize);
    gl.uniform1i(meshes.uDepth, 1);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    for (const fn of cmds) fn();

    const proj = mat4Perspective((state.viewMode === 'broadcast' ? 40 : 44) * Math.PI / 180, w / h, 0.5, 95);
    const vp = mat4Mul(proj, mat4LookAt(camEye, camTarget));
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, shadowTex);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform1i(meshes.uDepth, 0);
    gl.uniformMatrix4fv(meshes.uVP, false, vp);
    gl.uniform3f(meshes.uCamPos, camEye[0], camEye[1], camEye[2]);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    for (const fn of cmds) fn();
    for (const tr of trails) (tr.gold ? meshes.spark : meshes.sparkMint)(mat4TRS(tr.pos[0], tr.pos[1], tr.pos[2], 0, 0, 0, tr.scale), -1);
  }
  rafId = requestAnimationFrame(frame);

  return {
    setPlayers({ batterLook, pitcherLook, batterIsPlayer }) {
      if (Number.isInteger(batterLook)) state.batterLook = batterLook;
      if (Number.isInteger(pitcherLook)) state.pitcherLook = pitcherLook;
      if (typeof batterIsPlayer === 'boolean') state.batterIsPlayer = batterIsPlayer;
    },
    toggleView() {
      state.viewMode = state.viewMode === 'broadcast' ? 'field' : 'broadcast';
      return state.viewMode;
    },
    playPitch(kind, { onImpact, onDone } = {}) {
      const duration = kind === 'homerun' ? 2.15 : kind === 'strike' ? 1.65 : 1.45;
      const act = { kind, startedAt: performance.now(), duration, onImpact, impactFired: false, onDone, doneFired: false };
      state.action = act;
      // 탭 전환 등으로 rAF가 잠시 멈춰도 입력 잠금이 남지 않도록 타이머 안전망을 둔다.
      setTimeout(() => { if (!disposed && !act.impactFired) { act.impactFired = true; act.onImpact?.(); } }, 780);
      setTimeout(() => { if (!disposed && !act.doneFired) { act.doneFired = true; if (state.action === act) state.action = null; act.onDone?.(); } }, duration * 1000 + 80);
    },
    destroy() {
      disposed = true;
      cancelAnimationFrame(rafId);
      for (const f of resources) f();
      gl.deleteTexture(shadowTex); gl.deleteFramebuffer(shadowFb); gl.deleteProgram(program);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}

function createFallback2D(canvas, players) {
  const ctx2d = canvas.getContext('2d');
  let batter = 0;
  function player(x, y, r, lamb) {
    function dot(dx, dy, size, color) {
      ctx2d.fillStyle = color;
      ctx2d.beginPath(); ctx2d.arc(x + dx*r, y + dy*r, size*r, 0, Math.PI*2); ctx2d.fill();
    }
    if (!lamb) return dot(0, 0, 1, '#fff9ec');
    for (const side of [-1, 1]) dot(side, 0, 0.32, '#ffbfa1');
    dot(0, 0, 1, '#d82628');
    dot(0, 0.22, 0.68, '#ffdfb6');
    for (const side of [-1, 1]) dot(side*0.3, 0.17, 0.11, '#391c16');
    dot(0, 0.45, 0.1, '#cc6254');
  }
  let rafId = 0, disposed = false, action = null;
  function draw(nowMs) {
    if (disposed) return;
    rafId = requestAnimationFrame(draw);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.floor(rect.width)), h = Math.max(1, Math.floor(rect.height));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    if (!ctx2d) return;
    ctx2d.clearRect(0, 0, w, h);
    ctx2d.fillStyle = '#1f6f3b';
    ctx2d.beginPath(); ctx2d.moveTo(w*0.5, h*0.88);
    ctx2d.arc(w*0.5, h*0.88, Math.min(w, h)*0.72, -Math.PI*0.78, -Math.PI*0.22);
    ctx2d.closePath(); ctx2d.fill();
    ctx2d.fillStyle = '#b47442';
    ctx2d.beginPath();
    ctx2d.moveTo(w*0.5, h*0.84); ctx2d.lineTo(w*0.68, h*0.62);
    ctx2d.lineTo(w*0.5, h*0.42); ctx2d.lineTo(w*0.32, h*0.62);
    ctx2d.closePath(); ctx2d.fill();
    player(w*0.5, h*0.58, 15, players[1 - batter]);
    player(w*0.42, h*0.8, 17, players[batter]);
    if (action) {
      const p = (nowMs - action.startedAt) * 0.001;
      if (!action.impactFired && p >= 0.72) { action.impactFired = true; action.onImpact?.(); }
      const u = clamp01(p / 0.72);
      ctx2d.fillStyle = '#fff';
      ctx2d.beginPath(); ctx2d.arc(w*0.5, h*(0.58 + 0.22*u), 6, 0, Math.PI*2); ctx2d.fill();
      if (!action.doneFired && p >= action.duration) { action.doneFired = true; const done = action.onDone; action = null; done?.(); }
    }
  }
  rafId = requestAnimationFrame(draw);
  return {
    setPlayers({ batterIsPlayer }) {
      if (typeof batterIsPlayer === 'boolean') batter = batterIsPlayer ? 0 : 1;
    },
    toggleView() { return 'broadcast'; },
    playPitch(kind, { onImpact, onDone } = {}) {
      action = { kind, startedAt: performance.now(), duration: kind === 'homerun' ? 1.8 : 1.3, onImpact, impactFired: false, onDone, doneFired: false };
    },
    destroy() { disposed = true; cancelAnimationFrame(rafId); },
  };
}
