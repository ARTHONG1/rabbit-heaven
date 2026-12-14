import { Mesh } from './mesh.js';

// 설계 좌표 1000 = 한 칸. y는 높이, 나이트의 코는 +z. 마지막 값은 홈 안쪽의 음영.
const TAU = 2 * Math.PI;
const { cos, sin } = Math;
const ring = (n, point) => Array.from({length: n}, (_, i) => point(i * TAU / n, i));
const circle = (r, y, shade = 1, n = 40) => r === 0 ? [[0, y, 0, shade]] :
  ring(n, a => [r * cos(a), y, r * sin(a), shade]);

// 단면 사이의 정점을 공유한다. 축 끝에서는 사각형 대신 부채꼴로 닫는다.
function sculpt(mesh, color) {
  const vertex = ([x, y, z, shade = 1]) => mesh.vert([x / 1000, y / 1000, z / 1000],
    [0, 0, 0], color.map(c => c * shade), 1);
  function loft(rows, closed = true) {
    let prev;
    for (const row of rows) {
      const next = row.map(vertex);
      if (prev) {
        const n = Math.max(prev.length, next.length);
        for (let i = 0; i < (closed ? n : n - 1); i++) {
          const a = prev[i % prev.length], b = prev[(i + 1) % prev.length];
          const d = next[i % next.length], c = next[(i + 1) % next.length];
          if (a !== b) mesh.tri(a, c, b);
          if (d !== c) mesh.tri(a, d, c);
        }
      }
      prev = next;
    }
  }
  function face(...points) {
    const ids = points.map(vertex);
    for (let i = 2; i < ids.length; i++) mesh.tri(ids[0], ids[i - 1], ids[i]);
  }
  const turn = profile => loft(profile.map(([r, y, shade]) => circle(r, y, shade)));
  function oval(x, y, z, rx, ry, rz, shade = 1, n = 16) {
    const rows = [];
    for (let i = 0; i <= n / 2; i++) {
      const a = TAU * i / n, h = y - ry * cos(a);
      rows.push(i === 0 || i === n / 2 ? [[x, h, z, shade]] :
        ring(n, t => [x + rx * sin(a) * cos(t), h, z + rz * sin(a) * sin(t), shade]));
    }
    loft(rows);
  }
  return { loft, face, turn, oval };
}

// 면적 가중 법선. 홈의 절단면 등 모서리가 살아야 하는 면은 정점을 따로 둔다.
function normals({v, i}) {
  for (let j = 0; j < i.length; j += 3) {
    const a = 10 * i[j], b = 10 * i[j + 1], c = 10 * i[j + 2];
    const x = v[b] - v[a], y = v[b+1] - v[a+1], z = v[b+2] - v[a+2];
    const u = v[c] - v[a], w = v[c+1] - v[a+1], t = v[c+2] - v[a+2];
    for (const k of [a, b, c]) {
      v[k+3] += y*t - z*w;
      v[k+4] += z*u - x*t;
      v[k+5] += x*w - y*u;
    }
  }
  for (let j = 3; j < v.length; j += 10) {
    const length = Math.hypot(v[j], v[j+1], v[j+2]);
    v[j] /= length; v[j+1] /= length; v[j+2] /= length;
  }
}

// 이중 굽과 둥글게 깎은 받침, 오목한 허리와 두 겹의 목깃.
function foot(radius, height) {
  return [[0,0,.72], [91,0,.77], [97,4,.82], [100,13,.91], [100,24], [98,30],
    [94,34,.93], [90,35,.78], [90,39,.8], [94,44], [95,51], [93,60],
    [88,69], [80,78], [72,83], [70,87,.89], [71,90,.85], [72,93], [70,98], [66,100]]
    .map(([r,y,s]) => [radius * r / 100, height * y / 100, s]);
}
function stem(radius, top, collar) {
  const body = [[.58,.04], [.48,.14], [.40,.30], [.345,.52], [.32,.72],
    [.32,.84], [.34,.93], [.42,1,.87]].map(([r,h,s]) => [r*radius, 205 + h*(top-315), s]);
  return [...foot(radius,205), ...body, [collar*.72,top-103,.8],
    [collar*.81,top-92], [collar*.81,top-84], [collar*.74,top-75,.89],
    [collar*.69,top-71,.74], [collar*.69,top-62,.8], [collar*.92,top-47,.95],
    [collar,top-34], [collar,top-22], [collar*.95,top-12], [collar*.7,top-4], [collar*.54,top,.8], [collar*.53,top+6,.83]];
}

