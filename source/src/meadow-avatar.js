import { lambMeshes, lambEarPose, lambStep, lambTilt } from './lamb.js';
import { rabbitBody, rabbitHead, rabbitEar, rabbitLeg } from './rabbit.js';
import { Mesh, box, sphere, xf } from './mesh.js';

const WOOL = 37, scarlet = [1, .025, .018], ivory = [1, .88, .65];

// 기존 목도리의 주름을 살려 두툼하게 늘리고 등 한쪽에 매듭을 붙인다.
function winterBody(low) {
  const body = rabbitBody(false), v = body.v;
  for (let i = 0; i < v.length; i += 10) {
    if (v[i + 9] !== 10) continue;
    v[i] *= 1.22;
    v[i + 1] = .87 + (v[i + 1] - .875) * 1.7;
    v[i + 2] = .205 + (v[i + 2] - .25) * 1.3;
    const light = .42 + .68 * v[i + 6];
    for (let j = 0; j < 3; j++) v[i + 6 + j] = scarlet[j] * light;
    v[i + 9] = WOOL;
  }
  body.merge(sphere(1, low ? 4 : 7, scarlet, WOOL), xf(.235, .89, .015, -.6, .119, .107, .091));
  return body;
}

// -Z 방향으로 물결치는 납작한 니트. 서로 다른 길이의 양 끝이 이 메시를 공유한다.
function scarfEnd(low) {
  const m = new Mesh(), n = low ? 6 : 10;
  const rows = low ? [0, .25, .53, .76, .8, .86, .9, 1]
    : [0, .12, .24, .36, .48, .6, .7, .73, .765, .78, .82, .84, .89, .905, .95, 1];
  for (const t of rows) {
    const wave = 2 * Math.PI * t, lift = .047 * Math.sin(wave);
    const slope = .047 * 2 * Math.PI * Math.cos(wave) / .76;
    const stripe = low ? t === .8 || t === .86 : (t >= .73 && t <= .765) || (t >= .84 && t <= .89);
    for (let j = 0; j < n; j++) {
      const a = j * 2 * Math.PI / n, s = Math.sin(a), c = Math.cos(a);
      const len = Math.hypot(.32 * s, c, slope * c);
      const p = [.09 * s * (1 + .13 * t), lift + .023 * c, -.76 * t];
      const normal = [.32 * s / len, c / len, slope * c / len];
      const id = m.vert(p, normal, stripe ? ivory : scarlet, WOOL);
      if (t) {
        const next = j + 1 === n ? id + 1 - n : id + 1;
        m.tri(id - n, next - n, id);
        m.tri(id, next - n, next);
      }
    }
  }
  for (let j = 1; j < n - 1; j++) m.tri(m.count - n, m.count - n + j, m.count - n + j + 1);
  if (!low) {
    const fringe = box(.023, .024, .079, scarlet, WOOL);
    for (let j = -3; j <= 3; j++) m.merge(fringe, xf(j * .028, -.003, -.788, -j * .043, 1, 1, 1, .26));
  }
  return m;
}

