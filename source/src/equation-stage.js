import { webgl } from './webgl.js';
import { renderer } from './table-gl.js';
import { Mesh, box, cyl, torus, sphere, xf } from './mesh.js';
import { rabbitBody, rabbitHead, rabbitLeg, rabbitEar } from './rabbit.js';
import { lambMeshes } from './lamb.js';
import { rabbitScale } from './growth.js';
import { rng, smooth } from './math.js';

const {sin,cos,PI}=Math;
const frost=[.8,.93,1], navy=[.063,.116,.218], gold=[1,.73,.33];
const lamps=[[1,.09,.23],[1,.75,.04],[.04,1,.57]];

// 표면 번호 20~24: 오로라, 얼음, 렌즈, 빛무리, 눈발
const surface={
  uniforms:`uniform float clock;
  float hash(vec2 p);
  float flurry(vec2 q){
    float a=hash(floor(q));
    vec2 d=fract(q)-.5+.68*(vec2(a,fract(a*19.))-.5);
    return (1.-smoothstep(.012,.071,length(d)))*smoothstep(.55,.96,a);
  }`,
  shade:`
  if(m==20){
    float x=P.x, t=clock*.32, y=dot(P.yz,vec2(dir.y,-dir.x));
    float w=x+.22*sin(3.*x+t), h=y-1.46+.22*sin(w*2.+t)+.16*cos(w-t);
    float veil=exp(-abs(h)*(h<0.?12.:2.))*(.5+.23*cos(5.*w+t)+.08*sin(49.*w+t));
    vec3 sky=mix(vec3(.24,.41,.63),vec3(.033,.075,.24),smoothstep(.78,2.03,y));
    sky+=veil*mix(vec3(.5,.26,.79),vec3(.08,.91,.73),.5+.5*cos(x+t));
    frag=vec4(sky+.88*flurry(vec2(x,y)*4.)+.03*noise,1.);return;
  }
  if(m==21){
    float z=P.z+.08*sin(P.x*2.6), bank=smoothstep(1.2,2.1,abs(z));
    vec3 ice=mix(vec3(.38,.71,.87),vec3(.21,.37,.63),smoothstep(.1,1.6,abs(z)));
    ice+=.054*sin(P.x*5.+sin(z*12.)*.24+clock*.4)+.04*noise;
    ice+=.6*flurry(P.xz*3.)+.16*stroke(z+1.32,.013);
    frag=vec4(mix(ice,vec3(.71,.84,.98),bank)*(.7+.3*vis),1.);return;
  }
  if(m==22||m==23){
    float pulse=.5+.5*cos(clock*3.1-P.x*5.);
    if(m==23){
      float fade=max(0.,1.-length(local.xy-vec2(0.,.5))*2.);
      frag=vec4(c,fade*fade*(.72+.38*pulse));return;
    }
    float spot=pow(max(0.,dot(n,normalize(vec3(-.44,.64,.72)))),20.);
    frag=vec4(c*(.88+.2*pulse+.19*n.z)+.78*spot+.16*max(0.,-n.y),1.);return;
  }
  if(m==24){
    vec2 q=vec2(P.x,P.y*dir.y-P.z*dir.x);
    float a=flurry(q*4.+vec2(.29*sin(clock*.71),clock))+.53*flurry(q*7.+clock*vec2(.36,1.32));
    frag=vec4(.92,.98,1.,a*.78);return;
  }`
};

function panel(w,h,c,material){
  const m=new Mesh();
  for(const x of [-w/2,w/2])for(const y of [0,h])m.vert([x,y,0],[0,0,1],c,material);
  m.tri(0,2,1);m.tri(2,3,1);
  return m;
}

