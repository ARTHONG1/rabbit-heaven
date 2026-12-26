// 조립식 눈사람. +Z가 앞, 발밑이 원점. 앨범도 같은 팔 관절과 표정, 배색을 쓴다.
import { Mesh, xf, lathe, cyl } from './mesh.js';
import { tube } from './skeleton.js';
import { addDynamic } from './draw.js';
import { GLASS, CLOTH, SNOW } from './winter-tree.js';

const { PI, sin, cos, sqrt } = Math, TAU = 2 * PI;
const snow = '#f4fbff', cream = '#fff6df', ink = '#22213b', bark = '#804329';
const scarves = ['#ef304b', '#13b475', '#ffbf25', '#42bef7', '#ac65ef'];
const [red, green, gold] = scarves, blue = '#176495', mint = '#39d4cb';
const rose = '#fb417a', blush = '#ff94a1', orange = '#ff781d';
const sides = [-1, 1], shoulder = .50, armY = .945;
const colours = new Map();
function rgb(hex) {
  if (!colours.has(hex)) colours.set(hex, [1,3,5].map(i => (parseInt(hex.slice(i,i+2),16)/255)**2.2));
  return colours.get(hex);
}

// 위도선마다 정점을 공유한다. 작은 장식은 3~4단, 큰 눈덩이만 10단.
function oval(m, colour, x,y,z, w,h=w,d=w, n=4, mat=SNOW, tilt=0) {
  const c = cos(tilt), s = sin(tilt), col = rgb(colour), row = n*2;
  let prev;
  for (let j=0; j<=n; j++) {
    const start = m.count, r = sin(j*PI/n), b = -cos(j*PI/n);
    for (let i=0; i<(j===0 || j===n ? 1 : row); i++) {
      const a = r*cos(i*TAU/row), f = r*sin(i*TAU/row), len = Math.hypot(a/w,b/h,f/d);
      m.vert([x+c*a*w-s*b*h,y+s*a*w+c*b*h,z+f*d],
        [(c*a/w-s*b/h)/len,(s*a/w+c*b/h)/len,f/d/len],col,mat);
    }
    if (j) for (let i=0; i<row; i++) {
      const k = (i+1)%row;
      if (j>1) m.tri(prev+i,j===n ? start : start+k,prev+k);
      if (j<n) m.tri(j===1 ? prev : prev+i,start+i,start+k);
    }
    prev = start;
  }
}
function band(m, colour, profile, mat=CLOTH) {
  m.merge(lathe(profile,20,rgb(colour),mat),xf(0,0,0));
}
function cord(m, colour, points, radii, mat=SNOW, n=6) {
  tube(m,points,radii,n,mat,{colour:rgb(colour)});
}