export function meadowAvatar(R, low, look, lamb=false) {
  const model=lamb ? lambMeshes(!low) : {
    body:winterBody(low), head:rabbitHead(false), ear:rabbitEar(false),
    front:rabbitLeg(false,false), back:rabbitLeg(true,false),
  };
  const body = R.addDynamic(model.body, 1), head = R.addDynamic(model.head, 1);
  const ears = R.addDynamic(model.ear, 2), front = R.addDynamic(model.front, 2);
  const back = R.addDynamic(model.back, 2), ends = lamb ? null : R.addDynamic(scarfEnd(low), 2);
  let ox, oy, oz, sin, cos, facing;

  function put(batch, index, x, y, z, turn, roll, pitch, sx = 1, sy = 1, sz = 1) {
    const a = batch.arr, i = 8 * index;
    a[i] = ox + x * cos + z * sin;
    a[i + 1] = oy + y;
    a[i + 2] = oz + z * cos - x * sin;
    a[i + 3] = facing + turn;
    a[i + 4] = sx; a[i + 5] = sy; a[i + 6] = sz;
    // player.js와 같은 외형 6비트, 좌우 9비트, 앞뒤 8비트.
    const r = Math.round(roll * 80) + 256, p = Math.round(pitch * 100) + 128;
    a[i + 7] = -(1024 + ((look & 63) * 131072 + r * 256 + p) / 8192);
    batch.count = index + 1;
  }

  return function pose({ x, y, z, yaw, speed, hop, ground }, time) {
    const run = Math.min(1, speed / 3.6), idle = ground ? 1 - run : 0;
    const air = ground ? run * Math.max(0, Math.sin(hop)) : 1;
    const push = ground ? run * Math.cos(hop) : 0;
    const height = 1 + idle * .014 * Math.sin(time * 3.3) + (lamb ? -.018*run+.01*air : -.083*run+.046*air);
    const width = 1 / Math.sqrt(height), length = 1 + (lamb ? .018 : .094) * air;
    ox = x; oy = y + (ground ? (lamb ? .029*run*Math.sin(2*hop) : air * (.14 + .07 * run)) : 0); oz = z;
    sin = Math.sin(yaw); cos = Math.cos(yaw); facing = yaw;
    put(body, 0, 0, 0, 0, 0, 0, 0, width, height, length);

    const listen = idle * Math.max(0, Math.sin(time * 1.18)) ** 4;
    const turn = idle * .09 * Math.sin(time * .83) + listen * .32 * Math.sin(time * .61);
    const nod = idle * .044 * Math.sin(time * 2.13) + .13 * listen - .1 * push;
    const hy = (lamb ? 1.097 : 1.026) * height - .026 * listen, hz = (lamb ? .431 : .354) + .092 * run;
    put(head, 0, 0, hy, hz, turn, lamb?lambTilt(time,listen):0, nod);
    const earY = hy + .155 * Math.cos(nod) + .087 * Math.sin(nod);
    const earZ = -.087 * Math.cos(nod) + .155 * Math.sin(nod);
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1;
      const flick = Math.max(0, Math.cos(time * 1.64 + side * 1.9)) ** 32;
      if(lamb) {
        const ear=lambEarPose(side,time,turn,nod,flick,listen,push,air);
        put(ears,i,ear.x,hy+ear.y,hz+ear.z,turn,ear.roll,ear.pitch);
        const step=lambStep(side,hop,run,ground);
        put(front,i,.162*side,step.fy,.321,side*.04,0,step.front);
        put(back,i,.184*side,step.by,-.359,side*.045,0,step.back);
        continue;
      } else {
        const spread = .18 + side * .043 + .052 * Math.sin(time * 1.38 + side) + .25 * flick;
        const fold = -.22 + .083 * side - .48 * run - .18 * air + .12 * push + .21 * flick + nod;
        put(ears, i, side * .088 * Math.cos(turn) + earZ * Math.sin(turn), earY,
          hz + earZ * Math.cos(turn) - side * .088 * Math.sin(turn),
          turn + side * (.23 + .27 * flick + .25 * listen), -side * spread, fold);
      }
      put(front, i, side * .123, .45 - .038 * air + .025 * push * push, .318 - .035 * push,
        side * .06, 0, -.48 * air + .2 * push);
      put(back, i, side * .242, .38 + .037 * air, -.201 - .088 * air - .065 * push,
        side * .072, 0, .47 * air + .12 * push);

      if(!ends) continue;
      // 출발하면 양 끝이 바람에 들리고, 서로 다른 위상으로 펄럭인다.
      const flutter = .08 * Math.sin(time * 3.6 + side) + .12 * run * Math.sin(hop - i * .8);
      put(ends, i, .235 * width, (.89 + side * .025) * height, .015 * length,
        -.71 + .2 * side + .32 * run + .07 * Math.sin(time * 2.7 + side),
        .11 * side + flutter, -.69 + .11 * side + .46 * run + .11 * air + flutter,
        i ? .85 : 1, 1, i ? .79 : 1);
    }
  };
}
