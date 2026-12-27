// WebGL이 없는 겨울 들판. plain-view의 메시 전처리·격자 LOD와 같은 형식으로
// 역깊이 스캔라인을 칠하고, 비어 있는 픽셀에만 원경을 그린다.
import { faces, simplify, eyeTone } from './plain-view.js';
import { smooth, rng } from './math.js';

const NEAR = .08, FAR = 58, sun = [-.778,.592,.211];
const floats = new Float32Array(1), bits = new Int32Array(floats.buffer);
const rgb = (r,g,b) => 0xff000000 | (b << 16) | (g << 8) | r;
const { min, max, abs, floor, ceil, sqrt, sin, cos, hypot } = Math;
const sunXZ = hypot(sun[0],sun[2]), castX = -sun[0]/sunXZ, castZ = -sun[2]/sunXZ;
const haze = rgb(229,239,248);
// 밝은 눈에서도 명암이 남도록 하이라이트만 완만하게 압축한다.
const tones = new Float32Array(4096);
for (let i=0; i<tones.length; i++) {
  const x = i/1024;
  tones[i] = x < .8 ? 255*sqrt(x/(.81+.28*x)) : 224.3 + 30.7*(x-.8)/(x-.52);
}
const tone = x => tones[min(4095,max(0,x*1024)) | 0];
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
      else if (t === 17) out[k + c] = eyeTone(r,g,b,c);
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
      const ndl = (lx*nx + ly*ny + lz*nz) * inv;
      // 눈·솔잎의 명암 경계는 산란광으로 풀고, 아래쪽은 설면 반사광으로 채운다.
      const snow = t === 38 || t === 40;
      const light = (snow || t === 43) && ndl < .25 ? max(0,ndl+.25)**2 : max(0,ndl);
      const halo = t === 10 || t === 17 ? 0 : glow * .16;
      const shine = t === 36 ? .16 + .38*light : t === 41 ? .06 : 0;
      const bounce = snow ? .08 : t === 42 ? .045 : 0;
      let r = col[i] * (.405 + .135*up + .93*light + bounce) + shine + halo;
      let g = col[i+1] * (.485 + .155*up + .76*light + .8*bounce) + shine + .64*halo;
      let b2 = col[i+2] * (.61 + .19*up + .52*light + .55*bounce) + shine + .22*halo;
      if (t === 39) { r = 1.9*col[i]; g = 1.45*col[i+1]; b2 = 1.12*col[i+2]; }
      let dist = w;
      if (w > 8) {
        const dx = (cx[a]+cx[b]+cx[c])/3, dy = (cy[a]+cy[b]+cy[c])/3;
        dist = sqrt(w*w + dx*dx/(fx*fx-1) + dy*dy/(fy*fy-1));
      }
      const fog = smooth(13, FAR, dist), near = 1 - fog;
      const color = rgb(tone(r)*near + 229*fog, tone(g)*near + 239*fog, tone(b2)*near + 248*fog);
      draw(a, b, c, how, color, t === 40 || t === 41 ? 1 : 0);
    }
  }

  // 시선 벡터로 산의 방위각과 고도를 얻는다. 카메라가 움직여도 산은 무한 원경에 남는다.
  function sky(x, y, z) {
    if (y <= 0) return haze;
    const len = 1 / sqrt(x*x + y*y + z*z), up = y * len;
    if (up < .46) {
      // 수평 방향을 마름모 둘레에 펼쳐 픽셀당 atan2 없이 능선을 보간한다.
      const quadrant = 512*abs(x)/(abs(x)+abs(z));
      const a = 1024 + (x < 0 ? -1 : 1) * (z > 0 ? 1024-quadrant : quadrant);
      const i = floor(a) & 2047, u = a - floor(a);
      const h = hills[i] + u*(hills[i+1] - hills[i]);
      if (up < h) {
        const m = smooth(0,.17,up) * (.78 + .22 * smooth(-.025,.025,hills[(i+5)&2047] - hills[(i-5)&2047]));
        return rgb(229-107*m,239-78*m,248-55*m);
      }
      const p = peaks[i] + u*(peaks[i+1] - peaks[i]);
      if (up < p) {
        const j = (i + floor((p-up)*108)) & 2047;
        const slope = peaks[(j+5)&2047] - peaks[(j-5)&2047];
        const crag = peaks[(j+1)&2047] - peaks[(j-1)&2047];
        const snow = smooth(.125,.225, up - .21*(p-up) - .64*abs(slope) + crag);
        const light = smooth(-.022,.028,(slope+.65*crag)*(sun[0]*z-sun[2]*x)*len);
        const mist = 1-smooth(.025,.19,up);
        return rgb(138+44*snow+62*light+24*mist,167+38*snow+40*light+18*mist,203+29*snow+16*light+10*mist);
      }
    }
    const k = smooth(.02,.93,up), dot = (sun[0]*x+sun[1]*y+sun[2]*z)*len;
    const glow = .36*smooth(.82,1,dot) + .36*smooth(.974,1,dot) + .28*smooth(.999,1,dot);
    return rgb(229-142*k+(26+142*k)*glow,239-87*k+(15+87*k)*glow,248-36*k+(2+36*k)*glow);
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
          const grain = Math.imul(hash ^ (hash >>> 13), 1274126177) >>> 24;
          const speck = (grain === 255 ? 7 : (grain-128)*.025) * (1 - d/15) | 0;
          if (speck) {
            const c = C[i];
            C[i] = rgb(min(255,max(0,(c&255)+speck)),min(255,max(0,((c>>>8)&255)+speck)),min(255,max(0,((c>>>16)&255)+speck)));
          }
        }
      }
    }
  }
  function shadow(vp, x,y,z,r) {
    if (!(r > 0)) return;
    // 높이 정보가 없는 발자국: 반지름으로 높이를 추정해 해 반대쪽으로 늘린다.
    // 접지 구와 긴 타원체를 함께 감싸는 구로 화면 안의 후보만 검사한다.
    const offset = min(.88*r,2.1)*sunXZ/sun[1], bound = r+offset;
    const mx = x+castX*offset, mz = z+castZ*offset;
    const d = vp[3]*mx+vp[7]*y+vp[11]*mz+vp[15];
    if (d+bound <= NEAR || d-bound >= FAR) return;
    const cx = vp[0]*mx+vp[4]*y+vp[8]*mz+vp[12], cy = vp[1]*mx+vp[5]*y+vp[9]*mz+vp[13];
    if (abs(cx) > d + bound*fx || abs(cy) > d + bound*fy) return;
    let x0=0, x1=W, y0=0, y1=H;
    if (d > bound) {
      // 투영된 구의 접선으로 경계를 잡아 카메라 근처에서도 여백을 줄인다.
      const den = d*d-bound*bound;
      const rx = bound*sqrt(cx*cx+(fx*fx-1)*den), ry = bound*sqrt(cy*cy+(fy*fy-1)*den);
      x0 = max(0,floor((1+(cx*d-rx)/den)*W*.5)); x1 = min(W,ceil((1+(cx*d+rx)/den)*W*.5));
      y0 = max(0,floor((1-(cy*d+ry)/den)*H*.5)); y1 = min(H,ceil((1-(cy*d-ry)/den)*H*.5));
    }
    const power = 1-smooth(13,FAR,d), invR2 = 1/(r*r), invL2 = 1/(offset+.62*r)**2;
    const farZ = 1/(d+bound), nearZ = 1/max(NEAR,d-bound);
    for (let j=y0; j<y1; j++) for (let i=j*W+x0; i<j*W+x1; i++) {
      if (!ground[i] || Z[i] < farZ || Z[i] > nearZ) continue;
      const dx = X[i]-x, dy = Y[i]-y, dz = ZW[i]-z;
      const along = dx*castX+dz*castZ, across = dx*castZ-dz*castX;
      const side = (across*across+dy*dy)*invR2;
      if (side >= 1) continue;
      const contact = max(0,1-side-along*along*invR2);
      const cast = max(0,1-1.45*side-(along-offset)**2*invL2);
      if (!cast && !contact) continue;
      const q = power*(.72*contact*contact + .58*cast*cast*(3-2*cast)), c = C[i];
      C[i] = rgb((c&255)*(1-.34*q), ((c>>>8)&255)*(1-.25*q), ((c>>>16)&255)*(1-.14*q));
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
