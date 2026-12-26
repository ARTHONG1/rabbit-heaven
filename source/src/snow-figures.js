// 조립식 눈사람. +Z가 앞, 발밑이 원점. 앨범도 같은 팔 관절과 표정, 배색을 쓴다.
import { Mesh, xf, lathe } from './mesh.js';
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

// 위도선마다 정점을 공유한다. 작은 장식은 3~4단, 큰 눈덩이는 거리별로 세분한다.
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
// 이음매와 극점이 공유된 메시만. 변형이 끝난 뒤 실제 삼각형 넓이로 법선을 평균한다.
function smoothMesh(m, first, index) {
  const v=m.v;
  for (let k=first;k<v.length;k+=10) v[k+3]=v[k+4]=v[k+5]=0;
  for (let i=index;i<m.i.length;i+=3) {
    const a=10*m.i[i], b=10*m.i[i+1], c=10*m.i[i+2];
    const x=v[b]-v[a], y=v[b+1]-v[a+1], z=v[b+2]-v[a+2];
    const u=v[c]-v[a], w=v[c+1]-v[a+1], t=v[c+2]-v[a+2];
    for (let j=i;j<i+3;j++) {
      const k=10*m.i[j];
      v[k+3]+=y*t-z*w; v[k+4]+=z*u-x*t; v[k+5]+=x*w-y*u;
    }
  }
  for (let k=first;k<v.length;k+=10) {
    const len=Math.hypot(v[k+3],v[k+4],v[k+5]) || 1;
    v[k+3]/=len; v[k+4]/=len; v[k+5]/=len;
  }
}
// 열린 단면을 따라 한 줄씩 잇는다. 정점·법선 계산은 부품을 처음 올릴 때뿐이다.
function rings(m, profile, n, mat, sample, cap=false) {
  const first=m.v.length, index=m.i.length;
  for (let j=0;j<profile.length;j++) {
    const start=m.count;
    for (let i=0;i<n;i++) {
      const [p,col]=sample(profile[j],TAU*i/n);
      m.vert(p,[0,0,0],col,mat);
      if (j) {
        const a=start+i, b=start+(i+1)%n;
        m.tri(a-n,a,b); m.tri(a-n,b,b-n);
      }
    }
  }
  if (cap) {
    const a=m.count-n;
    for (let i=1;i<n-1;i++) m.tri(a,a+i+1,a+i);
  }
  smoothMesh(m,first,index);
}
const tint = (hex,f) => rgb(hex).map(c=>c*f);
function cord(m, colour, points, radii, mat=SNOW, n=6) {
  tube(m,points,radii,n,mat,{colour:rgb(colour)});
}

