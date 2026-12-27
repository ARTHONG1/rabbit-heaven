// +Z가 앞. 토끼와 단면 보간, 관절, 각막 좌표를 공유하고 양털만 별도로 심는다.
import { Mesh } from './mesh.js';
import { loft } from './rabbit.js';
import { rng, vnoise } from './math.js';
const {sin,cos,hypot,abs,exp,PI}=Math, TAU=2*PI;
const sides=[-1,1], FLEECE=46, DOWN=47, EYE=17, SKIN=18, DETAIL=19;
const shell=[1,.816,.657], milk=[1,.941,.815], rose=[1,.36,.319],
  ink=[.119,.053,.032], chestnut=[.46,.201,.093], wool=[.73,.061,.058];
const clamp=x=>Math.min(1,Math.max(0,x));
const shade=(c,k)=>[c[0]*k,c[1]*k,c[2]*k];
const mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
const unit=(x,y,z)=>{const d=hypot(x,y,z)||1;return [x/d,y/d,z/d];};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const offset=(p,u,a,v,b)=>p.map((x,i)=>x+u[i]*a+v[i]*b);
const gauss=(a,b)=>exp(-a*a-b*b);

// 관을 따라 단면을 회전. 입술의 굴곡과 콧구멍, 방울의 고리에 사용한다.
function pipe(m,path,radius,color,rows,cols,mat=DETAIL){
  let v=[0,0,1];
  for(let j=0;j<=rows;j++){
    const t=j/rows,p=path(t),axis=unit(...sub(path(t+.0001),path(t-.0001)));
    const u=unit(...cross(v,axis));v=cross(axis,u);
    for(let i=0;i<cols;i++){
      const a=TAU*i/cols,r=radius(t,a),n=u.map((x,k)=>x*cos(a)+v[k]*sin(a));
      const id=m.vert(p.map((x,k)=>x+n[k]*r),n,color(t,a),mat);
      if(j){const next=i+1===cols?id+1-cols:id+1;
        m.tri(id-cols,next-cols,id);m.tri(id,next-cols,next);}
    }
  }
}

// 양모의 낮은 굴곡은 단면 자체에 넣어 뿌리와 그림자가 실루엣을 따라간다.
function crimp(x,y,z){
  const warp=vnoise(7*x+4*z,9*y-3*z);
  const a=vnoise(16*x+9*z+.58*warp,17*y-13*z);
  const b=vnoise(23*z-7*x,18*x+21*y-.73*a);
  // 작은 소용돌이가 이어지는 경계만 패이게 하여 둥근 털 다발을 만든다.
  const tuft=cos(47*x+warp*2.1+sin(39*z))+cos(52*y+1.3*a)+cos(48*z+1.4*warp);
  return .32*warp+.26*a+.14*b+.28*Math.tanh(.93*tuft);
}
function fleece(m,rings,detail,cap=false){
  const start=m.i.length;
  loft(m,rings,detail?4:1,detail?68:24,FLEECE,(x,y,z)=>{
    const tone=crimp(x,y,z),under=cap?clamp((y+.19)*3):clamp((y-.31)*2.3);
    const shadow=cap?0:.29*gauss((y-.87)*7,(z-.37)*4);
    const scarlet=mix(wool,[1,.186,.124],clamp(tone+.28)*.69);
    const hollow=clamp(-tone*2.4-.12);
    // 눈 위의 작은 크림색 앞머리와 목 아래의 밝은 턱받이털.
    const tuft=cap?gauss((x+.019)/.154,(y-.199)/.111)*clamp((z-.196)*11)
                  :gauss(x/.183,(y-.54)/.17)*clamp((z-.412)*9);
    return shade(mix(scarlet,milk,clamp(tuft*1.69-.27)),.74+.27*under+.28*tone-shadow-.12*hollow);
  },(p,u,v)=>{
    const [x,y,z]=p,k=crimp(x,y,z),h=cap?(y-.1)/.33:(y-.66)/.35;
    const d=(cap?.042:.046)*k;
    const w=clamp(abs(x)*12+abs(z-(cap?-.055:-.07))*6);
    p[0]+=d*u*w;p[2]+=d*v*w;p[1]+=d*h;
    if(cap) p[1]-=clamp(v)*clamp((z-.15)*9)*(.025+.023*cos(22*x+.38)+.012*sin(36*x)+.013*cos(60*x+.5));
  });
  if(detail){
    fibres(m,start,cap?902:764,cap?.021:.024,cap?282:322,true,null,cap?.351:1.025);
    if(cap) forelock(m);
  }
}