function body() {
  const m = new Mesh();
  oval(m,snow,0,.60,0,.70,.68,.66,10);
  oval(m,snow,0,1.61,0,.58,.535,.54,10);
  for (const y of [.32,.58,.84]) {
    const z = .66*sqrt(1-((y-.60)/.68)**2);
    oval(m,ink,.045,y,z,.063,.064,.035,4,GLASS);
    oval(m,gold,.045,y,z+.031,.026,.026,.012,3);
  }
  return m;
}
function scarf(i) {
  const m = new Mesh(), wool = scarves[i];
  band(m,wool,[[.38,1.035],[.51,1.055],[.535,1.12],[.50,1.215],[.44,1.25],[.31,1.23]]);
  band(m,cream,[[.530,1.095],[.539,1.12],[.536,1.132]]);
  const tail = t => [-.235-.12*t,1.15-.59*t,.469+.135*sin(t*1.8)];
  const knots = [0,.4,.71,.80,1];
  cord(m,wool,knots.map(tail),knots.map(()=>.107),CLOTH,10);
  cord(m,cream,[tail(.71),tail(.80)],[.112,.112],CLOTH,10);
  oval(m,wool,-.235,1.14,.47,.14,.125,.126,5,CLOTH);
  oval(m,wool,...tail(1),.109,.05,.11,4,CLOTH);
  for (let j=-2;j<=2;j++) cord(m,j%2 ? cream : wool,
    [[-.355+j*.038,.56,.60],[-.38+j*.042,.45+.01*(j%2),.60]],[.022,.016],CLOTH,5);
  return m;
}
function hat(i) {
  const m = new Mesh();
  if (i===0) {
    // 꼬리가 옆으로 접힌 산타 모자
    cord(m,red,[[0,1.96,0],[0,2.10,0],[.05,2.23,0],[.19,2.357,0],[.37,2.37,0],[.575,2.20,.04]],
      [.485,.447,.36,.21,.133,.035],CLOTH,16);
    band(m,cream,[[.34,1.91],[.507,1.92],[.54,2],[.495,2.08],[.39,2.09]]);
    oval(m,cream,.578,2.16,.05,.145,.15,.145,6);
  } else if (i===1) {
    band(m,ink,[[.32,1.94],[.63,1.95],[.64,2.006],[.39,2.024],[.414,2.48],[.44,2.505],[.426,2.55],[0,2.55]]);
    band(m,red,[[.397,2.032],[.405,2.165]]);
    for (const s of sides) oval(m,green,-.24+s*.076,2.164,.353,.052,.095,.04,4,CLOTH,-s*.94);
    oval(m,gold,-.24,2.105,.37,.071,.073,.06,5,GLASS);
  } else if (i===2) {
    band(m,mint,[[.495,1.945],[.464,2.11],[.37,2.275],[.22,2.375],[0,2.41]]);
    band(m,blue,[[.34,1.90],[.52,1.92],[.535,1.972],[.513,2.066],[.434,2.084]]);
    band(m,cream,[[.535,1.99],[.527,2.022]]);
    for (let j=0;j<12;j++) {
      const a = j*TAU/12;
      oval(m,cream,.429*sin(a),2.163,.429*cos(a),.038,.052,.038,3,CLOTH);
    }
    oval(m,gold,0,2.433,0,.132,.13,.132,6,CLOTH);
  } else {
    for (const s of sides) {
      oval(m,cream,.235*s,2.245,0,.145,.34,.124,7,SNOW,-s*.28);
      oval(m,blush,.244*s,2.27,.091,.078,.24,.041,6,CLOTH,-s*.28);
    }
    band(m,rose,[[.37,1.942],[.51,1.97],[.467,2.034],[.32,2.046]]);
  }
  return m;
}

// 2D와 3D 모두 볼을 따라 휘는 눈웃음과 입꼬리를 같은 제어점으로 그린다.
function expression(i, dot, line) {
  for (const s of sides) {
    const x = s*.205;
    dot(blush,s*.319,1.56,.09,.048);
    if (i===0 || (i===1 && s<0)) {
      dot(ink,x,1.68,.058,.079);
      dot('#ffffff',x-.016,1.705,.019,.022,.041);
    } else {
      const curve = i===3 ? -.036 : .046;
      line([[x-.077,1.658],[x-.038,1.658+curve*.8],[x,1.658+curve],
        [x+.038,1.658+curve*.8],[x+.077,1.658]],.022);
    }
  }
  if (i===2) {
    dot(ink,0,1.413,.113,.075);
    dot(rose,0,1.386,.068,.032,.036);
  } else if (i===3) dot(ink,0,1.407,.033,.043);
  else line([[-.135,1.45],[-.078,1.405],[0,1.39],[.076,1.41],[.135,i===1 ? 1.478 : 1.45]],.019);
}
function face(i) {
  const m = new Mesh();
  const depth = (x,y) => .54*sqrt(1-(x/.58)**2-((y-1.61)/.535)**2);
  expression(i,(col,x,y,w,h,lift=0) => {
    const z = depth(x,y)+lift, start = m.v.length;
    oval(m,col,x,y,z,w,h,lift ? .013 : col===blush ? .028 : .038,4,SNOW);
    if (col===blush) { // 양 볼의 바깥쪽은 뒤로 감긴다.
      const slope = x*(.54/.58)**2/z;
      for (let k=start;k<m.v.length;k+=10) m.v[k+2]-=slope*(m.v[k]-x);
    }
  },(points,r) => cord(m,ink,points.map(([x,y])=>[x,y,depth(x,y)+.004]),points.map(()=>r)));
  return m;
}
function nose(i) {
  const m = new Mesh();
  if (!i) {
    m.merge(cyl(.091,.012,.32,10,rgb(orange),SNOW),xf(0,1.566,.51,.36,1,1,1,1.51));
  } else {
    if (i===2) oval(m,'#92b7de',0,1.555,.535,.111,.10,.054,5);
    oval(m,i===1 ? red : '#ffffff',0,1.565,.572,.099,.094,.105,6,i===1 ? GLASS : SNOW);
    oval(m,'#ffffff',-.028,1.6,.658,.025,.021,.018,3);
  }
  return m;
}

