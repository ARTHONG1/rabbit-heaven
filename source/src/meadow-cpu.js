// WebGL이 없는 겨울 들판. plain-view의 메시 전처리·격자 LOD와 같은 형식으로
// 역깊이 스캔라인을 칠하고, 비어 있는 픽셀에만 원경을 그린다.
import { faces, simplify } from './plain-view.js';
import { smooth, rng } from './math.js';

const NEAR = .08, FAR = 58, sun = [-.42,.64,-.65];
const floats = new Float32Array(1), bits = new Int32Array(floats.buffer);
const rgb = (r,g,b) => 0xff000000 | (b << 16) | (g << 8) | r;
const tone = x => x > 0 ? min(255, sqrt(x / (.81 + .24*x)) * 255) : 0;
const { min, max, abs, floor, ceil, sqrt, sin, cos, hypot } = Math;
const COATS = [[.8,.69,.55],[.94,.92,.89],[.36,.35,.345],[.44,.206,.092],[.084,.063,.055],[.74,.404,.153],[.74,.504,.425],[.31,.319,.39]];
// 토끼의 털색·목도리색 (rabbit.js의 rabbitPaintGL과 같은 식)
function painted(m, look) {
  m.looks ??= new Map();
  let out = m.looks.get(look);
  if (out) return out;
  out = m.col.slice(); m.looks.set(look, out);
  const coat = COATS[look & 7], hue = ((look >> 3) & 7) * .125 + .02;
  for (let f = 0; f < m.mat.length; f++) {
    const t = m.mat[f], k = f * 3, r = m.col[k], g = m.col[k + 1], b = m.col[k + 2];
    for (let c = 0; c < 3; c++) {
      if (t === 10) out[k + c] = r * (.08 + .75 * min(1, max(0, abs((hue + [0, .667, .333][c]) % 1 * 6 - 3) - 1)));
      else if (t === 17) out[k + c] = [.022, .01, .006][c];
      else if (t === 6 || (t >= 14 && t <= 16)) {
        const base = coat[c] * (1 + [.08, -.03, -.13][c] * b), tip = (t === 15 ? [.92, .34, .28] : [.94, .87, .76])[c];
        out[k + c] = r * (base + (tip - base) * g);
      }
    }
  }
  return out;
}


// 360도 이음매 없는 산줄기. 큰 봉우리 사이에 작은 능선을 반복해 넣는다.
function ridge(seed, base, height) {
  const random = rng(seed), h = new Float32Array(2049);
  for (let i = 0; i < 2048; i += 64) h[i] = base + height * (.35 + random() * .65) * (i % 128 ? 1 : .3);
  h[2048] = h[0];
  for (let d = 32; d; d >>= 1) {
    for (let i = d; i < 2048; i += d * 2) h[i] = (h[i-d] + h[i+d]) * .5 + (random() - .5) * height * .24 * (d/32)**.69;
  }
  return h;
}

