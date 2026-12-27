// 정미년 아기 양. +Z 정면. 관절 원점은 기존 플레이어와 같고 외형은 독립적이다.
import { Mesh } from './mesh.js';
import { rng } from './math.js';
const {sin,cos,hypot,PI}=Math, TAU=2*PI;
const wool=[.84,.052,.058], root=[.32,.009,.022], ivory=[1,.745,.481],
  milk=[1,.86,.63], pink=[.93,.285,.258], ink=[.058,.016,.012], gold=[1,.52,.082];
const shade=(color,k)=>color.map(c=>c*k);
const FLEECE=46;
const sides=[-1,1];
const unit=(x,y,z)=>{const d=hypot(x,y,z)||1;return [x/d,y/d,z/d];};
// Two orthogonal directions tangent to the fleece at the centre of a curl.
function tangent([x,y,z]) {
  const a=hypot(x,z)||1;
  return [[z/a,0,-x/a],[-x*y/a,a,-y*z/a]];
}
function grid(m,rows,cols,vertex){
  for(let j=0;j<=rows;j++)for(let i=0;i<cols;i++){
    const k=m.count;
    vertex(j/rows,TAU*i/cols);
    if(j){
      const next=i+1===cols?k+1-cols:k+1;
      m.tri(k-cols,next-cols,k);m.tri(k,next-cols,next);
    }
  }
}
// Compact indexed ellipsoids; vertex colour holds the iris coordinates for material 17.
function oval(m,x,y,z,w,h,d,color,res,mat=19,yaw=0){
  const c=cos(yaw),s=sin(yaw);
  grid(m,res,2*res,(t,a)=>{
    const u=sin(PI*t)*sin(a),v=-cos(PI*t),p=sin(PI*t)*cos(a);
    const [i,j,k]=unit(u/w,v/h,p/d);
    m.vert([x+c*u*w+s*p*d,y+v*h,z+c*p*d-s*u*w],[c*i+s*k,j,c*k-s*i],
      mat===17?[u,v,p]:shade(color,.92+.08*v),mat);
  });
}
// A whorl has a recessed spiral, shadowed roots and a halo of fine, seeded fibres.
function curl(m,x,y,z,r,n,rand,detail){
  const [u,v]=tangent(n),phase=rand()*TAU,tone=.83+.27*rand();
  const rows=detail?8:3,cols=detail?15:6;
  grid(m,rows,cols,(t,a)=>{
    const h=sin(PI*t),p=-cos(PI*t),c=cos(a),s=sin(a);
    const wave=a+phase+p*7, ridge=h*(.5+.5*cos(wave));
    const length=r*(1+.09*ridge+.045*h*sin(3*a+phase));
    const dx=h*(c*u[0]+s*v[0])+p*n[0],dy=h*(c*u[1]+s*v[1])+p*n[1],dz=h*(c*u[2]+s*v[2])+p*n[2];
    const twist=.23*h*sin(wave);
    const normal=unit(dx+twist*n[0],dy+twist*n[1],dz+twist*n[2]);
    m.vert([x+length*dx,y+length*dy,z+length*dz],normal,shade(wool,tone*(.58+.39*p+.16*ridge)),FLEECE);
  });
  if(!detail)return;
  for(let j=0;j<64;j++){
    const a=rand()*TAU,p=rand(),h=Math.sqrt(1-p*p),c=cos(a),s=sin(a);
    const dir=n.map((b,i)=>p*b+h*(c*u[i]+s*v[i]));
    const point=(len,w)=>dir.map((b,i)=>[x,y,z][i]+len*b+w*(c*v[i]-s*u[i]));
    const col=shade(wool,tone*(.78+.41*p));
    const k=m.vert(point(r*.96,-.0029),dir,col,FLEECE);
    m.vert(point(r*.96,.0029),dir,col,FLEECE);
    m.vert(point(r*(1.08+.13*rand()),.01),dir,shade(col,1.22),FLEECE);
    m.tri(k,k+1,k+2);
  }
}
function fleece(m,detail,center,radii,rows,seed){
  const rand=rng(seed),[x,y,z]=center,[w,h,d]=radii;
  for(const [height,num,radius] of rows){
    const off=rand()*TAU;
    for(let i=0;i<num;i++){
      const a=off+TAU*(i+.12*rand())/num;
      const b=height+.07*(rand()-.5),k=Math.sqrt(1-b*b),u=sin(a)*k,v=cos(a)*k;
      curl(m,x+w*u,y+h*b,z+d*v,radius*(.91+.16*rand()),unit(u/w,b/h,v/d),rand,detail);
    }
  }
}
// Paired caramel horns. Ridges follow a tapered spiral rather than stacked rings.
function horn(m,side,detail){
  const path=t=>{
    const a=2.54-5.44*t,r=.165-.107*t;
    return [side*(.354+r*cos(a)),.196+r*sin(a),.02+.115*t];
  };
  grid(m,detail?58:16,detail?12:6,(t,a)=>{
    const p=path(t),q=path(t+.001),axis=unit(...q.map((x,i)=>x-p[i]));
    const [u,v]=tangent(axis),n=u.map((x,i)=>x*cos(a)+v[i]*sin(a));
    const groove=(.5+.5*cos(t*TAU*13))**3;
    const r=(.083-.052*t)*(1-.09*groove)*Math.min(1,(1-t)*22);
    m.vert(p.map((x,i)=>x+n[i]*r),n,shade([.88,.46,.166],(.74+.25*t)*(1-.29*groove)),19);
  });
}
function head(detail){
  const m=new Mesh(),hi=detail?16:7,lo=detail?7:3;
  oval(m,0,.056,-.038,.364,.344,.319,root,hi,FLEECE);
  fleece(m,detail,[0,.075,-.06],[.3,.316,.254],[[.94,4,.114],[.62,10,.119],[.14,13,.104],[-.39,11,.096],[-.77,7,.09]],278);
  // Ivory heart-shaped face, soft cheeks, muzzle and a split upper lip.
  oval(m,0,.005,.132,.291,.279,.228,ivory,hi);
  for(const s of sides){
    oval(m,s*.126,-.059,.221,.158,.141,.126,ivory,hi);
    oval(m,s*.186,-.064,.333,.047,.024,.009,[1,.477,.347],lo,18,s*.32);
    oval(m,s*.143,.045,.322,.061,.069,.041,ink,detail?13:6,17,s*.36);
    oval(m,s*.061,-.108,.344,.096,.081,.061,milk,detail?10:5,18);
    oval(m,s*.019,-.079,.405,.028,.022,.014,[.31,.093,.07],lo,18);
    for(let i=0;i<7;i++){
      const t=i/6;
      oval(m,s*.064*t,-.134-.016*sin(t*PI)+.005*t,.391+.012*t,.009,.006,.006,ink,3,18);
    }
    horn(m,s,detail);
  }
  oval(m,0,-.087,.407,.029,.024,.014,[.31,.093,.07],lo,18);
  oval(m,0,-.119,.397,.006,.022,.006,ink,4,18);
  const rand=rng(2027);
  for(let i=-2;i<=2;i++)curl(m,i*.112,.244-.014*i*i,.236-.022*i*i,i===0?.109:.094,unit(i*.22,.35,1),rand,detail);
  return m;
}
function body(detail){
  const m=new Mesh(),res=detail?12:6;
  oval(m,0,.578,-.056,.406,.364,.55,root,res,FLEECE);
  fleece(m,detail,[0,.58,-.056],[.348,.294,.492],[[.93,5,.139],[.54,11,.149],[.02,14,.147],[-.53,12,.125],[-.91,6,.096]],123);
  oval(m,0,.559,-.661,.13,.142,.128,milk,res);
  for(const s of sides)oval(m,s*.055,.606,-.719,.071,.073,.067,ivory,res);
  // Jade ribbon and a gold bell with a raised lip and dark sound slot.
  oval(m,0,.786,.277,.316,.108,.305,[.01,.21,.17],res,19);
  oval(m,0,.69,.569,.021,.064,.023,gold,5,19);
  oval(m,0,.614,.593,.091,.09,.086,gold,res,19);
  oval(m,0,.592,.593,.096,.015,.09,[1,.72,.205],res,19);
  oval(m,0,.572,.668,.015,.016,.008,ink,4);
  oval(m,0,.55,.653,.005,.023,.012,ink,4);
  return m;
}
function ear(detail){
  // Local +Y rotates outwards and down at the ear joint. Pink concave lining.
  const m=new Mesh();
  grid(m,detail?13:6,detail?20:8,(t,a)=>{
    const w=Math.pow(sin(PI*t),.66),s=sin(a),c=cos(a);
    const inner=c>.51&&t>.11&&t<.94;
    m.vert([.093*w*s,t*.287,.046*w*(c-.62*Math.max(c,0)**4)-.043*t*t],
      unit(s,-.44*cos(PI*t),c),inner?shade(pink,.7+.29*t):ivory,18);
  });return m;
}
function leg(back,detail){
  const m=new Mesh(),res=detail?9:4,len=back ? .38 : .45;
  oval(m,0,-.145,0,.096,.205,.105,ivory,res);
  oval(m,0,-len+.144,.01,.071,.12,.075,milk,res);
  for(const s of sides)oval(m,s*.034,-len+.052,.033,.05,.054,.093,[.125,.047,.037],res);
  return m;
}
export function lambMeshes(detail){return {body:body(detail),head:head(detail),ear:ear(detail),front:leg(false,detail),back:leg(true,detail)};}

// Follow the head under the horns. Reuse the output in the main and meadow passes.
const pose={};
export function lambEarPose(side,time,turn,nod,flick,listen,push,air,gesture=0){
  const z=.102*cos(nod)+.018*sin(nod),x=.302*side;
  pose.x=x*cos(turn)+z*sin(turn);
  pose.y=.018*cos(nod)-.102*sin(nod);
  pose.z=z*cos(turn)-x*sin(turn);
  pose.roll=-side*(1.94+.055*sin(time*2.6+side)-.23*flick-.16*listen+.14*push-.21*air+.42*gesture);
  pose.pitch=.12-.18*air+.13*flick-.3*nod;
  return pose;
}