// 한 팔을 양쪽 어깨에서 돌린다. 하트는 앞뒤가 모두 볼록한 장식.
function heart(m) {
  const front = m.vert([.558,.01,.094],[0,0,1],rgb(rose),SNOW);
  const back = m.vert([.558,.01,-.094],[0,0,-1],rgb(rose),SNOW);
  for (let j=0;j<24;j++) {
    const a = TAU*j/24, x = .163*sin(a)**3, y = .01*(13*cos(a)-5*cos(2*a)-2*cos(3*a)-cos(4*a));
    const len = Math.hypot(x,y), k = m.vert([.558+x,y,0],[x/len,y/len,0],rgb(rose),SNOW);
    const next = j===23 ? back+1 : k+1;
    m.tri(front,next,k); m.tri(back,k,next);
  }
  for (const s of sides) oval(m,cream,.48,.075,s*.05,.027,.035,.018,3);
}
function arm(i) {
  const m = new Mesh();
  cord(m,bark,[[0,0,0],[.24,-.02,0],[.40,.012,0],[.624,0,0]],[.047,.036,.032,.017]);
  if (!i) {
    for (const s of sides) cord(m,bark,[[.33,0,0],[.445,s*.113,0],[.506,s*.16,0]],[.032,.019,.005]);
  } else {
    oval(m,cream,.392,0,0,.062,.12,.10,4);
    if (i===1) {
      oval(m,red,.532,0,0,.16,.126,.10,5);
      oval(m,red,.49,.108,0,.079,.077,.071,4);
      for (const s of sides) oval(m,cream,.557,0,s*.094,.042,.042,.016,3);
    } else heart(m);
  }
  return m;
}
function ball() {
  const m = new Mesh();
  oval(m,snow,0,0,0,1,1,1,10);
  const bump = (x,y,z) => 1+.033*sin(6*x-3*z)*cos(7*y+z)+.019*sin(9*z+5*y+3*x);
  for (let k=0;k<m.v.length;k+=10) {
    const r = bump(m.v[k],m.v[k+1],m.v[k+2]);
    for (let j=0;j<3;j++) m.v[k+j]*=r;
  }
  for (let j=0;j<36;j++) {
    const a = j*2.39996, y = (j+.5)/18-1, f = sqrt(1-y*y), x = f*cos(a), z = f*sin(a);
    const r = bump(x,y,z)-.025, w = .047+.012*(j%4);
    oval(m,['#acd4ef','#ffffff','#d1e8ff'][j%3],x*r,y*r,z*r,w,w*.83,w,3);
  }
  return m;
}

