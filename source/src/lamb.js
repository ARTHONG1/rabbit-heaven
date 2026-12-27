// +Z가 앞. 토끼와 단면 보간, 관절, 각막 좌표를 공유하고 양털만 별도로 심는다.
import { Mesh } from './mesh.js';
import { loft } from './rabbit.js';
import { rng, vnoise } from './math.js';
const {sin,cos,hypot,abs,exp,PI}=Math, TAU=2*PI;
const sides=[-1,1], FLEECE=46, DOWN=47, EYE=17, SKIN=18, DETAIL=19;
const shell=[.93,.766,.565], milk=[1,.905,.74], rose=[.76,.31,.24],
  ink=[.049,.016,.012], chestnut=[.46,.201,.093], wool=[.761,.052,.043];
const clamp=x=>Math.min(1,Math.max(0,x));
const shade=(c,k)=>[c[0]*k,c[1]*k,c[2]*k];
const mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
const unit=(x,y,z)=>{const d=hypot(x,y,z)||1;return [x/d,y/d,z/d];};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const offset=(p,u,a,v,b)=>p.map((x,i)=>x+u[i]*a+v[i]*b);
const gauss=(a,b)=>exp(-a*a-b*b);

// 관을 따라 단면을 회전. 휘어지는 뿔과 작은 입술, 귓바퀴의 테두리에 사용한다.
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
  return .39*warp+.38*a+.23*b;
}
function fleece(m,rings,detail,cap=false){
  const start=m.i.length;
  loft(m,rings,detail?4:1,detail?68:24,FLEECE,(x,y,z)=>{
    const tone=crimp(x,y,z),under=cap?clamp((y+.19)*3):clamp((y-.31)*2.3);
    const shadow=cap?0:.29*gauss((y-.87)*7,(z-.37)*4);
    return shade(mix(wool,[.975,.118,.061],clamp(tone+.15)*.52),.69+.32*under+.43*tone-shadow);
  },(p,u,v)=>{
    const [x,y,z]=p,k=crimp(x,y,z),h=cap?(y-.064)/.31:(y-.66)/.35;
    const d=(cap?.038:.058)*k;
    const w=clamp(abs(x)*12+abs(z-(cap?-.055:-.07))*6);
    p[0]+=d*u*w;p[2]+=d*v*w;p[1]+=d*h;
    if(cap) p[1]-=clamp(v)*clamp((z-.15)*9)*(.026+.032*cos(18*x+.5)+.018*sin(32*x));
  });
  if(detail) fibres(m,start,cap?1020:862,cap?.021:.028,cap?282:322,true);
}

// 표면적에 비례한 고정 난수 표본. 뿌리에서 밖으로 솟았다가 다시 눕는
// 가는 C자 띠와 짧은 솜털을 섞는다. 머리카락이 시점에 따라 움직이지 않는다.
function fibres(m,start,density,len,seed,curly=false,filter=null){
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
      const flow=cross(lateral,n),r=len*(.55+.74*rand());
      const curl=curly && rand()<.68, steps=curl?3:1;
      const angle=curl?(rand()-.5)*4.4:0,turn=(rand()<.5?-1:1)*(1.45+rand()*1.76)*Number(curl);
      const width=Math.min(.094*r,(curly?.0029:.0015)*(.74+rand()*.67));
      let prev;
      for(let k=0;k<=steps;k++){
        const t=k/steps,h=curl?r*(.59*sin(t*PI)+.43*t):r*t*.66;
        const a=angle+turn*t*.5,bend=a+Math.atan(turn*t*.5);
        const side=lateral.map((x,i)=>x*cos(bend)-flow[i]*sin(bend));
        const root=offset(p,n,h-.0017,flow,r*t*cos(a));
        const pos=offset(root,lateral,r*t*sin(a),n,0),w=width*(1-.94*t);
        const color=shade(col,.90+.28*t),id=m.vert(offset(pos,side,w,n,0),n,color,v[b+9]);
        m.vert(offset(pos,side,-w,n,0),n,color,v[b+9]);
        if(k){m.tri(prev,prev+1,id);m.tri(id,prev+1,id+1);}
        prev=id;
      }
    }
  }
}