// 이마 앞머리는 긴 고리 모양의 양털 다발이 옆 다발 위로 비스듬히 눕는다.
// 양 끝은 이마 안으로 넣고 바깥으로 솟는 가운데 섬유만 빛을 받는다.
function forelock(m){
  const rand=rng(1207),start=m.i.length;
  for(let i=-3;i<=3;i++){
    const x=i*.053-.008,y=.198+abs(i)*.012+.018*rand(),z=.301-1.38*x*x;
    const lean=.018*rand()+.017, drop=.042+.021*rand();
    const path=t=>[x+.026*sin(t*TAU)-lean*t,y+drop*cos(PI*t)+.012*sin(t*TAU),
      z-.068+.098*sin(PI*t)+.014*t-.112*t**5];
    const color=mix(wool,milk,clamp(1.26-.1*i*i));
    pipe(m,path,(t,a)=>.026*(.33+.67*sin(PI*t))*(1+.076*cos(4*a+12*t)),
      (t,a)=>shade(color,.87+.09*sin(PI*t)+.075*cos(4*a+12*t)),17,9,FLEECE);
  }
  fibres(m,start,1070,.017,134,true);
}

// 표면적에 비례한 고정 난수 표본. 뿌리에서 밖으로 솟았다가 다시 눕는
// 가는 C자 띠와 짧은 솜털을 섞는다. 머리카락이 시점에 따라 움직이지 않는다.
function fibres(m,start,density,len,seed,curly=false,filter=null,crownY=Infinity){
  const rand=rng(seed),v=m.v,end=m.i.length;
  for(let j=start;j<end;j+=3){
    const a=m.i[j]*10,b=m.i[j+1]*10,c=m.i[j+2]*10;
    const vec=k=>[v[k]-v[a],v[k+1]-v[a+1],v[k+2]-v[a+2]];
    const count=Math.floor(hypot(...cross(vec(b),vec(c)))*.5*density+rand());
    for(let l=0;l<count;l++){
      const f=Math.sqrt(rand()),g=f*rand(),at=k=>v[a+k]*(1-f)+v[b+k]*(f-g)+v[c+k]*g;
      const p=[at(0),at(1),at(2)];if(filter&&!filter(...p))continue;
      const n=unit(at(3),at(4),at(5)),col=shade([at(6),at(7),at(8)],.91+.22*rand());
      const lateral=unit(...cross(n,[rand()-.5,-.52,-.29+rand()*.32]));
      // 정수리와 목 관절 위의 고리는 짧게 눕혀 원래 외곽선을 지킨다.
      const crown=clamp((p[1]-crownY)*14);
      const flow=cross(lateral,n),r=len*(.55+.74*rand())*(1-.41*crown);
      const curl=curly && rand()<.68, steps=curl?3:1;
      // 한 다발의 이웃 고리들은 같은 방향으로 감기고, 높이와 폭은 한 올마다 다르다.
      const lock=curl?vnoise(11*p[0]+8*p[2],13*p[1]-6*p[2]):0;
      const angle=curl?lock*2.7+(rand()-.5)*1.58:0;
      const turn=(rand()<.5-.48*lock?-1:1)*(2.35+rand()*1.32)*Number(curl);
      const width=Math.min((curl?.154:.094)*r,(curl?.0043:.0015)*(.74+rand()*.67));
      let prev;
      for(let k=0;k<=steps;k++){
        const t=k/steps,arch=sin(t*PI);
        const h=curl?r*((.68+.13*lock)*arch+.23*t):r*t*.66;
        const a=angle+turn*t*.5,bend=angle+turn*t;
        const span=curl?r*.95*sin(.5*t*abs(turn)):r*t;
        const side=lateral.map((x,i)=>x*cos(bend)-flow[i]*sin(bend));
        const root=offset(p,n,h-.0017,flow,span*cos(a));
        const pos=offset(root,lateral,span*sin(a),n,0),w=width*(1-.94*t*t);
        const color=shade(col,curl?.74+.36*arch+.14*t:.90+.28*t);
        const id=m.vert(offset(pos,side,w,n,0),n,color,v[b+9]);
        m.vert(offset(pos,side,-w,n,0),n,color,v[b+9]);
        if(k){m.tri(prev,prev+1,id);m.tri(id,prev+1,id+1);}
        prev=id;
      }
    }
  }
}

