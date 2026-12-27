import { webgl } from '../webgl.js';
import { lathe, torus, xf } from '../mesh.js';
import { seatActor } from '../duel-actor.js';
import { rabbitScale } from '../growth.js';
import { renderer } from '../table-gl.js';

// 체스 '내려다보기'와 같은 정사영. 카메라는 하나, 네 자리가 모두 같은 종을 바라본다.
const pitch=74*Math.PI/180, sin=Math.sin(pitch), cos=Math.cos(pitch);
function localLook(){
  try {
    const saved=localStorage.getItem('rabbit-heaven-look');
    if(saved!==null && Number.isInteger(+saved) && +saved>=0 && +saved<192)return +saved;
  }catch{}
  return 65;
}
const brass=[1,.64,.14];
function cushion(color){
  const m=lathe([[.68,0],[.75,.04],[.78,.1],[.75,.16],[.66,.21],[.001,.23]],64,color);
  m.merge(torus(.694,.018,64,8,brass,2),xf(0,.2,0));
  return m;
}
function dome(){
  const m=lathe([[.88,0],[.95,.046],[.95,.12],[.89,.16],[.001,.16]],80,[.31,.135,.12]);
  m.merge(torus(.92,.035,80,10,brass,2),xf(0,.13,0));
  m.merge(lathe([[.8,.16],[.82,.21],[.79,.26],[.72,.29],[.69,.42],[.63,.55],[.52,.66],[.39,.73],[.22,.77],[.001,.78]],96,brass,12),xf(0,0,0));
  return m;
}
const metal={shade:`if(m==12){
  vec3 r=reflect(-v,n);
  float glow=pow(max(dot(r,normalize(vec3(-.55,.77,.33))),0.),20.);
  float band=pow(max(dot(r,normalize(vec3(.5,.12,-.8))),0.),6.);
  vec3 gold=mix(vec3(.72,.27,.026),vec3(1.,.85,.32),.5+.5*r.y);
  gold+=vec3(.62,.66,.61)*glow+vec3(.38,.24,.13)*band;
  frag=vec4(gold*(.79+.21*vis),1.);return;
}`};
export function actors(canvas,slots,lambs,onlineLooks=null){
  const gl=webgl(canvas,{alpha:true,antialias:true});
  if(!gl)return ()=>{};
  const looks=onlineLooks??[localLook(),67,71,70],look=looks[0];
  if(!onlineLooks&&looks.slice(1).includes(64+(look&7)))looks[looks.indexOf(64+(look&7),1)]=65;
  const bell=canvas.getRootNode().getElementById('bell');
  const moves=slots.map(()=>null);
  let frame=0,scene;
  const queue=()=>{if(scene&&!frame)frame=requestAnimationFrame(paint);};
  function init(){
    try{
      const gpu=renderer(gl,metal),models=new Map();
      for(const lamb of new Set(lambs)){
        const {body,paw}=seatActor(lamb,true);
        models.set(lamb,{body:gpu.upload(body),paw:gpu.upload(paw)});
      }
      scene={gpu,models,
        seats:[[.96,.54,.17],[.71,.29,.19],[.16,.52,.61],[.61,.32,.65]].map(color=>gpu.upload(cushion(color))),
        bell:gpu.upload(dome()),knob:gpu.upload(lathe([[.095,.72],[.095,.89],[.265,.93],[.285,.98],[.265,1.03],[.001,1.045]],64,brass,12))};
      queue();
    }catch(e){console.warn('대국판을 2D로 표시합니다.',e);}
  }
  function paint(t){
    frame=0;if(!scene || gl.isContextLost())return;
    const {gpu,models,seats,bell:base,knob}=scene;
    const rect=canvas.getBoundingClientRect(),{width:w,height:h}=rect;
    if(!w||!h)return;
    const ratio=Math.min(devicePixelRatio,2,Math.sqrt(3600000/(w*h)));
    if(canvas.width!==Math.round(w*ratio))canvas.width=Math.round(w*ratio);
    if(canvas.height!==Math.round(h*ratio))canvas.height=Math.round(h*ratio);
    const unit=Math.max(w,h)/14;
    gl.uniform4f(gpu.view,2*unit/w,2*unit/h,0,0);gl.uniform2f(gpu.dir,sin,cos);
    function anchor(el){
      const r=el.getBoundingClientRect();
      return [(r.left+r.width/2-rect.left-w/2)/unit,(r.top+r.height/2-rect.top-h/2)/(unit*sin),r.width/unit];
    }
    const [bx,bz,size]=anchor(bell),bs=size*.468;
    let push=0;
    const poses=slots.map((slot,i)=>{
      if(slot.parentElement.hidden)return ()=>{};
      const [x,z,diameter]=anchor(slot),yaw=Math.atan2(bx-x,bz-z);
      const pad=diameter/1.56, scale=pad*.92*rabbitScale(looks[i],0);
      const action=moves[i], f=action?Math.max(0,Math.min(1,(t-action.t)/660)):1;
      if(f<1)queue();else moves[i]=null;
      const arc=f<1?Math.sin(Math.PI*Math.sqrt(f))**2:0;
      const jump=action?.win?arc:0, miss=arc-jump;
      push=Math.max(push,Math.max(0,1-5*f));
      const a=yaw+miss*.14*Math.sin(5*Math.PI*f),d=(jump*.123-miss*.09)*scale;
      const pos=[x+Math.sin(a)*d,.231*pad+jump*.27*scale,z+Math.cos(a)*d,a,scale,looks[i]];
      const hand=pos.slice(),reach=jump*scale*(lambs[i] ? .22 : .13);
      hand[1]+=jump*.21*scale;hand[0]+=Math.sin(a)*reach;hand[2]+=Math.cos(a)*reach;
      const {body,paw}=models.get(lambs[i]);
      return ()=>{seats[i](x,0,z,0,pad);body(...pos);paw(...hand);};
    });
    for(const depth of [true,false]){
      gpu.pass(depth);for(const pose of poses)pose();
      base(bx,0,bz+.12*bs,0,bs);knob(bx,-push*.15*bs,bz+.12*bs,0,bs);
    }
    canvas.classList.add('rendered');
  }
  const observer=new ResizeObserver(queue);for(const el of [canvas,bell,...slots])observer.observe(el);
  window.addEventListener('resize',queue);
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();scene=null;canvas.classList.remove('rendered');});
  canvas.addEventListener('webglcontextrestored',init);init();
  const react=(index,kind)=>{moves[index]={win:kind==='win',t:performance.now()};queue();};
  react.close=()=>{
    observer.disconnect();window.removeEventListener('resize',queue);
    cancelAnimationFrame(frame);scene=null;
    canvas.removeEventListener('webglcontextrestored',init);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  };
  return react;
}
