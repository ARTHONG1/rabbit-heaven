// +Z가 얼굴 방향, +Y가 위. 단면 [높이, 반폭, 뒤, 앞]의 중심과 두께를 함께 보간한다.
import { Mesh, xf, sphere } from './mesh.js';

const COAT = 6, HEAD = 14, EAR = 15, CREAM = 16, EYE = 17, SKIN = 18, THREAD = 19;
const clamp = x => Math.min(1, Math.max(0, x));
const unit = (x,y,z) => { const d = Math.hypot(x,y,z) || 1; return [x/d,y/d,z/d]; };
const sub = (a,b) => [a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
// 털의 정점값은 (밝기, 밝은 속털 비율, 따뜻한 색조). 부위별로 같은 팔레트를 공유한다.
const coat = (value=1, cream=0, warm=0) => [value,clamp(cream),warm];

// 맵과 체스에서 같은 외형 번호를 같은 선형 색으로 변환한다.
export const rabbitPaintGL = `
const vec3 coats[8] = vec3[8](vec3(.8,.69,.55),vec3(.94,.92,.89),vec3(.36,.35,.345),
  vec3(.44,.206,.092),vec3(.084,.063,.055),vec3(.74,.404,.153),vec3(.74,.504,.425),vec3(.31,.319,.39));
vec3 rabbitPaint(int mat, vec3 c, int look){
  if(mat==10){
    float h=float((look>>3)&7)*.125+.02;
    return c.r*(.08+.75*clamp(abs(fract(h+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.));
  }
  if(mat==17) return vec3(.022,.01,.006);
  if(mat==6 || (mat>=14 && mat<=16)){
    vec3 base=coats[look&7]*(1.+vec3(.08,-.03,-.13)*c.b);
    return c.r*mix(base,mat==15 ? vec3(.92,.34,.28) : vec3(.94,.87,.76),c.g);
  }
  return c;
}`;

export function loft(m, rings, steps, seg, mat, color, shape) {
  const rows = (rings.length-1)*steps, base=m.count, grid=[];
  for (let j=0;j<=rows;j++) {
    const k=Math.min(rings.length-2,Math.floor(j/steps)), t=j/steps-k;
    const [y,w,b,f]=rings[k].map((v,i)=>{
      const a=rings[Math.max(0,k-1)][i], c=rings[k+1][i], d=rings[Math.min(rings.length-1,k+2)][i];
      return v+.5*t*(c-a+t*(2*a-5*v+4*c-d+t*(3*(v-c)+d-a)));
    });
    const row=[];
    for(let i=0;i<seg;i++) {
      const a=i*2*Math.PI/seg, u=Math.sin(a), v=Math.cos(a);
      const p=[w*u,y,(b+f+(f-b)*v)*.5];
      if(shape) shape(p,u,v);
      row.push(p);
    }
    grid.push(row);
  }
  for(let j=0;j<=rows;j++) for(let i=0;i<seg;i++) {
    const row=grid[j], next=(i+1)%seg, p=row[i];
    const along=sub(grid[Math.min(rows,j+1)][i],grid[Math.max(0,j-1)][i]);
    const n=unit(...cross(sub(row[next],row[(i+seg-1)%seg]),along));
    const v=Math.cos(i*2*Math.PI/seg);
    const id=m.vert(p,n,color(...p,v),typeof mat==='function'?mat(...p,v):mat);
    if(j<rows) {
      const right=base+j*seg+next;
      m.tri(id,right,id+seg); m.tri(right,right+seg,id+seg);
    }
  }
}

// 표면적에 비례해 잔털을 심는다. 뿌리는 피부 안, 끝은 털이 눕는 방향으로.
// 고정 시드 덕에 시점이 바뀌어도 털이 떨리지 않고, 먼 거리 메시에는 만들지 않는다.
function guardHairs(m, density, length) {
  let seed=431;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const v=m.v, end=m.i.length;
  for(let i=0;i<end;i+=3) {
    const a=m.i[i]*10, b=m.i[i+1]*10, c=m.i[i+2]*10, mat=v[a+9];
    if(mat!==COAT && mat!==HEAD && mat!==CREAM && mat!==EAR) continue;
    const edge=k=>[v[k]-v[a],v[k+1]-v[a+1],v[k+2]-v[a+2]];
    const count=Math.floor(rand()+.5*density*Math.hypot(...cross(edge(b),edge(c))));
    for(let h=0;h<count;h++) {
      const r=Math.sqrt(rand()), s=r*rand();
      const at=k=>v[a+k]*(1-r)+v[b+k]*(r-s)+v[c+k]*s;
      const x=at(0), y=at(1), z=at(2);
      if(mat===HEAD && (z>.305 || Math.hypot(Math.abs(x)-.216,y-.043,z-.135)<.074)) continue;
      const n=unit(at(3),at(4),at(5)), l=length*(.53+.57*rand());
      // 코에서 양 볼을 거쳐 뒤로 빗고, 등에서는 꼬리 쪽으로 눕힌다. 귀 안은 얇은 솜털만.
      const cheek=mat===HEAD ? clamp((z+.08)*4) : 0;
      const down=mat===EAR ? 1 : mat===CREAM ? .6 : -.66+cheek*(.6+4*(y+.074));
      const back=mat===EAR ? .08 : -1;
      const flow=unit(.38*(rand()-.5)+x*(.65+3.4*cheek),down+.28*(rand()-.5),back+.26*(rand()-.5));
      const side=unit(...cross(n,flow)), width=.0011+rand()*.0017;
      const along=cross(side,n), rise=mat===EAR ? .51-.29*at(7) : .46+.13*(l/length);
      // 관절 안쪽과 발끝에는 짧은 속털만 남긴다.
      const trim=mat===HEAD ? .89 : mat===COAT ? 1-.56*clamp((y-.78)*5)-.29*clamp(n[2]) : 1;
      const tip=[x,y,z].map((p,k)=>p+l*trim*(rise*n[k]+.84*along[k]));
      const tipN=unit(...n.map((v,k)=>v+.16*along[k]));
      const root=d=>[x,y,z].map((p,k)=>p-.0015*n[k]+side[k]*width*d);
      // 움직일 때 가는 털 한 올이 밝은 점으로 튀지 않도록 바탕색에 가깝게 둔다.
      const col=coat(at(6)*(.85+rand()*.14),at(7),at(8));
      const id=m.vert(root(1),n,col,mat); m.vert(root(-1),n,col,mat);
      m.vert(tip,tipN,[col[0]*1.19,col[1],col[2]-.09],mat); m.tri(id,id+1,id+2);
    }
  }
}

export function rabbitBody(detail) {
  const m=new Mesh();
  loft(m,[[.085,.003,-.15,-.14],[.12,.21,-.4,.19],[.21,.335,-.55,.36],
    [.38,.39,-.635,.465],[.54,.385,-.61,.51],[.69,.344,-.51,.515],
    [.79,.285,-.345,.5],[.84,.25,-.159,.481],[.9,.216,.023,.46],
    [.965,.172,.107,.43],[1.02,.002,.266,.271]],detail?3:1,detail?40:16,COAT,
    (x,y,z,v)=>coat((.58+.49*clamp((y-.13)*2.3))*(1-.27*clamp((y-.75)*5)),
      (v-.54)*2.5+(.46-y)*.94,.32-v*.25));
  // 흰 꼬리 아래쪽은 살짝 그늘지게
  loft(m,[[.245,.002,-.565,-.561],[.29,.092,-.682,-.507],[.37,.129,-.75,-.5],
    [.458,.124,-.765,-.529],[.531,.079,-.737,-.587],[.56,.002,-.679,-.675]],detail?3:1,detail?24:12,CREAM,
    (x,y,z,v)=>coat(.85+.24*clamp((y-.32)*6)-.2*v,1));
  // 목을 따라 앞쪽으로 조금 처지는 좁은 니트 스카프
  loft(m,[[.826,.215,.042,.47],[.843,.254,-.009,.512],[.859,.253,-.012,.519],
    [.881,.245,-.006,.513],[.908,.247,.008,.51],[.925,.216,.039,.474]],detail?2:1,detail?36:16,10,
    (x,y)=>[.72+.23*Math.cos(y*142),0,0],(p,u,v)=>{p[1]+=.012*u-.035*v;});
  if(detail) guardHairs(m,3300,.026);
  return m;
}

// 곡선을 따라 가늘어지는 선 (수염과 입매)
function strand(m,point,w,col,mat=THREAD) {
  for(let j=0;j<=8;j++) {
    const t=j/8, [x,y,z]=point(t), r=w*(1-.89*t);
    const a=m.vert([x,y-r,z],[0,0,1],col,mat);
    m.vert([x,y+r,z],[0,0,1],col,mat);
    if(j) { m.tri(a-2,a-1,a); m.tri(a-1,a+1,a); }
  }
}
export function rabbitHead(detail) {
  const m=new Mesh();
  loft(m,[[-.226,.002,.03,.035],[-.208,.114,-.074,.206],[-.16,.204,-.16,.292],
    [-.092,.252,-.222,.335],[-.035,.26,-.246,.331],[.054,.248,-.244,.26],
    [.14,.213,-.205,.181],[.202,.155,-.155,.106],[.233,.091,-.107,.052],[.246,.002,-.035,-.031]],
    detail?4:1,detail?48:20,HEAD,(x,y,z,v)=>{
      const socket=Math.hypot((Math.abs(x)-.214)/.09,(y-.045)/.076,(z-.135)/.113);
      const chin=clamp((z-.18)*11)*clamp((.012-y)*13);
      return coat(.97-.29*clamp((-y-.11)*11)-.5*clamp(1.4-socket),
        chin+.44*Math.exp(-((socket-1.05)**2)*6)+.45*clamp((-y-.12)*12),.22);
    },(p,u,v)=>{
      // 눈 주위와 두 입술 사이의 홈
      const eye=Math.hypot((Math.abs(p[0])-.214)/.085,(p[1]-.045)/.079,(p[2]-.135)/.11);
      p[0]*=1-.064*Math.exp(-eye*eye*2);
      p[2]+=.018*clamp((v-.78)*6)*Math.exp(-(((p[1]+.1)*20)**2))*(1-2*Math.exp(-((p[0]*52)**2)));
    });
  for(const side of [-1,1]) {
    // 홍채와 동공은 각막의 로컬 좌표로 채색, 반사점은 셰이더에서 계산
    const eye=sphere(1,detail?13:5,[0,0,0],EYE);
    for(let k=0;k<eye.v.length;k+=10) {
      eye.v[k+6]=eye.v[k]; eye.v[k+7]=eye.v[k+1]; eye.v[k+8]=eye.v[k+2];
    }
    m.merge(eye,xf(side*.207,.045,.135,side*1.005,.058,.053,.039));
    if(detail) {
      // 볼에서 시작해 부채처럼 퍼지는 긴 수염과 윗입술의 짧은 털점
      for(let k=0;k<7;k++) {
        const span=.228+.09*Math.sin(k*13.2)**2, height=(k-3)*.033;
        strand(m,t=>[side*(.083+span*t),-.105+k*.007+t*height+.028*t*(1-t),.307+.097*t-.078*t*t+.009*Math.sin(k)],
          .00155,[.66,.592,.52]);
        const px=.055+.018*(k%3), py=-.121+.017*Math.floor(k/3);
        m.merge(sphere(1,3,[.21,.143,.102],SKIN),xf(side*px,py,.342-.4*px*px-.16*Math.abs(py+.1),0,.003,.003,.004));
      }
      strand(m,t=>[side*(.002+.06*t),-.081-.04*t-.016*Math.sin(t*Math.PI),.335+.014*Math.sin(t*2.4)],.0034,[.068,.026,.022]);
      m.merge(sphere(1,5,[.106,.039,.032],SKIN),xf(side*.018,-.051,.351,side*.25,.009,.004,.004));
    }
  }
  loft(m,[[-.081,.001,.338,.341],[-.065,.021,.324,.353],[-.047,.035,.317,.352],[-.036,.029,.31,.342],[-.033,.002,.324,.328]],
    detail?2:1,detail?16:8,SKIN,(x,y)=>{
      const light=.69+.36*clamp((y+.072)*34)-.12*Math.exp(-((x*156)**2));
      return [.815*light,.276*light,.237*light];
    },(p,u,v)=>{
      const cleft=Math.exp(-((p[0]*125)**2))*clamp((p[1]+.068)*42);
      p[1]-=.004*cleft; p[2]-=.003*cleft*clamp(v);
    });
  if(detail) guardHairs(m,4800,.016);
  return m;
}

export function rabbitEar(detail) {
  const m=new Mesh();
  // 그릇 모양의 단면: 중앙은 얇고 양쪽 테두리는 앞쪽으로 말린다.
  loft(m,[[0,.025,-.02,.025],[.067,.055,-.041,.038],[.165,.081,-.052,.046],
    [.3,.09,-.047,.055],[.41,.082,-.025,.063],[.495,.057,.002,.068],[.535,.031,.028,.064],[.547,.001,.048,.052]],
    detail?3:1,detail?32:16,EAR,(x,y,z,v)=>{
      const bowl=clamp((v-.33)*3)*clamp((y-.058)*12)*clamp((.512-y)*22);
      const fold=clamp(1-Math.abs(v-.66)*5)*clamp(y*7);
      return coat(.72+.32*clamp(y*6)-.19*clamp((y-.46)*12)-.17*fold,bowl,.08+.24*fold);
    },
    (p,u,v)=>{p[2]-=.068*Math.max(0,v)**3*clamp(p[1]*8)*clamp((.528-p[1])*12);});
  if(detail) guardHairs(m,4300,.010);
  return m;
}

export function rabbitLeg(back,detail) {
  const m=new Mesh(), profile=back?[
    [-.38,.002,.08,.084],[-.371,.066,-.081,.304],[-.333,.091,-.158,.367],[-.29,.083,-.174,.333],
    [-.247,.096,-.185,.175],[-.15,.146,-.21,.211],[-.025,.17,-.215,.254],
    [.096,.145,-.19,.208],[.19,.091,-.119,.118],[.222,.002,-.02,-.014]]:[
    [-.45,.002,.046,.05],[-.441,.056,-.051,.14],[-.41,.071,-.075,.178],[-.369,.067,-.082,.148],
    [-.327,.056,-.081,.069],[-.24,.061,-.096,.048],[-.137,.077,-.129,.066],
    [-.021,.096,-.142,.075],[.078,.075,-.091,.061],[.106,.002,-.01,-.006]];
  const base=profile[0][0];
  loft(m,profile,detail?2:1,detail?24:10,COAT,(x,y,z)=>coat(.55+.47*clamp((y-base)*6),
    1.4-(y-base)*6+z*1.6,.11), (p,u,v)=>{
      if(p[1]<base+.1 && v>.5) p[2]-=.009*Math.exp(-(((Math.abs(u)-.34)*11)**2));
    });
  if(detail) guardHairs(m,2000,.014);
  return m;
}