// 같은 눈덩이 함수를 장식의 뒷면에도 쓴다. b는 중심에서 잰 높이(-1~1).
const head = {y:1.61,h:.55,w:.607,d:.564}, belly = {y:.60,h:.69,w:.75,d:.707};
function centre(o,b) { return o===head ? .009-.022*b : -.012+.026*b; }
function packed(o,b,x,z) {
  const u = o===head ? b+2 : b;
  return 1-(o===head ? .028 : .083)*b + .021*sin(4*x+3*u)*cos(5*z-2*u)
    + .013*sin(7*z+6*u+2*x)*cos(6*x-3*u) + .006*cos(13*x+9*z)*sin(15*u-6*z);
}
function depth(o,x,y) {
  const b=(y-o.y)/o.h, u=(x-centre(o,b))/o.w;
  let r=1, z=0;
  for (let j=0;j<3;j++) {
    z=sqrt(Math.max(0,1-b*b-(u/r)**2));
    r=packed(o,b,u/r,z);
  }
  return o.d*z*r;
}
const buttons = [[.028,.32],[.049,.58],[.036,.84]];
const falloff = x => Math.exp(-x*x);
function lump(m,o,n) {
  const v=m.v, first=v.length, index=m.i.length;
  oval(m,snow,0,0,0,1,1,1,n,SNOW);
  for (let k=first;k<v.length;k+=10) {
    const a=v[k], b=v[k+1], f=v[k+2], r=packed(o,b,a,f);
    const x=v[k]=centre(o,b)+a*o.w*r, y=v[k+1]=o.y+b*o.h;
    v[k+2]=f*o.d*r;
    // 모자, 목도리, 바닥에 눌린 곳은 차가운 색. 앞쪽에만 표정과 단추의 접촉 그림자.
    let ao;
    if (o===head) {
      ao=.31*falloff((y-1.2)/.124)+.23*falloff((y-1.975)/.114);
      if (f>0) ao+=.26*falloff(x/.116)*falloff((y-1.542)/.09)
        +.15*falloff((Math.abs(x)-.205)/.09)*falloff((y-1.65)/.077);
    } else {
      ao=.38*falloff(y/.20)+.31*falloff((y-1.105)/.126)
        +.24*falloff(f/.15)*falloff((y-.982)/.09);
      if (f>0) {
        ao+=.23*falloff((x+.35-.18*(y-.56))/.134)*falloff((y-.856)/.345);
        for (const [u,t] of buttons) ao+=.28*falloff((x-u)/.083)*falloff((y-t+.018)/.076);
      }
    }
    const light=.985+.015*sin(15*a+7*b)*cos(17*f-8*b);
    v[k+6]*=light-ao; v[k+7]*=light-.79*ao; v[k+8]*=light-.51*ao;
  }
  smoothMesh(m,first,index);
}
// 납작하게 깨진 석탄 조각. 가장자리는 눈에 묻히고 윗면은 조각마다 달라진다.
function coal(m,o,x,y,w,h,seed) {
  rings(m,[[1,-.028],[1,.012],[.73,.036],[.32,.042]],8,GLASS,([r,d],a)=>{
    const size=r*(1+.105*sin(3*a+seed)+.068*cos(5*a-seed));
    const u=x+w*size*cos(a), t=y-h*size*sin(a+.11*cos(a+seed));
    const z=depth(o,u,t)+d+.005*size*sin(2*a+seed);
    return [[u,t,z],tint('#29293b',.85+.39*cos(3*a+seed)+.28*sin(5*a+d*80)+d*6)];
  },true);
}
function body(inspect) {
  const m = new Mesh();
  lump(m,belly,inspect ? 30 : 10);
  lump(m,head,inspect ? 30 : 10);
  // 아랫단을 둘러싸고 바닥 속으로 사라지는 다진 눈더미.
  rings(m,[[.82,-.025,.78],[.692,.058,.97],[.55,.103,.88],[.34,.085,.62]],inspect ? 52 : 16,SNOW,([r,y,f],a)=>{
    const lobe=.049*cos(5*a)+.036*sin(3*a+.3)+.019*sin(9*a);
    return [[(r+lobe)*cos(a),y*(1+.22*sin(4*a)+.16*cos(7*a)),.94*(r+lobe)*sin(a)],tint(snow,f)];
  });
  if (inspect) for (let j=0;j<25;j++) {
    const a=j*2.4, r=.68+.095*sin(j*1.7), w=.026+.034*cos(j*1.1)**2;
    oval(m,snow,r*cos(a),.016+.014*sin(3*a),.94*r*sin(a),w,w*.78,w*1.26,3);
  }
  for (const [x,y] of buttons) {
    coal(m,belly,x,y,.066,.065,y*12);
    oval(m,gold,x,y,depth(belly,x,y)+.042,.025,.026,.012,3,GLASS);
  }
  return m;
}