// 얼굴과 그 위의 눈·입술이 같은 표면을 참조한다. y 고도별 타원에
// 짧은 콧등, 두 갈래 윗입술, 볼살과 얕은 눈확을 부드럽게 조각한다.
const eyeX=.148, eyeY=.045, eyeW=.067, eyeH=.064;
const socket=(x,y)=>gauss((abs(x)-eyeX)/.076,(y-eyeY)/.074);
const cheek=(x,y)=>gauss((abs(x)-.183)/.085,(y+.054)/.069);
function faceZ(x,y,r){
  const lip=gauss((abs(x)-.052)/.042,(y+.118)/.046);
  const snout=.09*gauss(x/.142,(y+.116)/.117)+.024*lip;
  const bridge=.024*gauss(x/.064,(y+.002)/.107);
  return .043+.246*r+clamp(r*2)*(snout+bridge+.021*cheek(x,y)-.008*socket(x,y));
}
const width=y=>.294-.037*clamp(-y*5)**2;
const surface=(x,y)=>faceZ(x,y,Math.sqrt(Math.max(0,1-((y-.036)/.27)**2-(x/width(y))**2)));

// 위아래로 닫히는 매개변수 곡면. 한 방향은 극점, 다른 방향은 이음새 없이 감싼다.
function surfaceMesh(m,rows,cols,point,color,mat){
  for(let j=0;j<=rows;j++)for(let k=0;k<cols;k++){
    const t=j/rows,a=TAU*k/cols,h=.0001,p=point(t,a);
    const lat=unit(...sub(point(t+h,a),point(t-h,a)));
    const b=Math.max(h,Math.min(1-h,t));
    const lon=unit(...sub(point(b,a+h),point(b,a-h)));
    const id=m.vert(p,unit(...cross(lon,lat)),color(p,t,a),mat);
    if(j){const next=k+1===cols?id+1-cols:id+1;
      m.tri(id-cols,next-cols,id);m.tri(id,next-cols,next);}
  }
}
function cornea(m,s,detail){
  // 동그란 각막의 바깥쪽은 피부 안으로 묻고, 눈꼬리는 살짝 낮춘다.
  // 중앙에 빛이 맺히도록 안쪽의 경사를 완만하게 하고 가장자리만 급하게 꺾는다.
  const point=(t,a)=>{
    const u=sin(PI*t)*sin(a),v=-cos(PI*t),w=sin(PI*t)*cos(a);
    const x=s*eyeX+eyeW*u,y=eyeY+v*eyeH-.005*u*s;
    return [x,y,surface(x,y)-.002+.044*w];
  };
  surfaceMesh(m,detail?18:8,detail?36:16,point,(_,t,a)=>
    [sin(PI*t)*sin(a),-cos(PI*t),3+sin(PI*t)*cos(a)],EYE);
}
function muzzle(m,detail){
  // 3차원 코끝: 위쪽 두 콧방울 사이에 작은 골, 아래쪽은 인중으로 가늘어진다.
  const tip=(x,y)=>.019*gauss(x/.056,(y+.078)/.031)+.006*gauss((abs(x)-.029)/.019,(y+.075)/.019);
  const nose=(t,a)=>{
    const v=-cos(PI*t),u=sin(PI*t)*sin(a),w=sin(PI*t)*cos(a);
    const x=.059*u*(1+.29*v),y=-.081+.032*v+.006*u*u;
    return [x,y,surface(x,y)-.003+tip(x,y)*w];
  };
  surfaceMesh(m,detail?14:7,detail?32:16,nose,([x,y])=>
    shade([.74,.224,.196],.73+.28*clamp((y+.097)*29)-.14*gauss(x/.007,0)),SKIN);
  const crease=[.161,.046,.039];
  for(const s of sides){
    pipe(m,t=>{
      const x=s*(.018+.028*t),y=-.084+.008*sin(PI*t)+.007*t;
      return [x,y,surface(x,y)+tip(x,y)*(.94-.41*t*t)-.002];
    },t=>.0069*sin(PI*t)**.58,()=>crease,detail?11:6,detail?7:5,SKIN);
    pipe(m,t=>{
      const x=s*.088*t,y=-.136-.011*sin(PI*t)+.014*t*t;
      return [x,y,surface(x,y)+.0016];
    },t=>.0038*(1-.85*t**3),()=>ink,detail?16:8,6,SKIN);
  }
  pipe(m,t=>{const y=-.106-.03*t;return [0,y,surface(0,y)+.001];},
    t=>.0027+.0005*t,()=>crease,5,5,SKIN);
}
function head(detail){
  const m=new Mesh();
  surfaceMesh(m,detail?44:18,detail?64:32,(t,a)=>{
    const y=.036-.27*cos(PI*t),x=width(y)*sin(PI*t)*sin(a);
    return [x,y,faceZ(x,y,sin(PI*t)*cos(a))];
  },([x,y,z])=>{
    const rim=socket(x,y),blush=cheek(x,y)*clamp(z*6);
    const blaze=gauss(x/.122,(y-.008)/.238);
    const base=mix(shell,milk,clamp(.85*blaze+.45*clamp((-y-.062)*10)));
    const warmth=mix(base,[1,.389,.306],.61*blush);
    const ao=.99-.33*rim-.17*clamp((-y-.154)*13)-.18*clamp((y-.124)*12);
    return shade(mix(warmth,chestnut,.37*rim),ao);
  },DOWN);
  if(detail)fibres(m,0,2920,.013,777,false,(x,y,z)=>z>.072&&socket(x,y)<.41&&z<.331);
  // 볼 뒤에서 이마까지 이어지는 두툼한 양모. 정수리는 넓고 둥글게, 귀 뒤는 짧게.
  fleece(m,[[-.216,.003,-.034,-.029],[-.184,.179,-.178,.079],[-.108,.277,-.26,.139],
    [.01,.334,-.306,.153],[.114,.346,-.317,.195],[.19,.342,-.303,.29],
    [.253,.318,-.277,.305],[.337,.263,-.217,.241],[.399,.17,-.143,.163],
    [.429,.003,.004,.011]],detail,true);
  for(const s of sides)cornea(m,s,detail);
  muzzle(m,detail);
  return m;
}

