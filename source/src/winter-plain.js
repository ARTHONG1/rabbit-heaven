// 초경량 겨울 천국도. 잎 카드와 장식용 고밀도 메시 대신 작은 원형과 깊이 검사한 빛점만 쓴다.
import { Mesh, xf, lathe, cyl, sphere, box } from './mesh.js';
import { smooth, rng } from './math.js';
import { TREE, STAR } from './winter-tree.js';

const { sin, cos, min, max, abs, PI, floor } = Math;
const frost = [.97, .96, .92], bark = [.24, .13, .09], red = [.95, .018, .035], gold = [1, .51, .085];
export const dusk = [.83,.93,1];
export const moon = [[.32,.36,.50], [.61,.79,1.05], [1.75,1.47,.96]];

export function winterSky(x, y, z, mu, time, out, cloud) {
  const air = 1 / (1 + 10*y), high = smooth(.05,.86,y);
  const scale = .155 / (.13+y);
  const cover = cloud && y>.05 ? smooth(.60,.79,cloud(x*scale+time*.0011,z*scale+time*.0004,0))*smooth(.05,.27,y) : 0;
  const sun = .52 / (1 + 120 * (1 - mu)) + smooth(.9991,.99939,mu);
  out[0] = (.40 + .43*air - .30*high)*(1-cover) + .96*cover + sun;
  out[1] = (.72 + .21*air - .32*high)*(1-cover) + .98*cover + .82*sun;
  out[2] = 1 - .13*high*(1-cover) + .53*sun;
}

// 표면 마스크와 빛은 지형 조각을 만들 때 한 번만 읽는다.
export function snowSoil(mask, x, z, ny, light, out) {
  const cover = smooth(.43, .84, ny), path = mask[0], plaza = mask[1];
  const warm = plaza * max(0, 1 - (x*x + z*z) / 225) ** 2;
  out[0] = (.18 + .80 * cover - .38 * path - .09 * plaza) * light[0] + .32 * warm;
  out[1] = (.20 + .76 * cover - .39 * path - .09 * plaza) * light[1] + .12 * warm;
  out[2] = (.29 + .61 * cover - .31 * path - .05 * plaza) * light[2] - .07 * warm;
}

// 들쭉날쭉한 가지 끝과, 그 위에만 얹힌 눈. 큰 나무는 그 끝에 전구를 매단다.
function fir(lights, base) {
  const m = new Mesh(), big = !!lights, n = big ? 24 : 8, rows = big ? 8 : 4;
  const low = big ? TREE.low : 1.85, top = big ? TREE.top : 9, width = big ? TREE.reach : 2.7;
  m.merge(cyl(width * .11, width * .06, low + 1, 7, bark), xf(0,0,0));
  for (let j = 0; j < rows; j++) {
    const t = j / rows, r = width * (1 - .91 * t), y = low + (top - low) * t;
    const h = min(top - y, (top - low) / rows * 1.65 + r * .23), start = m.count;
    const leaf = [.025, .16 + .03 * (j % 2), .105];
    const tip = m.vert([0,y+h,0], [0,1,0], frost);
    const root = m.vert([0,y+.45,0], [0,-1,0], leaf);
    for (let k = 0; k < n; k++) {
      const a = k * 2 * PI / n + j * 2.4, u = cos(a), v = sin(a), R = r * (k % 2 ? .86 : 1);
      const drop = .12 * R * (1 + .28 * sin(a*3)) + (k%2 ? -.13 : .12);
      const b = y - drop, cap = b + h * (.22 + .075 * sin(a*4+j));
      const normal = [u,.48,v];
      const i = m.vert([R*u,b,R*v], normal, leaf);
      m.vert([R*u*.78,cap,R*v*.78], normal, leaf);
      m.vert([R*u*.89,cap,R*v*.89], [u,.9,v], frost);
      const l = start + 2 + (k + 1) % n * 3;
      m.tri(root,i,l); m.tri(i,l,i+1); m.tri(i+1,l,l+1);
      m.tri(i+1,l+1,i+2); m.tri(i+2,l+1,l+2); m.tri(i+2,l+2,tip);
      if (big && (j < 5 || k % 2 === 0)) {
        lights.push([R*u,base+b+.14,R*v, .15, (k+j)%3 === 0, .89*(b-1)/top]);
      }
    }
  }
  if (!big) return m;
  for (const angle of [0, PI/2]) {
    const hub = m.vert([0,TREE.star,0], [0,1,0], gold, STAR);
    for (let i = 0; i < 10; i++) {
      const a = i * PI / 5, r = i%2 ? .52 : 1.23, x = r*sin(a);
      m.vert([x*cos(angle), TREE.star+r*cos(a), x*sin(angle)], [0,0,1], gold, STAR);
      m.tri(hub,hub+i+1,hub+1+(i+1)%10);
    }
  }
  lights.push([0,base+TREE.star,0,.45,false,.91]);
  return m;
}