// 먼 곳에서는 얼굴의 실밥과 손가락을 그리지 않고 모자와 목도리 색만 남긴다.
function distant(i) {
  const m=new Mesh();
  oval(m,snow,0,.6,0,.70,.68,.66,5);
  oval(m,snow,0,1.61,0,.58,.535,.54,5);
  oval(m,scarves[i],0,1.13,0,.55,.14,.55,4,CLOTH);
  for(const k of sides) oval(m,ink,.21*k,1.68,.50,.062,.062,.04,3);
  oval(m,orange,0,1.54,.6,.085,.08,.18,3);
  return m;
}
const cache = new WeakMap(), builders = [body,hat,scarf,face,nose,arm,ball,distant];
function lift(s, t, wave) {
  return !wave ? .39 : s>0 ? .94+.34*sin(5.8*t) : .39+.085*sin(2.9*t);
}
// player.js tilt와 같은 가수 비트: 로컬 Z 회전, X 회전 0. 이후 인스턴스 yaw 적용.
function put(d,x,y,z,yaw,scale,angle=0) {
  const a = d.arr, k = d.count++*8;
  a[k]=x; a[k+1]=y; a[k+2]=z; a[k+3]=yaw;
  a[k+4]=a[k+5]=a[k+6]=scale;
  a[k+7]=angle ? -(1024+((Math.round(angle*80)+256)*256+128)/8192) : .0684;
}
export function drawFigures(R, items, time=0) {
  let parts = cache.get(R);
  if (parts) { for (const d of parts) if (d) d.count=0; }
  if (!items.length) return;
  if (!parts) cache.set(R,parts=[]);
  function part(kind, i=0) {
    return parts[kind*5+i] ??= addDynamic(R,builders[kind](i),kind===5 ? 64 : 32);
  }
  for (let j=0;j<items.length && j<32;j++) {
    const {x,y,z,yaw=0,scale=1,style,wave,ball:r,roll=0} = items[j];
    if (r!=null) {
      // 로컬 Z를 진행 방향의 가로축으로 돌려 pitch의 각도 제한 없이 굴린다.
      if (r>0) put(part(6),x,y+r,z,yaw+PI/2,r,Math.atan2(sin(roll),cos(roll)));
      continue;
    }
    if(items[j].far) {
      put(part(7,style[1]),x,y,z,yaw,scale);
      put(part(1,style[0]),x,y,z,yaw,scale);
      continue;
    }
    put(part(0),x,y,z,yaw,scale);
    for (let k=0;k<4;k++) put(part(k+1,style[k]),x,y,z,yaw,scale);
    const hand = part(5,style[4]);
    for (const s of sides) {
      const dx = s*shoulder*scale;
      put(hand,x+cos(yaw)*dx,y+armY*scale,z-sin(yaw)*dx,yaw+(s<0 ? PI : 0),scale,lift(s,time,wave));
    }
  }
}