function horn(m,s,detail){
  const path=t=>{
    const a=2.61-5.05*t,r=.148-.097*t;
    return [s*(.316+r*cos(a)),.175+r*sin(a),-.052+.14*t-.078*sin(t*PI)];
  };
  const ring=(t,a)=>(.5+.5*cos(2*PI*(12*t+t*t)+.4*sin(a)))**4;
  pipe(m,path,(t,a)=>(.079-.061*t)*(1-.085*ring(t,a))*clamp((1-t)*16),
    (t,a)=>shade(mix([.318,.122,.04],[.96,.669,.331],t),(.91+.08*cos(a*5+t*3))*(1-.31*ring(t,a))),
    detail?65:18,detail?14:7);
}

// 눈구멍과 콧등이 이어지는 한 장의 얼굴. 볼에 별도 구를 겹치지 않는다.
const socket=(x,y,z)=>gauss((abs(x)-.188)/.078,(y-.045)/.066)*clamp(z*8);
function head(detail){
  const m=new Mesh();
  loft(m,[[-.255,.003,.254,.263],[-.244,.064,.169,.337],[-.211,.115,.079,.383],
    [-.168,.144,-.037,.411],[-.125,.173,-.108,.405],[-.062,.227,-.176,.346],
    [.016,.249,-.198,.294],[.082,.244,-.185,.274],[.154,.221,-.153,.247],
    [.216,.16,-.103,.19],[.249,.092,-.064,.111],[.264,.003,.013,.019]],
    detail?4:1,detail?52:24,DOWN,(x,y,z)=>{
      const eye=socket(x,y,z),bridge=gauss(x/.084,(y+.006)/.19);
      const rim=gauss((abs(x)-.197)/.102,(y-.05)/.122)*clamp(z*9);
      const chin=clamp((-y-.1)*8),blush=gauss((abs(x)-.109)/.071,(y+.148)/.067);
      let base=mix(shell,chestnut,.72*rim+.16*clamp(abs(x)*6));
      base=mix(base,milk,clamp(.76*bridge+.68*chin));
      return shade(mix(base,rose,.32*blush),(.99-.52*eye-.32*clamp((-y-.192)*17))*(1-.3*clamp((y-.103)*11)));
    },(p,u,v)=>{
      const [x,y,z]=p,eye=socket(x,y,z),f=clamp(v);
      p[0]*=1-.069*eye;
      p[2]+=.021*f*gauss(x/.075,(y+.014)/.115)-.021*eye+
        .017*f*gauss((abs(x)-.053)/.046,(y+.17)/.034)-.009*f*gauss(x/.012,(y+.175)/.04);
    });
  if(detail)fibres(m,0,3040,.011,777,false,(x,y,z)=>socket(x,y,z)<.37&&z<.388);
  // 정수리부터 귀 뒤까지 이어지는 한 장의 양모. 앞쪽은 눈썹 위까지 내려온다.
  fleece(m,[[-.216,.002,-.048,-.04],[-.173,.166,-.168,.036],[-.1,.251,-.228,.105],
    [.013,.289,-.265,.155],[.106,.294,-.269,.2],[.182,.288,-.239,.277],
    [.237,.265,-.21,.278],[.299,.202,-.162,.218],[.343,.132,-.098,.127],
    [.366,.003,.004,.011]],detail,true);
  for(const s of sides){
    horn(m,s,detail);
    // 공통 깜빡임 기준은 y=.045. 세 번째 각막 좌표에 +3을 더해 양의 홍채를 구분한다.
    const yaw=.78*s,c=cos(yaw),q=sin(yaw),res=detail?14:6;
    for(let j=0;j<=res;j++)for(let k=0;k<2*res;k++){
      const a=PI*k/res,u=sin(PI*j/res)*sin(a),v=-cos(PI*j/res),w=sin(PI*j/res)*cos(a);
      const [dx,dy,dz]=unit(u/.067,v/.051,w/.038);
      const id=m.vert([s*.182+c*u*.067+q*w*.038,.045+v*.051,.199-q*u*.067+c*w*.038],
        [c*dx+q*dz,dy,c*dz-q*dx],[u,v,w+3],EYE);
      if(j){const next=k+1===2*res?id+1-2*res:id+1;
        m.tri(id-2*res,next-2*res,id);m.tri(id,next-2*res,next);}
    }
    if(detail){
      const lid=t=>{t=clamp(t);const u=2*t-1,w=.014*sin(t*PI);
        return [s*(.182+.047*u+.7*w),.044+.049*sin(PI*t)**.76,.199-.046*u+.71*w];};
      pipe(m,lid,t=>.0045*(.36+sin(t*PI)),()=>[.119,.049,.024],16,5,SKIN);
      for(let i=0;i<6;i++){
        const f=(i+.5)/6,p=lid(.55+.4*f);
        pipe(m,t=>[p[0]+s*t*.011,p[1]+t*(.014-.008*f),p[2]+.012*t],t=>.0018*(1-t),()=>ink,3,3);
      }
    }
  }
  // 주둥이 곡면을 따라 갈라진 입술과 콧구멍을 만든다.
  loft(m,[[-.17,.003,.406,.411],[-.152,.039,.39,.431],[-.133,.07,.38,.435],
    [-.117,.067,.38,.421],[-.108,.045,.38,.402],[-.105,.003,.388,.391]],
    detail?3:1,detail?30:12,SKIN,(x,y)=>shade([.332,.119,.096],.71+.34*clamp((y+.164)*21)-.25*gauss(x/.007,0)));
  for(const s of sides){
    pipe(m,t=>[s*(.021+.034*t),-.14+.011*sin(PI*t)+.005*t,.433-.013*t*t],
      t=>.009*sin(t*PI)**.5,()=>ink,detail?12:6,detail?7:4,SKIN);
    pipe(m,t=>[s*.094*t,-.19-.009*sin(PI*t)+.006*t,.409+.006*sin(t*PI)-.048*t*t],
      t=>.0039*(1-.76*t),()=>ink,detail?14:6,5,SKIN);
  }
  pipe(m,t=>[0,-.158-.033*t,.417-.009*t],()=>.003,()=>ink,4,5,SKIN);
  return m;
}