function body(detail){
  const m=new Mesh();
  fleece(m,[[.265,.004,-.067,-.061],[.309,.206,-.36,.251],[.386,.324,-.515,.418],
    [.51,.396,-.626,.502],[.634,.421,-.668,.533],[.764,.411,-.642,.544],
    [.861,.364,-.555,.539],[.943,.27,-.359,.493],[.989,.22,-.033,.456],
    [1.056,.172,.105,.413],[1.1,.003,.261,.266]],detail);
  const tail=m.i.length;
  loft(m,[[.484,.002,-.708,-.701],[.52,.058,-.768,-.647],[.6,.096,-.78,-.595],
    [.693,.11,-.753,-.557],[.751,.085,-.699,-.552],[.793,.003,-.59,-.581]],
    detail?3:1,detail?26:12,DOWN,(x,y,z)=>shade(shell,.73+.23*clamp((y-.503)*6)-.22*clamp((z+.74)*10)));
  if(detail)fibres(m,tail,3000,.026,525,true);
  // 비취색 직조 목띠와 황동 방울.
  loft(m,[[.805,.262,-.01,.506],[.818,.316,-.042,.562],[.833,.331,-.047,.572],
    [.874,.324,-.049,.571],[.891,.318,-.038,.56],[.912,.254,.008,.509]],
    detail?2:1,detail?40:18,DETAIL,(x,y)=>shade([.016,.256,.19],.78+.19*cos(273*y+61*x)),
    (p,u,v)=>{p[1]-=.092*v+.01*u;});
  pipe(m,t=>[.021*sin(TAU*t),.695+.046*cos(TAU*t),.572+.014*sin(TAU*t)],()=>.009,()=>[.82,.45,.11],detail?18:8,5);
  loft(m,[[.533,.003,.574,.581],[.543,.055,.525,.636],[.562,.078,.501,.658],
    [.577,.064,.518,.642],[.628,.057,.524,.636],[.661,.038,.541,.619],[.667,.003,.577,.583]],
    detail?2:1,detail?28:12,7,(x,y)=>shade([1,.532,.084],.72+.24*cos(98*y)));
  return m;
}