// 앨범용 벡터 그림. 작은 카드에서도 눈과 코가 묻히지 않도록 테두리를 더한다.
export function drawSnowCard(ctx, style, x, y, height, time=0) {
  const [cap,sc,eyes,snout,hands] = style, wool = scarves[sc];
  const scale = height/[2.56,2.55,2.563,2.58][cap];
  ctx.save(); ctx.translate(x,y); ctx.scale(scale,-scale);
  ctx.lineJoin='round'; ctx.lineCap='round';
  function paint(fill, edge, width=.014) {
    ctx.fillStyle=fill; ctx.fill();
    if (edge) { ctx.lineWidth=width; ctx.strokeStyle=edge; ctx.stroke(); }
  }
  function dot(col,x,y,w,h=w,edge,angle=0) {
    ctx.beginPath(); ctx.ellipse(x,y,w,h,angle,0,TAU); paint(col,edge);
  }
  function line(col,width,...points) {
    ctx.beginPath(); ctx.moveTo(...points[0]);
    for (let i=1;i<points.length;i++) ctx.lineTo(...points[i]);
    ctx.strokeStyle=col; ctx.lineWidth=width; ctx.stroke();
  }
  function puff(x,y,w,h=w,light='#ffffff',mid=snow,shade='#b7d6f3') {
    const g=ctx.createRadialGradient(x-w*.28,y+h*.37,0,x,y,Math.max(w,h));
    g.addColorStop(0,light); g.addColorStop(.67,mid); g.addColorStop(1,shade);
    dot(g,x,y,w,h,'#47618c50');
  }
  const shade='#28265338';
  dot('#5162a324',0,.086,.704,.086);
  for (const s of sides) {
    ctx.save(); ctx.translate(shoulder*s,armY); ctx.scale(s,1); ctx.rotate(lift(s,time,true));
    line(bark,.066,[0,0],[.24,-.02],[.41,.012],[.609,0]);
    if (!hands) {
      for (const side of sides) line(bark,.044,[.33,0],[.5,side*.15]);
    } else {
      dot(cream,.392,0,.062,.12,shade);
      if (hands===1) {
        dot(red,.49,.108,.079,.077,shade);
        puff(.54,0,.16,.126,'#ff929d',red,'#c71947');
        dot(cream,.557,0,.042);
      } else {
        ctx.beginPath(); ctx.moveTo(.558,-.17);
        ctx.bezierCurveTo(.19,.12,.535,.216,.558,.06);
        ctx.bezierCurveTo(.581,.216,.926,.12,.558,-.17);
        paint(rose,'#c31d5f'); dot(cream,.47,.073,.025,.032);
      }
    }
    ctx.restore();
  }
  puff(0,.612,.70,.604);
  for (const b of [.32,.58,.84]) {
    dot(shade,.048,b-.017,.07); dot(ink,.045,b,.063); dot(gold,.045,b,.026);
    dot(cream,.023,b+.029,.012);
  }
  puff(0,1.61,.58,.535);
  // 목도리의 두툼한 접힘과 끝술
  line(shade,.202,[-.203,1.094],[-.324,.549]);
  for (let j=-2;j<=2;j++) line(j%2 ? cream : wool,.033,[-.355+j*.038,.56],[-.38+j*.042,.45+.01*(j%2)]);
  line(wool,.201,[-.235,1.15],[-.355,.585]);
  line(cream,.052,[-.435,.722],[-.28,.692]);
  ctx.beginPath(); ctx.moveTo(-.46,1.23);
  ctx.bezierCurveTo(-.57,1.19,-.55,1.046,-.43,1.038);
  ctx.quadraticCurveTo(0,.95,.43,1.038);
  ctx.bezierCurveTo(.55,1.046,.57,1.19,.46,1.23);
  ctx.quadraticCurveTo(0,1.159,-.46,1.23); paint(wool,shade);
  line(cream,.032,[-.504,1.128],[-.27,1.084],[0,1.068],[.27,1.084],[.504,1.128]);
  dot(wool,-.235,1.13,.14,.128,shade);
  line('#ffffff58',.025,[-.312,1.167],[-.291,1.19],[-.252,1.201]);

  expression(eyes,(col,x,y,w,h)=>dot(col,x,y,w,h),(p,r)=>line(ink,2*r,...p));
  for (const s of sides) dot('#ffdbd6',s*.323-.021,1.574,.024,.011);
  if (snout===0) {
    ctx.beginPath(); ctx.moveTo(.236,1.58);
    ctx.quadraticCurveTo(-.106,1.752,-.079,1.543);
    ctx.quadraticCurveTo(-.056,1.437,.236,1.58); paint(orange,'#df5316');
    line('#ffcb68',.023,[-.035,1.592],[.012,1.606],[.071,1.595]);
  } else if (snout===1) puff(0,1.566,.099,.096,'#fff1ce',red,'#bb1036');
  else puff(0,1.566,.103,.098,'#ffffff','#ffffff','#90b8e2');

  if (cap===0) {
    ctx.beginPath(); ctx.moveTo(-.48,2);
    ctx.bezierCurveTo(-.356,2.584,.318,2.805,.613,2.192);
    ctx.lineTo(.498,2.163); ctx.lineTo(.389,2.22); ctx.lineTo(.46,2);
    ctx.closePath(); paint(red,shade);
    line('#ff9099',.032,[-.307,2.187],[-.219,2.302],[-.142,2.359]);
    line(cream,.162,[-.464,2.007],[0,1.981],[.464,2.007]);
    puff(.578,2.16,.145,.15,'#ffffff',cream,'#f3d5c9');
  } else if (cap===1) {
    ctx.beginPath(); ctx.moveTo(-.38,2); ctx.lineTo(-.43,2.51);
    ctx.quadraticCurveTo(0,2.59,.43,2.51); ctx.lineTo(.38,2); paint(ink);
    line('#575475',.056,[-.297,2.206],[-.315,2.448]);
    line(red,.12,[-.351,2.108],[.351,2.108]);
    line(ink,.085,[-.598,1.985],[.598,1.985]);
    for (const s of sides) dot(green,-.24+s*.076,2.164,.052,.095,null,-s*.94);
    puff(-.24,2.105,.071,.073,cream,gold,'#d38219');
  } else if (cap===2) {
    dot(mint,0,2.007,.471,.395,shade);
    for (let j=-2;j<=2;j++) dot(cream,j*.158,2.172,.037,.05);
    line(blue,.179,[-.436,1.99],[.436,1.99]);
    line(cream,.029,[-.502,2.012],[.502,2.012]);
    puff(0,2.433,.132,.13,cream,gold,'#ed8f12');
  } else {
    for (const s of sides) {
      dot(cream,.235*s,2.245,.145,.34,'#c69fa5',-s*.28);
      dot(blush,.244*s,2.27,.078,.24,null,-s*.28);
    }
    line(rose,.079,[-.44,1.972],[-.227,2.006],[.227,2.006],[.44,1.972]);
  }
  ctx.restore();
}