function garden(){
  const m=new Mesh(), rand=rng(921);
  m.merge(panel(34,26,navy,20),xf(0,-17,-4));
  m.merge(box(34,.15,13,frost,21),xf(0,-.31,4.1));
  const tree=new Mesh();
  tree.merge(cyl(.06,.045,.44,7,navy),xf(0,0,0));
  for(let k=0;k<3;k++){
    const y=.16+k*.25, r=.42-k*.083;
    tree.merge(cyl(r,.018,.55,9,[.047,.32+k*.04,.38]),xf(0,y,0));
    tree.merge(cyl(r*.92,.006,.51,9,frost),xf(0,y+.098,0));
    for(let j=-1;j<=1;j++)tree.merge(sphere(.024,3,gold,6),xf(j*r*.72,y+.054,r*(j?.59:.94)));
  }
  const drift=sphere(1,5,frost);
  for(let i=-12;i<=12;i++){
    const x=i*.65, z=-1.87+rand()*.27;
    const s=.32+.48*rand()+.26*Math.cos(x*2.9);
    m.merge(drift,xf(x,-.19,z,0,.66,.19+.14*rand(),.52));
    m.merge(tree,xf(x,-.13,z,rand()-.5,s,s,s));
  }
  // 아홉 개의 작은 금빛 얼음 결정
  for(let i=-4;i<=4;i++)m.merge(box(.095,.026,.095,gold,6),xf(i*.159,-.162,.64,PI/4));
  return m;
}

function dais(color){
  const m=new Mesh();
  m.merge(cyl(.87,.83,.143,48,navy,1),xf(0,-.158,0));
  m.merge(cyl(.8,.78,.027,48,color),xf(0,-.027,0));
  m.merge(torus(.805,.026,48,6,gold,2),xf(0,-.016,0));
  m.merge(torus(.738,.014,48,5,frost,6),xf(0,0,0));
  return m;
}

function signal(){
  const m=new Mesh();
  m.merge(cyl(.37,.29,.13,24,navy,1),xf(0,-.16,0));
  m.merge(cyl(.084,.069,.9,16,gold,2),xf(0,-.04,0));
  const shell=new Mesh();
  shell.merge(box(.96,.58,.28,navy),xf(0,-.29,0));
  shell.merge(box(.96,.055,.29,frost),xf(0,.262,0));
  lamps.forEach((color,i)=>{
    const x=(i-1)*.48;
    shell.merge(cyl(.29,.29,.28,32,navy),xf(x,0,-.14,0,1,1,1,PI/2));
    shell.merge(torus(.208,.022,28,7,gold,2),xf(x,0,.146,0,1,1,1,PI/2));
    shell.merge(sphere(.188,12,color,22),xf(x,0,.14,0,1,1,.72));
  });
  m.merge(shell,xf(0,.87,0,0,1,1,1,-.46));
  return m;
}

function player(lamb){
  const {body,head,ear,front,back}=lamb?lambMeshes(false):{
    body:rabbitBody(false),head:rabbitHead(false),ear:rabbitEar(false),
    front:rabbitLeg(false,false),back:rabbitLeg(true,false)
  };
  const face=new Mesh();
  face.merge(head,xf(0,0,0));
  for(const side of [-1,1]){
    const angle=-side*(lamb?1.73:.27+.055*side);
    const root=lamb?xf(side*.31,.054,.082):xf(side*.088,.155,-.087,side*.18,1,1,1,-.15);
    const tilt=f=>(x,y,z)=>f(x*cos(angle)-y*sin(angle),x*sin(angle)+y*cos(angle),z);
    face.merge(ear,{p:tilt(root.p),n:tilt(root.n)});
    body.merge(front,lamb?xf(side*.162,.526,.321):xf(side*.123,.45,.318));
    body.merge(back,lamb?xf(side*.184,.526,-.359):xf(side*.242,.38,-.201));
  }
  body.merge(face,xf(0,lamb?1.097:1.026,lamb?.431:.354,0,1.15,1.1,1.1,-.39));
  return body;
}