export function createCPUMeadow(canvas) {
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('2D canvas unavailable');
  const batches = new Map(), peaks = ridge(218, .125, .28), hills = ridge(712, .045, .153);
  const A = new Float64Array(9), M = new Float64Array(12);
  let W, H, image, C, Z, ground, fx, fy, zoom;
  // 정점 임시 공간: 잘리기 전 좌표(cx, cy, cw)와 화면 좌표(sx, sy, iz)
  let room = 0, cx, cy, cw, sx, sy, iz;
  function reserve(n) {
    if (n <= room) return;
    room = max(n, room * 2, 4096);
    [cx, cy, cw, sx, sy, iz] = Array.from({ length: 6 }, () => new Float32Array(room));
  }
  function size(w, h) {
    if (w === W && h === H && image) return;
    W = w; H = h; image = ctx.createImageData(W, H);
    C = new Uint32Array(image.data.buffer); Z = new Float32Array(W * H);
    ground = new Uint8Array(W * H);
    X = new Float32Array(W*H); Y = new Float32Array(W*H); ZW = new Float32Array(W*H);
  }

  function fill(ax, ay, az, bx, by, bz, dx, dy, dz, color, soil) {
    let t;
    if (ay > by) { t = ax; ax = bx; bx = t; t = ay; ay = by; by = t; t = az; az = bz; bz = t; }
    if (by > dy) { t = bx; bx = dx; dx = t; t = by; by = dy; dy = t; t = bz; bz = dz; dz = t; }
    if (ay > by) { t = ax; ax = bx; bx = t; t = ay; ay = by; by = t; t = az; az = bz; bz = t; }
    const y0 = max(0, ceil(ay - .5)), y1 = min(H, ceil(dy - .5));
    if (y0 >= y1) return;
    const area = (bx - ax) * (dy - ay) - (dx - ax) * (by - ay);
    if (area > -1e-6 && area < 1e-6) return;
    const zx = ((bz - az) * (dy - ay) - (dz - az) * (by - ay)) / area, zy = ((dz - az) * (bx - ax) - (bz - az) * (dx - ax)) / area;
    const long = (dx - ax) / (dy - ay), s1 = (bx - ax) / (by - ay), s2 = (dx - bx) / (dy - by);
    for (let y = y0; y < y1; y++) {
      const v = y + .5, e = ax + long * (v - ay), g = v < by ? ax + s1 * (v - ay) : bx + s2 * (v - by);
      const l = area > 0 ? e : g, r = area > 0 ? g : e;
      const x0 = l > .5 ? ceil(l - .5) : 0, x1 = r < W ? ceil(r - .5) : W;
      if (x0 >= x1) continue;
      let z = az + zx * (x0 + .5 - ax) + zy * (v - ay), o = y * W + x0;
      const end = y * W + x1;
      for (; o < end; o++, z += zx) if (z > Z[o]) { Z[o] = z; C[o] = color; ground[o] = soil; }
    }
  }
  const px = new Float64Array(5), py = new Float64Array(5), pw = new Float64Array(5);
  // 카메라 뒤로 넘어가는 삼각형은 앞쪽만 남긴다.
  function clipped(a, b, c, color, soil) {
    const ids = [a, b, c]; let n = 0;
    for (let k = 0; k < 3; k++) {
      const p = ids[k], q = ids[(k + 1) % 3], front = cw[p] >= NEAR;
      if (front) { px[n] = cx[p]; py[n] = cy[p]; pw[n++] = cw[p]; }
      if (front !== cw[q] >= NEAR) { const u = (NEAR - cw[p]) / (cw[q] - cw[p]); px[n] = cx[p] + (cx[q] - cx[p]) * u; py[n] = cy[p] + (cy[q] - cy[p]) * u; pw[n++] = NEAR; }
    }
    for (let k = 0; k < n; k++) { px[k] = (px[k] / pw[k] * .5 + .5) * W; py[k] = (.5 - py[k] / pw[k] * .5) * H; pw[k] = 1 / pw[k]; }
    for (let k = 2; k < n; k++) fill(px[0], py[0], pw[0], px[k - 1], py[k - 1], pw[k - 1], px[k], py[k], pw[k], color, soil);
  }
  // 화면에 걸치는 삼각형인가 (0 밖, 1 안, 2 카메라를 가로지름)
  function seen(a, b, c) {
    const wa = cw[a], wb = cw[b], wc = cw[c];
    if (wa < NEAR || wb < NEAR || wc < NEAR) return wa < NEAR && wb < NEAR && wc < NEAR ? 0 : 2;
    const xa = sx[a], xb = sx[b], xc = sx[c], ya = sy[a], yb = sy[b], yc = sy[c];
    return (xa < 0 && xb < 0 && xc < 0) || (xa > W && xb > W && xc > W) || (ya < 0 && yb < 0 && yc < 0) || (ya > H && yb > H && yc > H) ? 0 : 1;
  }
  function draw(a, b, c, how, color, soil) {
    if (how === 1) fill(sx[a], sy[a], iz[a], sx[b], sy[b], iz[b], sx[c], sy[c], iz[c], color, soil);
    else clipped(a, b, c, color, soil);
  }
  function project(j, x, y, w) {
    cx[j] = x; cy[j] = y; cw[j] = w;
    if (w >= NEAR) { const i = 1 / w; iz[j] = i; sx[j] = (x * i * .5 + .5) * W; sy[j] = (.5 - y * i * .5) * H; }
  }


  function instance(batch, s, k, vp, eye) {
    const scale = max(abs(s[k+4]), abs(s[k+5]), abs(s[k+6])), radius = batch.mesh.radius * scale;
    const x0 = s[k], y0 = s[k+1], z0 = s[k+2];
    const depth = vp[3]*x0 + vp[7]*y0 + vp[11]*z0 + vp[15];
    if (depth + radius < NEAR || depth - radius > FAR ||
        abs(vp[0]*x0 + vp[4]*y0 + vp[8]*z0 + vp[12]) > depth + fx*radius ||
        abs(vp[1]*x0 + vp[5]*y0 + vp[9]*z0 + vp[13]) > depth + fy*radius) return;
    const distance2 = (x0-eye[0])**2 + (y0-eye[1])**2 + (z0-eye[2])**2;
    if (distance2 > (FAR+radius)**2) return;
    let m = batch.mesh;
    const pixels = zoom * radius / max(NEAR, depth);
    if (pixels < .35) return;
    if (!batch.terrain && m.mat.length > 450 && pixels < 85) {
      if (pixels < 32) m = batch.far ??= simplify(m, 9);
      else m = batch.mid ??= simplify(m, 22);
    }
    const yaw = s[k + 3], S = s[k + 7];
    let look = -1, glow = 0, pitch = 0, roll = 0;
    if (S <= -1024) { // player.js가 담은 관절·성장 단계
      floats[0] = -S; const b = bits[0] & 0x7fffff;
      look = b >> 17; glow = ((bits[0] >> 23) - 137) * .1; pitch = ((b & 255) - 128) * .01; roll = (((b >> 8) & 511) - 256) / 80;
    }
    const cp = cos(pitch), sp = sin(pitch), cr = cos(roll), sr = sin(roll), cq = cos(yaw), sq = sin(yaw);
    for (let j = 0; j < 3; j++) { // 기준축을 앞뒤 → 좌우 → 방향 순서로 돌린다
      const x = j === 0 ? 1 : 0, y0 = j === 1 ? 1 : 0, z0 = j === 2 ? 1 : 0;
      const y = cp * y0 - sp * z0, z = sp * y0 + cp * z0, u = cr * x - sr * y;
      A[j] = cq * u + sq * z; A[3 + j] = sr * x + cr * y; A[6 + j] = -sq * u + cq * z;
    }
    for (let r = 0; r < 3; r++) {
      const q = r === 2 ? 3 : r;
      for (let j = 0; j < 3; j++) M[r * 4 + j] = (vp[q] * A[j] + vp[4 + q] * A[3 + j] + vp[8 + q] * A[6 + j]) * s[k + 4 + j];
      M[r * 4 + 3] = vp[q] * s[k] + vp[4 + q] * s[k + 1] + vp[8 + q] * s[k + 2] + vp[12 + q];
    }
    const { pos, idx, nrm, mat } = m, n = pos.length / 3;
    reserve(n);
    for (let j = 0, i = 0; j < n; j++, i += 3) {
      const x = pos[i], y = pos[i + 1], z = pos[i + 2];
      project(j, M[0] * x + M[1] * y + M[2] * z + M[3], M[4] * x + M[5] * y + M[6] * z + M[7], M[8] * x + M[9] * y + M[10] * z + M[11]);
    }
    const col = batch.paint ? painted(m, look < 0 ? S & 63 : look) : m.col;
    const lx = A[0] * sun[0] + A[3] * sun[1] + A[6] * sun[2], ly = A[1] * sun[0] + A[4] * sun[1] + A[7] * sun[2], lz = A[2] * sun[0] + A[5] * sun[1] + A[8] * sun[2];
    const ix = 1/(s[k+4] || 1), iy = 1/(s[k+5] || 1), izScale = 1/(s[k+6] || 1);
    for (let f = 0, i = 0; f < mat.length; f++, i += 3) {
      const a = idx[i], b = idx[i + 1], c = idx[i + 2], how = seen(a, b, c);
      if (!how) continue;
      const t = mat[f];
      const w = (cw[a] + cw[b] + cw[c]) / 3;
      if (min(cw[a], cw[b], cw[c]) >= FAR) continue;
      const nx = nrm[i]*ix, ny = nrm[i+1]*iy, nz = nrm[i+2]*izScale;
      const inv = 1 / (sqrt(nx*nx + ny*ny + nz*nz) || 1);
      const up = (A[3]*nx + A[4]*ny + A[5]*nz) * inv;
      const light = max(0, (lx*nx + ly*ny + lz*nz) * inv);
      const halo = t === 10 || t === 17 ? 0 : glow * .16;
      const shine = t === 36 ? .16 + .38*light : t === 41 ? .06 : 0;
      let r = col[i] * (.41 + .18*up + .80*light) + shine + halo;
      let g = col[i+1] * (.49 + .19*up + .68*light) + shine + .64*halo;
      let b2 = col[i+2] * (.64 + .21*up + .50*light) + shine + .22*halo;
      if (t === 39) { r = 1.9*col[i]; g = 1.45*col[i+1]; b2 = 1.12*col[i+2]; }
      let dist = w;
      if (w > 8) {
        const dx = (cx[a]+cx[b]+cx[c])/3, dy = (cy[a]+cy[b]+cy[c])/3;
        dist = sqrt(w*w + dx*dx/(fx*fx-1) + dy*dy/(fy*fy-1));
      }
      const fog = smooth(26, FAR, dist), near = 1 - fog;
      const color = rgb(tone(r)*near + 230*fog, tone(g)*near + 243*fog, tone(b2)*near + 254*fog);
      draw(a, b, c, how, color, t === 40 || t === 41 ? 1 : 0);
    }
  }

  // 시선 벡터로 산의 방위각과 고도를 얻는다. 카메라가 움직여도 산은 무한 원경에 남는다.
  function sky(x, y, z) {
    if (y <= 0) return rgb(230,243,254);
    const len = 1 / sqrt(x*x + y*y + z*z), up = y * len;
    if (up < .46) {
      const a = Math.atan2(x,-z) * (1024/Math.PI) + 1024;
      const i = floor(a) & 2047, u = a - floor(a);
      const h = hills[i] + u*(hills[i+1] - hills[i]);
      if (up < h) {
        const m = smooth(0,.17,up) * (.85 + .15 * smooth(-.025,.025,hills[(i+5)&2047] - hills[(i-5)&2047]));
        return rgb(230-96*m,243-65*m,254-46*m);
      }
      const p = peaks[i] + u*(peaks[i+1] - peaks[i]);
      if (up < p) {
        const j = (i + floor((p-up)*108)) & 2047;
        const slope = peaks[(j+5)&2047] - peaks[(j-5)&2047];
        const snow = smooth(.14,.21, up + .23 * (up - p) + slope*.4);
        const light = smooth(-.015,.035,slope) * snow;
        return rgb(139+46*snow+69*light, 173+37*snow+44*light, 212+29*snow+12*light);
      }
    }
    const k = smooth(.02,.93,up), dot = (-.42*x+.64*y-.65*z)*len;
    const glow = .52*smooth(.92,1,dot) + .5*smooth(.998,.9995,dot);
    return rgb(min(255,233-155*k+151*glow),min(255,246-89*k+83*glow),min(255,255-27*k+14*glow));
  }

  // 화면 좌표와 역깊이로 눈 표면을 복원한다. 그림자는 경사면을 따라가고 사물 뒤로 가려진다.
  const ray = new Float64Array(9);
  let X, Y, ZW;
  function background(vp, eye, origin) {
    for (let i=0; i<3; i++) {
      const k = i*4;
      ray[i] = vp[k] * (2/W) / (fx*fx-1);
      ray[i+3] = vp[k+1] * (-2/H) / (fy*fy-1);
      ray[i+6] = vp[k+3] + (.5-W*.5)*ray[i] + (.5-H*.5)*ray[i+3];
    }
    const ox = eye[0] + (origin?.[0] || 0), oz = eye[2] + (origin?.[1] || 0);
    for (let y=0, i=0; y<H; y++) {
      let xw = ray[6]+ray[3]*y, yw = ray[7]+ray[4]*y, zw = ray[8]+ray[5]*y;
      for (let x=0; x<W; x++, i++, xw+=ray[0], yw+=ray[1], zw+=ray[2]) {
        if (!Z[i]) C[i] = sky(xw,yw,zw);
        else if (ground[i]) {
          const d = 1/Z[i];
          X[i] = xw*d + eye[0]; Y[i] = yw*d + eye[1]; ZW[i] = zw*d + eye[2];
          if (d > 15) continue;
          const a = floor((ox + xw*d)*21), b = floor((oz + zw*d)*21);
          const hash = Math.imul(a, 374761393) ^ Math.imul(b, 668265263);
          const speck = (Math.imul(hash ^ (hash >>> 13), 1274126177) >>> 29) * (1 - d/15) | 0;
          const c = C[i];
          C[i] = rgb(max(0,(c&255)-speck),max(0,((c>>>8)&255)-speck),max(0,((c>>>16)&255)-speck));
        }
      }
    }
  }
  function shadow(vp, x,y,z,r) {
    const d = vp[3]*x+vp[7]*y+vp[11]*z+vp[15];
    if (r <= 0 || d+r <= NEAR || d-r >= FAR) return;
    const cx = vp[0]*x+vp[4]*y+vp[8]*z+vp[12], cy = vp[1]*x+vp[5]*y+vp[9]*z+vp[13];
    if (abs(cx) > d + r*fx || abs(cy) > d + r*fy) return;
    const u = (1+cx/max(d,NEAR))*W*.5, v = (1-cy/max(d,NEAR))*H*.5;
    const size = d <= r ? W+H+abs(u)+abs(v) : (zoom+max(abs(u-W*.5),abs(v-H*.5)))*r/(d-r);
    const x0 = max(0,floor(u-size)), x1 = min(W,ceil(u+size)), y1 = min(H,ceil(v+size));
    const power = 1-smooth(26,FAR,d);
    for (let j=max(0,floor(v-size)); j<y1; j++) for (let i=j*W+x0; i<j*W+x1; i++) {
      if (!ground[i]) continue;
      const t = 1-((X[i]-x)**2 + (Y[i]-y)**2 + (ZW[i]-z)**2)/(r*r);
      if (t <= 0) continue;
      const q = t*t*power, c = C[i];
      C[i] = rgb((c&255)*(1-.39*q), ((c>>>8)&255)*(1-.29*q), ((c>>>16)&255)*(1-.16*q));
    }
  }

  function addDynamic(mesh, maxInst) {
    const handle = {arr:new Float32Array(maxInst*8), count:0};
    const m = faces(mesh);
    batches.set(handle, {mesh:m, terrain:m.mat.some(t => t === 40 || t === 41),
      paint:m.mat.some(t => t === 6 || t === 10 || (t>=14 && t<=17)), mid:null, far:null});
    return handle;
  }
  function render({vp,eye,origin,shadows=[]}) {
    if (!canvas.width || !canvas.height) return;
    size(canvas.width,canvas.height);
    fx = hypot(vp[0],vp[4],vp[8],1); fy = hypot(vp[1],vp[5],vp[9],1);
    zoom = sqrt(fy*fy-1)*H*.5;
    Z.fill(0); ground.fill(0);
    for (const [handle,batch] of batches) {
      const end = min(handle.count*8,handle.arr.length);
      for (let k=0; k<end; k+=8) instance(batch,handle.arr,k,vp,eye);
    }
    background(vp,eye,origin);
    for (const s of shadows) shadow(vp,s[0],s[1],s[2],s[3]);
    ctx.putImageData(image,0,0);
  }
  function dispose() {
    batches.clear(); image = C = Z = ground = X = Y = ZW = null;
    room = 0; cx = cy = cw = sx = sy = iz = null;
  }
  return {gl:true, addDynamic, release:batch => batches.delete(batch), render, dispose};
}