function ear(detail){
  const m=new Mesh();
  loft(m,[[-.086,.024,-.04,.027],[-.032,.047,-.046,.042],[.05,.074,-.051,.048],[.125,.1,-.063,.052],
    [.185,.103,-.071,.046],[.247,.08,-.066,.038],[.284,.05,-.056,.021],[.303,.002,-.024,-.016]],
    detail?4:1,detail?30:14,DOWN,(x,y,z,v)=>{
      const inside=clamp((v-.38)*3)*clamp((y-.011)*14)*clamp((.298-y)*29);
      const fold=.2*clamp(1-abs(v-.65)*5);
      return mix(shade(shell,.74+.26*clamp(y*4)),shade(rose,.64+.5*clamp(y*4)-fold),inside);
    },(p,u,v)=>{p[2]-=.073*clamp(v)**3*sin(PI*clamp(p[1]/.303));});
  if(detail)fibres(m,0,3800,.013,87,false,(x,y,z)=>z<-.036||abs(x)>.065);
  return m;
}
function leg(back,detail){
  const m=new Mesh(),knee=back?-.057:.017;
  loft(m,[[-.484,.041,-.039,.034],[-.455,.059,-.049,.061],[-.406,.061,-.057,.052],
    [-.317,.049,knee-.057,knee+.055],[-.251,.062,knee-.069,knee+.065],
    [-.184,.07,-.082,.084],[-.085,.091,-.114,.117],[.027,back?.132:.103,-.139,.153],
    [.126,.093,-.091,.104],[.183,.003,0,.006]],detail?3:1,detail?22:12,DOWN,
    (x,y,z)=>shade(mix(milk,chestnut,.24*clamp((-y-.356)*12)),.94-.36*clamp((y+.29)*4)+.08*z));
  if(detail)fibres(m,0,1600,.015,back?41:42,false,(x,y)=>y<-.066);
  for(const s of sides)loft(m,[[-.526,.029,-.046,.093],[-.522,.037,-.052,.108],
    [-.506,.039,-.055,.111],[-.465,.034,-.049,.083],[-.45,.027,-.037,.064]],
    detail?2:1,detail?14:8,DETAIL,(x,y,z)=>{
      // 각질층의 옅은 띠와 양쪽 발굽 사이 그늘. 접지 높이와 발끝은 유지한다.
      const split=clamp(1-abs(x)*53),band=gauss((y+.466-.061*z)*113,0);
      const horn=.48+.52*clamp((y+.526)*19)+.32*band-.29*split;
      return shade([.155,.083,.048],horn);
    },(p,u,v)=>{p[0]+=s*(.034+.009*v+.005*clamp(v)*clamp((-.46-p[1])*20));});
  return m;
}
export function lambMeshes(detail){return {body:body(detail),head:head(detail),ear:ear(detail),front:leg(false,detail),back:leg(true,detail)};}

// 같은 대각선의 앞발과 뒷발이 함께 떠오르는 속보. 두 광장이 같은 보행을 쓴다.
function planted(a){
  const s=sin(a),c=cos(a);
  return Math.max(.526*c+Math.max(.093*s,-.046*s),.522*c+Math.max(.108*s,-.052*s));
}
const step={};
export function lambStep(side,phase,run,ground){
  const swing=side*sin(phase)*run,lift=side*cos(phase)*run;
  step.front=ground?-.49*swing:-.76;
  step.back=ground?.49*swing:.66;
  // 회전한 발굽의 앞끝과 뒤꿈치 중 더 낮은 쪽으로 지지 높이를 맞춘다.
  const bob=.029*run*sin(2*phase);
  step.fy=ground ? planted(step.front)+.078*Math.max(0,lift)-bob : .562;
  step.by=ground ? planted(step.back)+.078*Math.max(0,-lift)-bob : .562;
  return step;
}
// 귀 뿌리가 고개를 갸웃할 때도 머리의 회전축을 그대로 따라간다.
export const lambTilt=(time,listen)=>.143*listen*sin(1.84*time);
const pose={};
export function lambEarPose(side,time,turn,nod,flick,listen,push,air,gesture=0){
  const roll=lambTilt(time,listen),y=.053*cos(nod)-.083*sin(nod);
  const z=.083*cos(nod)+.053*sin(nod),x=.313*side*cos(roll)-y*sin(roll);
  pose.x=x*cos(turn)+z*sin(turn);
  pose.y=y*cos(roll)+.313*side*sin(roll);
  pose.z=z*cos(turn)-x*sin(turn);
  pose.roll=roll-side*(1.78+.063*sin(time*2.6+side)-.23*flick-.16*listen+.14*push-.21*air+.42*gesture);
  pose.pitch=.18-.18*air+.13*flick-.3*nod;
  return pose;
}