function setup(gl,gpu,looks,lambs){
  const {upload}=gpu, clock=gpu.loc('clock');
  const world=upload(garden()), beacon=upload(signal());
  const bases=[upload(dais([.21,.685,.78])),upload(dais([.64,.49,.85]))];
  const models=new Map();
  const actors=[0,1].map(i=>{
    const kind=!!lambs[i];
    if(!models.has(kind))models.set(kind,upload(player(kind)));
    return models.get(kind);
  });
  const shade=upload(cyl(.7,.7,.001,24,navy,7));
  const halos=lamps.map(c=>upload(panel(1,1,c,23)));
  const snow=upload(panel(32,16,frost,24));
  return (t,opening,height,spacing,jump,ready)=>{
    const angle=.68+.71*opening+.024*sin(t*.56), zoom=2/height;
    const scale=Math.min(1.32,spacing*.62), shift=-.35;
    gl.uniform4f(gpu.view,zoom*gl.canvas.height/gl.canvas.width,zoom,-.69*zoom*(1-opening),1);
    gl.uniform2f(gpu.dir,sin(angle),cos(angle));gl.uniform1f(clock,t);
    function objects(){
      beacon(0,.16*(scale-1),shift,0,scale);
      actors.forEach((draw,i)=>{
        const side=i?1:-1, x=side*spacing, look=looks[i]??0;
        bases[i](x);
        const size=(lambs[i]?1.065:.985)*(.76+.24*rabbitScale(look,0));
        draw(x,jump[i],0,-side*(.48+.067*sin(1.6*t+i*3)),size*(1+.014*sin(3*t+i*2)),look);
      });
    }
    gpu.pass(true);objects();
    gpu.pass(false);objects();world();
    gl.enable(gl.BLEND);gl.depthMask(false);
    shade(0,-.157,shift,0,.93);
    for(let i=0;i<2;i++)shade((i?1:-1)*spacing,.002,0,0,1.16-jump[i]);
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE);
    halos.forEach((halo,i)=>halo((i-1)*.48*scale,.16*(scale-1)+.48*scale,shift+.51*scale,0,scale));
    ready.forEach((yes,i)=>{if(yes)halos[2]((i?1:-1)*spacing,-.65,.85,0,1.4);});
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    if(opening<.35 && height<4.5)snow(0,-8,2.2);
    gl.depthMask(true);gl.disable(gl.BLEND);
  };
}

function fallback(canvas,looks,lambs){
  const g=canvas.getContext('2d');
  return (t,opening,height,spacing,jump)=>{
    if(!g)return;
    const unit=canvas.height/height;
    g.setTransform(unit,0,0,unit,canvas.width/2,canvas.height/2);
    const sky=g.createLinearGradient(0,-1.3,0,1.2);
    ['#152750','#42b6be','#e0f7ff','#76a1de'].forEach((c,i)=>sky.addColorStop(i/3,c));
    g.fillStyle=sky;g.fillRect(-24,-5,48,10);
    function dot(x,y,w,h,c){g.fillStyle=c;g.beginPath();g.ellipse(x,y,w,h,0,0,PI*2);g.fill();}
    for(let i=-10;i<=10;i++)for(let j=0;j<3;j++){
      const x=i*.68, y=.1-.16*j;
      g.fillStyle='#236279';g.beginPath();g.moveTo(x-.33,y);g.lineTo(x,.15*sin(i)-.52-.18*j);g.lineTo(x+.33,y);g.fill();
    }
    g.fillStyle='#213152';g.fillRect(-.07,-.32,.14,1);
    g.fillRect(-.62,-.52,1.24,.49);
    ['#ff3655','#ffd34f','#20ff98'].forEach((c,i)=>{
      g.shadowBlur=unit*.14;g.shadowColor=c;dot((i-1)*.4,-.28,.165,.165,c);g.shadowBlur=0;
    });
    for(let i=0;i<2;i++){
      const x=(i?1:-1)*spacing, y=-jump[i]+.02*sin(t*3+i*2), sheep=lambs[i];
      const c=sheep?'#ffdfb6':['#f7debd','#fff','#999','#b97c50','#675450','#f8b24e','#eec1b2','#909bbb'][looks[i]&7];
      dot(x,.73,.74,.23,'#5a719c');dot(x,y+.34,.39,.47,sheep?'#d8363e':c);
      for(const s of [-1,1]){
        dot(x+.22*s,y+.73,.16,.1,c);
        dot(x+(sheep?.43:.2)*s,y-(sheep?.25:.62),sheep?.19:.12,sheep?.11:.41,c);
      }
      dot(x,y-.18,.446,.41,c);
      if(sheep)dot(x,y-.49,.39,.18,'#d8363e');
      for(const s of [-1,1])dot(x+.2*s,y-.18,.054,.067,'#231829');
      dot(x,y-.06,.055,.038,'#eb8874');
    }
  };
}