function snowTree() {
  const m = new Mesh();
  m.merge(lathe([[.44,0],[.21,3],[.06,7]], 6, bark), xf(0,0,0));
  for (let i = 0; i < 7; i++) {
    const a = i*2.4, r = i === 6 ? 0 : 1.95 - .12*i, y = 4.25 + i*.62;
    m.merge(cyl(.16,.06,2.5,4,bark),xf(0,y-1.8,0,a,1,1,1,Math.atan2(r,1.8)));
    m.merge(sphere(1,3,frost),xf(sin(a)*r,y,cos(a)*r,a,1.7,1.05,1.53));
  }
  return m;
}

function presents(m) {
  m.merge(cyl(4.55,4.45,.68,18,[.40,.66,.88]),xf(0,0,0));
  m.merge(cyl(4.5,4.2,.13,18,frost),xf(0,.68,0));
  for (let i = 0; i < 12; i++) {
    const a = i*PI/6, h = .55 + .16*(i%3), at = xf(3.38*cos(a),.81,3.38*sin(a),-a);
    m.merge(box(.74,h,.89,i%3 ? red : [.025,.21,.14]),at);
    m.merge(box(.76,h+.02,.14,gold),at);
  }
}

// 초경량 머리는 작은 몸체의 목 높이에 붙인다. 큰 메시의 관절 위치와 무관하다.
function snowman(head, bunny, color) {
  const m = new Mesh(), coal = [.016,.012,.029];
  if (head) {
    m.merge(sphere(.49,5,frost),xf(0,0,0));
    for (const s of [-1,1]) {
      m.merge(sphere(.061,3,coal),xf(s*.17,.07,.45));
      if (bunny) m.merge(sphere(1,4,frost),xf(s*.2,.64,0,0,.13,.46,.13));
    }
    m.merge(cyl(.09,.008,.33,6,[1,.21,.01]),xf(0,-.02,.46,0,1,1,1,PI/2));
    if (!bunny) {
      m.merge(lathe([[.56,.36],[.56,.43],[.35,.43],[.32,.82],[0,.82]],10,coal),xf(0,0,0));
      m.merge(lathe([[.36,.45],[.35,.56]],10,color),xf(0,0,0));
    }
  } else {
    m.merge(sphere(.82,5,frost),xf(0,.71,0)); m.merge(sphere(.63,5,frost),xf(0,1.49,0));
    m.merge(cyl(.57,.52,.20,10,color),xf(0,1.78,0));
    m.merge(box(.2,.64,.14,color),xf(.23,1.26,.54));
    for (const s of [-1,1]) m.merge(cyl(.055,.035,.92,4,bark),xf(s*.44,1.38,0,s*PI/2,1,1,1,1.03));
    for (const y of [1.36,1.62]) m.merge(sphere(.065,3,coal),xf(0,y,.62));
  }
  return m;
}

export function winterScene(K, protos) {
  const out = [], random = rng(1226), W = K.W, B = W.BRIDGE;
  K.heads = []; K.bulbs = []; K.flakes = Float32Array.from({length: 84*4}, random);
  for (const p of protos) {
    const { name, inst } = p;
    if (!inst.length) continue;
    let mesh = p.mesh;
    if (name === 'bigFir' || name === 'fountain') {
      if (K.bulbs.length) continue;
      mesh = fir(K.bulbs, inst[1]); presents(mesh);
      out.push({ name:'bigFir', mesh, inst:inst.slice(0,8) }); continue;
    }
    // 광장 원점의 장식·받침은 이미 트리에 합쳤다. 머리는 몸 인스턴스에서 다시 만든다.
    if (name.startsWith('snowHead') || name === 'firDecor' || name === 'firBase') continue;
    if (/^pine\d/.test(name)) mesh = fir();
    if (/^tree\d/.test(name)) mesh = snowTree();
    if (name.startsWith('flower')) {
      mesh = lathe([[.035,0],[.025,.47],[.20,.63],[0,.76]], 5, [.41,.81,1], 8);
    }
    if (name.startsWith('snowman')) {
      for (let k=0; k<inst.length; k+=8) {
        const body = inst.slice(k,k+8), head = body.slice(), [x,,z] = body;
        const bunny = B && abs(x-B.x)<8 && min(abs(z-B.z0),abs(z-B.z1))<9;
        const color = abs(x)<12 ? red : [red,gold,[.03,.36,.38]][K.heads.length%3];
        head[1] += 2.24*body[5]; K.heads.push({head, yaw:body[3]});
        out.push({ name, mesh:snowman(false,bunny,color), inst:body },
          { name:name.replace('snowman','snowHead'), mesh:snowman(true,bunny,color), inst:head });
      }
      continue;
    }
    out.push({ name, mesh, inst });
  }
  const lamps = W.winterLights || [], stride = max(1, Math.ceil(lamps.length/170));
  for (let i=0; i<lamps.length; i+=stride) {
    const [x,y,z] = lamps[i]; K.bulbs.push([x,y,z,.09,false,0]);
  }
  return out;
}