function pawn({turn, oval}) {
  turn([...foot(270,142), [148,155], [122,183], [103,221], [92,268], [91,302],
    [98,323,.87], [158,338,.87], [180,349], [186,360], [180,373], [160,381],
    [103,391,.82], [0,391,.78]]);
  oval(0,518,0,162,162,162,1,32);
}

function rook({turn, loft, face}) {
  turn([...foot(324,181), [207,199], [186,352], [182,474], [186,513,.86],
    [221,527], [226,544], [215,553,.83], [211,561,.76], [267,590,.9],
    [277,606], [277,661], [270,671], [178,671,.91], [170,661,.79],
    [170,628,.69], [159,619,.71], [0,619,.77]]);
  // 여섯 개의 곡면 흉벽: 안쪽으로 파인 천장과 바깥 테두리 모두 모따기.
  for (let i = 0; i < 6; i++) {
    const section = [[175,659,.82], [277,659], [277,805], [265,820], [184,820], [175,807,.93]];
    const rows = section.map(([r,y,s]) => Array.from({length: 7}, (_, j) => {
      const a = i * TAU / 6 + (j - 3) * (y === 820 ? .092 : .108);
      return [r*cos(a), y, r*sin(a), s];
    }));
    loft([...rows, rows[0]], false);
    face(...rows.map(row => row[0]).reverse());
    face(...rows.map(row => row[6]));
  }
}

function queen({turn, loft, oval}) {
  turn([...stem(343,741,232), [128,763], [158,786], [187,798], [195,809],
    [194,823], [182,832,.87], [0,832,.74]]);
  // 펼쳐지는 여덟 개의 파형 첨두. 골 사이로 안쪽의 둥근 관모가 보인다.
  const points = 8;
  loft([[171,815,0,0], [191,866,5,12], [202,904,26,125], [196,913,28,134],
    [177,913,26,134,.97], [169,901,24,125,.8], [142,860,0,0,.68], [109,816,0,0,.65]]
    .map(([r,y,dr,dy,s]) => ring(points * 10, a => {
      const peak = ((1 + cos(a * points)) / 2) ** 2;
      const radius = r + dr * peak;
      return [radius*cos(a), y + dy*peak, radius*sin(a), s];
    })));
  for (let i = 0; i < points; i++) {
    const a = i * TAU / points;
    oval(215*cos(a),1047,215*sin(a),33,34,33,1,12);
  }
  turn([[0,825,.82], [148,825,.81], [151,921,.86], [141,969], [118,1013],
    [82,1048], [48,1061,.82], [0,1061,.77]]);
  oval(0,1102,0,68,68,68,1,20);
}

function king({turn, loft}) {
  turn([...stem(357,753,249), [149,773,.92], [187,802], [223,843], [239,888],
    [246,915], [241,931], [225,940], [191,947], [183,945,.81], [177,938,.75],
    [163,939,.83], [154,949], [119,973], [86,981,.84], [0,981,.79]]);
  // 세로대의 깊이를 가로대보다 크게 두어 높은 시점에서도 십자가가 남는다.
  function crossBar(profile) {
    loft(profile.map(([x,y,z,s]) => {
      if (!x) return [[0,y,0,s]];
      const b = 10;
      return [[x,z-b],[x-b,z],[b-x,z],[-x,z-b],[-x,b-z],[b-x,-z],[x-b,-z],[x,b-z]]
        .map(([u,v]) => [u,y,v,s]);
    }));
  }
  crossBar([[0,947,0,.68], [65,947,95,.7], [65,979,95,.78], [50,1024,83,.91],
    [49,1196,83], [62,1273,97], [62,1289,97], [53,1300,87], [0,1300,0]]);
  crossBar([[0,1076,0,.86], [177,1076,38,.86], [188,1085,48], [188,1171,48],
    [177,1181,38], [0,1181,0]]);
}