function body(detail){
  const m=new Mesh();
  fleece(m,[[.31,.004,-.067,-.061],[.346,.18,-.36,.251],[.403,.288,-.515,.418],
    [.51,.361,-.626,.502],[.634,.396,-.668,.533],[.764,.386,-.642,.544],
    [.861,.346,-.555,.539],[.943,.27,-.359,.493],[.989,.22,-.033,.456],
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
  loft(m,[[-.103,.031,-.04,.027],[-.032,.051,-.046,.042],[.05,.058,-.051,.048],[.128,.097,-.063,.052],
    [.205,.098,-.071,.046],[.27,.074,-.078,.022],[.321,.038,-.077,-.016],[.342,.002,-.061,-.056]],
    detail?4:1,detail?30:14,DOWN,(x,y,z,v)=>{
      const inside=clamp((v-.38)*3)*clamp((y-.011)*14)*clamp((.335-y)*22);
      return mix(shade(shell,.74+.26*clamp(y*4)),shade(rose,.66+.47*clamp(y*4)),inside);
    },(p,u,v)=>{p[2]-=.073*clamp(v)**3*sin(PI*clamp(p[1]/.342));});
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
    detail?2:1,detail?14:8,DETAIL,(x,y)=>shade([.122,.063,.037],.63+.38*clamp((y+.53)*14)),
    (p,u,v)=>{p[0]+=s*(.034+.009*v);});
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
const pose={};
export function lambEarPose(side,time,turn,nod,flick,listen,push,air,gesture=0){
  const z=.074*cos(nod)+.036*sin(nod),x=.302*side;
  pose.x=x*cos(turn)+z*sin(turn);
  pose.y=.036*cos(nod)-.074*sin(nod);
  pose.z=z*cos(turn)-x*sin(turn);
  pose.roll=-side*(1.84+.048*sin(time*2.6+side)-.23*flick-.16*listen+.14*push-.21*air+.42*gesture);
  pose.pitch=.08-.18*air+.13*flick-.3*nod;
  return pose;
}