export function facePlayer(K, player, time) {
  const ease = min(1,max(0,time-(K.lastTime ?? time))*3);
  K.lastTime = time;
  for (const {head,yaw} of K.heads) {
    const x = player[0]-head[0], z = player[2]-head[2], d = x*x+z*z;
    const a = Math.atan2(x,z)-yaw;
    const turn = max(-.94,min(.94,Math.atan2(sin(a),cos(a)))) * smooth(64,9,d);
    head[3] += (yaw+turn-head[3])*ease;
  }
}

// faces()가 만든 복사본만 칠한다. 지붕·난간·덤불의 윗면과 꽃잎.
export function snowPaint(name, {mat,col,nrm,mid}) {
  const plant = /^(bush|flower)/.test(name);
  for (let i=0; i<mat.length; i++) {
    const j = i*3, t = mat[i], up = nrm[j+1];
    if (plant && t === 8) col.set([.35,.84,1],j);
    else if (up > .38 && (plant || t === 4 || name === 'bridge' || name === 'observatory' ||
      (name === 'lodge' && mid[j+1] > 4 && t === 22))) col.set(frost,j);
    else if (t === 5 && col[j] > col[j+2]) col.set([1,.44,.09],j);
  }
}

// 작은 점만 기존 색 버퍼에 합성한다. 반경과 개수를 모두 제한하고 깊이는 덮어쓰지 않는다.
function dot(C,Z,W,H,x,y,depth,r,color,alpha) {
  const r2 = r*r;
  for (let j=max(0,floor(y-r)); j<=min(H-1,y+r); j++) for (let i=max(0,floor(x-r)); i<=min(W-1,x+r); i++) {
    const k = j*W+i;
    if (Z[k] > depth) continue;
    const a = min(256,alpha*(1-((i-x)**2+(j-y)**2)/r2)) | 0;
    if (a<=0) continue;
    const b = 256-a, p = C[k];
    C[k] = 0xff000000 | ((((p&0xff00ff)*b+(color&0xff00ff)*a)>>>8)&0xff00ff) | ((((p&0xff00)*b+(color&0xff00)*a)>>>8)&0xff00);
  }
}

export function winterFX(K, vp, cam, player, time, light, zoom, W, H, C, Z) {
  for (let i=0; i<K.bulbs.length; i++) {
    const [x,y,z,size,ruby,on] = K.bulbs[i];
    if (light<=on) continue;
    const w = vp[3]*x+vp[7]*y+vp[11]*z+vp[15];
    if (w<.8 || w>190 || (size<.1 && w>80)) continue;
    const u = (1+(vp[0]*x+vp[4]*y+vp[8]*z+vp[12])/w)*W*.5;
    const v = (1-(vp[1]*x+vp[5]*y+vp[9]*z+vp[13])/w)*H*.5;
    if (u<0 || u>=W || v<0 || v>=H) continue;
    const depth = 1/(w-size), r = max(size<.1 ? 1.1 : 1.65,min(7,size*zoom/w));
    const pulse = on > 0 ? smooth(.82,1,sin(time*1.67+i*2.4)) : 0;
    const power = smooth(on,on+.08,light)*(.86+.75*pulse);
    if (Z[floor(v)*W+floor(u)]>depth) continue;
    dot(C,Z,W,H,u,v,depth,r*2.7,ruby ? 0x213bff : 0x158bff,95*power);
    dot(C,Z,W,H,u,v,depth,r*(1+.3*pulse),ruby ? 0x2832ff : 0xa5eeff,410*power);
  }
  const B = K.W.BURROW;
  if (B && ((player[2]>B.z && abs(player[0]-B.x)<2.6) || (cam.z>B.z && abs(cam.x-B.x)<2.6 && cam.y<B.y+3.3))) return;
  const f = K.flakes, snow = .5+.5*sin(time*.05236+.45), amount = .31+.77*snow;
  const wind = .012*time+.41*sin(time*.076)+.022*sin(.51*time);
  for (let i=0; i<f.length; i+=4) {
    const fade = 1-smooth(amount-.16,amount,f[i+3]);
    if (!fade) continue;
    const near = f[i+2], x = f[i]+wind+.019*sin(time+f[i+3]*21), y = f[i+1]+time*(.055+.15*near);
    const size = (1.25+2.2*near**4)*(.74+.58*snow);
    dot(C,Z,W,H,(x-floor(x))*W,(y-floor(y))*H,1/(1.2+15*(1-near)),size,0xffffff,(160+90*near)*fade);
  }
}