function bishop({turn, loft, oval}) {
  turn([...stem(316,645,220), [131,660,.93], [157,682], [174,708], [181,731]]);
  turn([[182,731,.42], [0,731,.37]]);
  // 사선 홈: 원을 두 호로 나누고 각 호의 현을 이어 실제 절단면을 만든다.
  // 위에서 보아도 홈이 비스듬하도록 y축 둘레로 회전한다.
  const yaw = .54;
  const point = (x,y,z,s) => [x*cos(yaw) - z*sin(yaw), y, x*sin(yaw) + z*cos(yaw), s];
  const profile = [[180,727], [182,758], [176,794], [160,828], [140,855], [124,874],
    [92,918], [67,947], [41,970,.91], [29,985,.75], [0,985,.7]];
  for (const right of [false, true]) {
    const outer = [], wall = [];
    for (const [r,y,s] of profile) {
      const cut = right ? 29 + (y-730)*95/144 : -41 + (y-730)*133/188;
      if (right && cut >= r) {
        outer.push([point(r,y,0,s)]);
        wall.push([point(r,y,0,.53)]);
        break;
      }
      const a = r ? Math.acos(Math.min(cut/r, 1)) : 0;
      const n = right ? 16 : 32;
      const arc = r ? Array.from({length: n+1}, (_, i) => {
        const t = right ? -a + 2*a*i/n : a + (TAU - 2*a)*i/n;
        return point(r*cos(t), y, r*sin(t), s);
      }) : [point(0,y,0,s)];
      outer.push(arc);
      const shade = y < 750 ? .34 : .48;
      if (a) wall.push([arc[n], arc[0]].map(([x,h,z]) => [x,h,z,shade]));
      else if (wall.at(-1).length === 2) wall.push([point(r,y,0,shade)]);
    }
    loft(outer, false);
    loft(wall, false);
  }
  oval(0,997,0,44,43,44,1,20);
}

function knight({turn, loft, oval}) {
  turn([...foot(318,177), [199,191,.85], [201,201,.82], [234,211], [245,225],
    [242,239], [227,250], [180,255,.88], [0,255,.75]]);
  // 목 단면 [높이, 반폭, 뒷목, 앞목]. 턱 밑에서 안으로, 정수리에서 앞으로 굽힌다.
  const neck = [[232,185,-208,205,.82], [261,182,-215,202], [319,164,-223,159],
    [400,142,-237,95], [490,121,-240,41], [563,114,-232,17], [624,119,-212,32],
    [688,127,-183,97], [751,124,-146,125], [814,95,-87,91], [843,0,-14,-14]];
  loft(neck.map(([y,w,back,front,s]) => w ? ring(32, t => [w*cos(t),y,
    (front + back + (front-back)*sin(t))/2,s]) : [[0,y,back]]));

  // 갈기 능선의 각 마디를 뒤로 쓸어 넘긴 조각처럼 깎는다.
  const mane = [[245,0,-180,-180,.78]];
  for (const [y,z] of [[284,-258],[355,-286],[427,-306],[500,-312],[573,-304],
    [643,-286],[707,-252],[767,-211]]) {
    mane.push([y-17,42,z+26,z+122,.76], [y,58,z,z+128], [y+13,52,z+6,z+134]);
  }
  mane.push([810,51,-161,-33], [845,44,-97,18], [871,0,-36,-36]);
  loft(mane.map(([y,w,back,front,s]) => w ? ring(16, t => [w*cos(t),y + 5*sin(t),
    (front + back + (front-back)*sin(t))/2,s]) : [[0,y,back]]));

  // 볼에서 코끝까지 진행하는 세로 단면 [z, 반폭, 아래턱, 콧등].
  const head = [[-139,0,730,730], [-113,77,654,799], [-54,127,589,844], [14,148,555,858],
    [70,143,553,845], [117,128,574,818], [157,110,595,782], [191,91,581,734],
    [243,79,542,692], [286,83,502,667], [321,87,494,646], [356,77,507,612],
    [377,54,525,580], [387,0,554,554]];
  loft(head.map(([z,w,low,high]) => w ? ring(32, t => [w*cos(t),
    (high+low - (high-low)*sin(t))/2,z]) : [[0,low,z]]));
  for (const side of [-1,1]) {
    // 끝이 뾰족한 한 쌍의 귀와 광대뼈, 눈썹, 눈, 콧구멍.
    loft([[778,73,-48,51,76], [841,78,-50,45,65], [896,91,-52,34,46],
      [933,100,-40,19,28], [960,107,-25,0,0]].map(([y,x,z,w,d]) => w ?
      ring(16, t => [side*x + w*cos(t), y, z + d*sin(t), sin(t) > .8 ? .66 : 1]) : [[side*x,y,z]]));
    oval(side*109,660,35,49,94,97,.98,24);
    oval(side*114,761,115,27,24,51);
    oval(side*120,738,128,20,18,25,.54);
    oval(side*72,595,332,16,23,19,.52);
  }
  oval(0,510,303,74,31,62,.88,20);
}

const pieces = { P: pawn, R: rook, N: knight, B: bishop, Q: queen, K: king };

export function chessPiece(letter) {
  const kind = letter.toUpperCase();
  if (!Object.hasOwn(pieces, kind)) throw new RangeError(`Unknown chess piece: ${letter}`);
  const mesh = new Mesh();
  const color = kind === letter ? [.99, .964, .90] : [.12, .14, .19];
  pieces[kind](sculpt(mesh, color));
  normals(mesh);
  return mesh;
}