export function createEquationStage(canvas,{looks=[],lambs=[]}={}){
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let gl,gpu,paint,target=canvas,raf,start,last=-Infinity;
  // 대결 시계와 독립적으로, 느린 구간이 이어질 때만 해상도를 낮추고 충분히 안정되면 복구한다.
  let quality=1, slow=0, fast=0, drawn=0, sample=0;
  const ready=[false,false], hops=[-Infinity,-Infinity];
  function flat(){
    if(target!==canvas)return;
    if(gl){
      target=canvas.cloneNode(false);canvas.replaceWith(target);
    }
    paint=fallback(target,looks,lambs);
  }
  try{
    gl=webgl(canvas,{alpha:false,antialias:true});
    if(gl){gpu=renderer(gl,surface);paint=setup(gl,gpu,looks,lambs);}
    else flat();
  }catch(error){console.warn('수식 신호등: 2D 무대를 사용합니다.',error);flat();}
  canvas.addEventListener('webglcontextlost',flat);
  function frame(now){
    raf=requestAnimationFrame(frame);
    if(now-last<(reduced?200:15))return;
    last=now;
    const w=target.clientWidth,h=target.clientHeight;
    if(!w||!h||document.hidden)return;
    if(!reduced && ++drawn>=40){
      const avg=(now-sample)/drawn;
      if(sample && avg<100 && avg>29){slow++;fast=0;}
      else if(sample && avg<19){fast++;slow=0;}
      else slow=fast=0;
      if(slow>=2){quality=Math.max(.64,quality-.18);slow=0;}
      if(fast>=6){quality=Math.min(1,quality+.18);fast=0;}
      sample=now;drawn=0;
    }
    const dpr=quality*Math.min(2,devicePixelRatio,Math.sqrt(520000/(w*h)),2048/w);
    const width=Math.max(1,Math.round(w*dpr)),pixels=Math.max(1,Math.round(h*dpr));
    if(target.width!==width||target.height!==pixels){target.width=width;target.height=pixels;}
    start??=now;
    const t=reduced?0:(now-start)*.001, intro=reduced?0:1-smooth(0,1.75,t);
    const height=Math.max(2.52,4.36*h/w);
    const spacing=Math.max(1.34,.246*height*w/h);
    const jump=hops.map(stamp=>reduced?0:.166*sin(PI*Math.min(1,Math.max(0,(now-stamp)/460))));
    paint(t,intro,height*(1+1.54*intro),spacing,jump,ready);
  }
  raf=requestAnimationFrame(frame);
  return {
    update(view){
      [view.locked,view.peerReady].forEach((value,i)=>{
        if(value&&!ready[i])hops[i]=performance.now();
        ready[i]=value;
      });
    },
    close(){
      cancelAnimationFrame(raf);
      canvas.removeEventListener('webglcontextlost',flat);
      if(target!==canvas)target.replaceWith(canvas);
      gpu?.destroy();gl?.getExtension('WEBGL_lose_context')?.loseContext();
    }
  };
}