// 목도리와 모자의 줄무늬도 바탕과 같은 주름을 따라간다.
function band(m, colour, profile, drape=false) {
  rings(m,profile,drape ? 18 : 20,CLOTH,([r,y,f=1],a)=>{
    const fold=.012*sin(3*a+.35)+.007*cos(6*a-.8), radius=r*(1+fold);
    const sag=drape ? -.043*sin(a)+.022*cos(a)+.008*sin(3*a) : .009*sin(3*a);
    return [[radius*cos(a),y+sag,radius*sin(a)],tint(colour,f*(.958+3*fold))];
  });
}
function scarf(i) {
  const m = new Mesh(), wool = scarves[i];
  band(m,wool,[[.39,1.051,.51],[.549,1.053,.74],[.573,1.095],[.565,1.136,.8],
    [.559,1.17,.72],[.56,1.214],[.518,1.258],[.395,1.257,.65],[.325,1.184,.48]],true);
  band(m,cream,[[.576,1.1,.92],[.571,1.136,1]],true);
  // 납작한 천 끝은 배를 감싸고 살짝 비틀린다.
  function tail(t,u,d) {
    const x=-.232-.127*t+.018*sin(5*t)+u, y=1.15-.59*t-.16*u;
    return [x,y,Math.max(.493+.39*u,depth(belly,x,y)+.034)+d+.01*sin(19*u+4*t)];
  }
  const cloth = (colour,rows) => rings(m,rows,10,CLOTH,([t,r,f],a)=>
    [tail(t,.112*r*cos(a),-.056*r*sin(a)),tint(colour,f*(.92+.08*cos(4*a)))],colour===wool);
  cloth(wool,[[0,.77,.68],[.23,.93,.8],[.45,1,1],[.71,1,.92],[.80,1,.88],[.968,1.04,1],[1,.95,.88],[1.02,.19,.64]]);
  cloth(cream,[[.709,1.067,.92],[.802,1.067,1]]);
  oval(m,wool,-.235,1.132,.518,.152,.129,.121,5,CLOTH,-.32);
  cord(m,wool,[[-.326,1.183,.577],[-.287,1.122,.63],[-.22,1.054,.598]],[.022,.023,.016],CLOTH);
  for (let j=-2;j<=2;j++) {
    const [x,y,z]=tail(1,j*.041,0);
    cord(m,j%2 ? cream : wool,[[x,y+.025,z],[x-.009,y-.042,z+.006],[x-.028+.009*sin(j*4),y-.104+.012*cos(j*2),z+.018]],
      [.021,.018,.009],CLOTH,5);
  }
  return m;
}
function pom(m,col,x,y,z,r) {
  const first=m.v.length, index=m.i.length, v=m.v;
  oval(m,col,0,0,0,1,1,1,6,CLOTH);
  for (let k=first;k<v.length;k+=10) {
    const tuft=sin(8*v[k]+5*v[k+2])*cos(9*v[k+1]-4*v[k]);
    const size=r*(1+.108*tuft);
    v[k]=x+size*v[k]; v[k+1]=y+size*v[k+1]; v[k+2]=z+size*v[k+2];
    for(let j=6;j<=8;j++) v[k+j]*=.88+.12*tuft;
  }
  smoothMesh(m,first,index);
}
function hat(i) {
  const m = new Mesh();
  if (i===0) {
    // 꼬리가 옆으로 접힌 산타 모자
    tube(m,[[0,1.96,0],[0,2.10,0],[.05,2.23,0],[.19,2.357,0],[.37,2.37,0],[.575,2.20,.04]],
      [.485,.447,.36,.21,.133,.035],16,CLOTH,{colour:rgb(red),
        shape:(a,p,t)=>1+.033*cos(5*a+3*t)+.024*sin(3*a-6*t)});
    band(m,cream,[[.34,1.914,.59],[.503,1.918,.82],[.54,1.955],[.55,2.016],[.506,2.079],[.39,2.09,.68]]);
    pom(m,cream,.578,2.16,.05,.148);
  } else if (i===1) {
    // 챙의 모서리는 매끈한 털모자와 달리 각을 살린다.
    m.merge(lathe([[.32,1.94],[.63,1.95],[.64,2.006],[.39,2.024],[.414,2.48],[.44,2.505],[.426,2.55],[0,2.55]],20,rgb(ink),CLOTH),xf(0,0,0));
    band(m,red,[[.384,2.034,.55],[.408,2.05,.88],[.412,2.15],[.389,2.164,.6]]);
    band(m,gold,[[.41,2.062],[.412,2.071]]);
    for (const s of sides) oval(m,green,-.24+s*.076,2.164,.353,.052,.095,.04,4,CLOTH,-s*.94);
    oval(m,gold,-.24,2.105,.37,.071,.073,.06,5,GLASS);
  } else if (i===2) {
    band(m,mint,[[.495,1.945,.58],[.464,2.11,.8],[.37,2.275],[.22,2.375],[.03,2.41,.63]]);
    band(m,blue,[[.34,1.90,.55],[.52,1.92,.86],[.535,1.972],[.513,2.066],[.434,2.084,.6]]);
    band(m,cream,[[.535,1.99],[.527,2.022]]);
    for (let j=0;j<12;j++) {
      const a = j*TAU/12;
      oval(m,cream,.429*sin(a),2.163,.429*cos(a),.038,.052,.038,3,CLOTH);
    }
    pom(m,gold,0,2.433,0,.132);
  } else {
    for (const s of sides) {
      oval(m,cream,.235*s,2.245,0,.145,.34,.124,7,SNOW,-s*.28);
      oval(m,blush,.244*s,2.27,.091,.078,.24,.041,6,CLOTH,-s*.28);
    }
    band(m,cream,[[.521,1.979],[.509,1.994]]);
    band(m,rose,[[.37,1.942,.58],[.498,1.955],[.517,1.98],[.467,2.034],[.32,2.046,.66]]);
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
  expression(i,(col,x,y,w,h,lift=0) => {
    if (col===ink) return coal(m,head,x,y,w,h,x*9+y);
    const z=depth(head,x,y), start=m.v.length, index=m.i.length;
    oval(m,col,x,y,z+lift,w,h,lift ? .013 : .026,lift ? 3 : 4,SNOW);
    // 볼과 눈의 반짝임도 얼굴의 곡률에 맞춘다.
    for (let k=start;k<m.v.length;k+=10) {
      m.v[k+2]+=depth(head,m.v[k],m.v[k+1])-z;
    }
    smoothMesh(m,start,index);
  },(points,r) => {
    const path=points.map(([x,y])=>[x,y,depth(head,x,y)-.005]);
    cord(m,ink,path,[r*.78,r,r,r,r*.78]);
  });
  return m;
}
function nose(i) {
  const m = new Mesh(), z=depth(head,0,1.565);
  if (!i) {
    // 당근은 살짝 휘고 칼자국마다 밝기와 굵기가 달라진다. 뿌리는 눈 안쪽에 묻는다.
    rings(m,[[0,.088,.56],[.053,.098,.91],[.089,.092,1],[.098,.084,.66],[.109,.087,.96],
      [.17,.071,.98],[.183,.062,.75],[.194,.064,.93],[.267,.044,1],[.313,.023,.86],[.35,.002,.96]],
      9,SNOW,([t,r,f],a)=>{
        const cut=sin(3*a+9*t), u=r*(1+.048*cut), v=t+.065*r*sin(a+t*27);
        return [[.32*v+.27*v*v+u*cos(a),1.565+.04*v+.012*sin(16*v)-u*sin(a),z-.055+.92*v-.36*u*cos(a)],
          tint(orange,f*(.923+.077*cut))];
      },true);
  } else {
    if (i===2) oval(m,'#92b7de',0,1.555,z,.111,.10,.054,5);
    oval(m,i===1 ? red : '#ffffff',0,1.565,z+.035,.099,.094,.105,6,i===1 ? GLASS : SNOW);
    oval(m,'#ffffff',-.028,1.6,z+.121,.025,.021,.018,3);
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
function twig(m,points,radii) {
  const v=m.v, first=v.length;
  tube(m,points,radii,5,SNOW,{colour:rgb(bark),shape:(a,p,t)=>1+.093*cos(3*a+5*t)});
  for (let k=first;k<v.length;k+=10) {
    const grain=.79+.31*sin(3*v[k+4]+v[k]*8)+.185*cos(v[k+5]*4+v[k]*17);
    for (let j=6;j<=8;j++) v[k+j]*=grain;
  }
}
function arm(i) {
  const m = new Mesh();
  const stem=[[0,0,0],[.161,-.006,.013],[.24,-.023,.004],[.326,.001,-.013],[.397,.015,0]];
  const radii=[.05,.04,.037,.043,.035];
  if (!i) {
    stem.push([.485,.002,.018],[.573,.004,.012],[.627,.022,.014],[.635,.026,.014]);
    radii.push(.026,.021,.015,.001);
  }
  twig(m,stem,radii);
  twig(m,[[.215,-.016,.01],[.238,-.045,.03],[.245,-.051,.047]],[.024,.019,.003]);
  if (!i) {
    twig(m,[[.323,.003,-.014],[.397,.065,-.029],[.423,.119,-.022],[.503,.167,-.04]],[.031,.023,.016,.004]);
    twig(m,[[.393,.062,-.025],[.449,.07,.022],[.472,.091,.04]],[.015,.009,.002]);
    twig(m,[[.354,.008,-.012],[.412,-.081,-.021],[.471,-.112,.005],[.509,-.165,.01]],[.026,.019,.014,.003]);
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
  oval(m,snow,0,.6,0,belly.w,belly.h,belly.d,5);
  oval(m,snow,0,1.61,0,head.w,head.h,head.d,5);
  oval(m,scarves[i],0,1.13,0,.55,.14,.55,4,CLOTH);
  for(const k of sides) oval(m,ink,.21*k,1.68,.515,.062,.062,.04,3);
  oval(m,orange,0,1.54,.6,.085,.08,.18,3);
  return m;
}
// Convex enamel maker's pin, attached to the middle button. One shared mesh
// for the bezel and one per numeral, not one GPU allocation per creator.
function pin() {
  const m=new Mesh();
  function plate(w,h,z,colour,mat){
    const path=[],r=h*.69;
    for(let j=0;j<4;j++)for(let i=0;i<=4;i++){
      const a=(j+i/4)*PI/2;
      path.push([(j===0||j===3?w-r:r-w)+r*cos(a),(j<2?h-r:r-h)+r*sin(a)]);
    }
    const center=m.vert([0,0,z],[0,0,1],rgb(colour),mat);
    for(const [x,y] of path)m.vert([x,y,z],[0,0,1],rgb(colour),mat);
    for(let i=0;i<path.length;i++){
      const a=i+1,b=(i+1)%path.length+1;
      m.tri(center,center+a,center+b);
      const [x,y]=path[i],[u,v]=path[b-1],d=Math.hypot(v-y,u-x),n=[(v-y)/d,(x-u)/d,0];
      const k=m.count;
      for(const point of [[x,y,z],[x,y,z-.043],[u,v,z-.043],[u,v,z]])m.vert(point,n,rgb(colour),mat);
      m.tri(k,k+1,k+2);m.tri(k,k+2,k+3);
    }
  }
  plate(.492,.157,0,'#ba6322',GLASS);
  plate(.485,.15,.015,'#ffc961',GLASS);
  plate(.463,.126,.024,'#102744',CLOTH);
  // Gold rabbit seal and a pair of ears.
  for(const s of sides)oval(m,cream,-.354+s*.028,.046,.034,.021,.056,.009,4,SNOW,-s*.26);
  oval(m,'#ffe1a0',-.354,-.029,.034,.062,.052,.013,5,GLASS);
  return m;
}
function digitStrokes(i,draw) {
  const mask=[63,6,91,79,102,109,125,7,127,111][i];
  // Seven strokes in clockwise order from the top, then the crossbar.
  const strokes=[[0,.063],[.034,.032],[.034,-.032],[0,-.063],[-.034,-.032],[-.034,.032],[0,0]];
  strokes.forEach(([x,y],bit)=>{
    if(!(mask&(1<<bit)))return;
    draw(x,y,x ? .011 : .034,x ? .032 : .011);
  });
}
function numeral(i) {
  const m=new Mesh();
  digitStrokes(i,(x,y,w,h)=>{
    const k=m.count;
    for(const [u,v] of [[-w,-h],[w,-h],[w,h],[-w,h]])m.vert([x+u,y+v,0],[0,0,1],rgb('#fff5ce'),39);
    m.tri(k,k+1,k+2);m.tri(k,k+2,k+3);
  });
  return m;
}
function badgeDigits(n,draw){
  const text=String(n),font=Math.min(1.24,6.6/text.length);
  for(let k=0;k<text.length;k++)draw(+text[k],.076+(k-(text.length-1)/2)*.104*font,font);
}
const cache = new WeakMap(), builders = [body,hat,scarf,face,nose,arm,ball,distant,pin,numeral];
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
    return parts[kind*10+i] ??= addDynamic(R,builders[kind](i),kind===9 ? 32*7 : kind===5 ? 64 : 32);
  }
  for (let j=0;j<items.length && j<32;j++) {
    const {x,y,z,yaw=0,scale=1,style,wave,ball:r,roll=0} = items[j];
    if (r!=null) {
      // 로컬 Z를 진행 방향의 가로축으로 돌려 pitch의 각도 제한 없이 굴린다.
      if (r>0) put(part(6),x,y+r,z,yaw+PI/2,r,Math.atan2(sin(roll),cos(roll)));
      continue;
    }
    const n=items[j].n;
    if(Number.isInteger(n)&&n>0&&n<1e7) {
      const c=cos(yaw),s=sin(yaw);
      const stamp=(batch,u,v,k)=>put(batch,x+(u*c+v*s)*scale,y+.58*scale,z+(v*c-u*s)*scale,yaw,scale*k);
      stamp(part(8),0,.763,1);
      badgeDigits(n,(i,u,font)=>stamp(part(9,i),u,.796,font));
    }
    if(items[j].far) {
      put(part(7,style[1]),x,y,z,yaw,scale);
      put(part(1,style[0]),x,y,z,yaw,scale);
      continue;
    }
    put(part(0,items[j].inspect && R.gl ? 1 : 0),x,y,z,yaw,scale);
    for (let k=0;k<4;k++) put(part(k+1,style[k]),x,y,z,yaw,scale);
    const hand = part(5,style[4]);
    for (const s of sides) {
      const dx = s*shoulder*scale;
      put(hand,x+cos(yaw)*dx,y+armY*scale,z-sin(yaw)*dx,yaw+(s<0 ? PI : 0),scale,lift(s,time,wave));
    }
  }
}

// 앨범용 벡터 그림. 작은 카드에서도 눈과 코가 묻히지 않도록 테두리를 더한다.
export function drawSnowCard(ctx, style, x, y, height, time=0, n) {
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
  if(n){
    ctx.translate(0,.58);
    line('#ffc961',.30,[-.34,0],[.34,0]);
    line('#102744',.246,[-.34,0],[.34,0]);
    for(const s of sides)dot(cream,-.354+s*.028,.046,.021,.056,null,-s*.26);
    dot('#ffe1a0',-.354,-.029,.062,.052);
    ctx.fillStyle='#fff5ce';
    badgeDigits(n,(i,u,font)=>digitStrokes(i,(x,y,w,h)=>{
      ctx.fillRect(u+(x-w)*font,(y-h)*font,2*w*font,2*h*font);
    }));
  }
  ctx.restore();
}
