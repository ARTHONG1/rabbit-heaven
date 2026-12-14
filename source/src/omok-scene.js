import { Mesh } from './mesh.js';
import { renderer } from './table-gl.js';
import { chessBunny, chessSeat } from './chess-bunny.js';
import { tableModels } from './omok-models.js';
import { camera, grid, overlay, PITCH } from './omok-view.js';

export function omokScene(canvas,looks) {
  const layer=document.createElement('canvas');layer.className='ok-gl';layer.setAttribute('aria-hidden','true');
  canvas.before(layer);
  const g=canvas.getContext('2d'), reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const gl=layer.getContext('webgl2',{alpha:false,antialias:true});
  let gpu,mesh,state,cam,raf,drop,dirty=true;
  function queue() { if(!raf && state)raf=requestAnimationFrame(draw); }
  function resize() {
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    cam=camera(w,h,state?.steep);
    const ratio=Math.min(2.5,Math.max(1.5,devicePixelRatio),Math.sqrt(3600000/(w*h)));
    for(const el of [canvas,layer]) {el.width=Math.round(w*ratio);el.height=Math.round(h*ratio);}
    g.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
    dirty=true;queue();
  }
  function init() {
    if(gl)try {
      gpu=renderer(gl);
      const paw=new Mesh(),bunny=chessBunny(paw);
      mesh=Object.fromEntries(Object.entries({...tableModels(),bunny,paw}).map(([k,m])=>[k,gpu.upload(m)]));
    } catch(error) {
      console.warn('오목판을 2D로 전환합니다.',error);gpu?.destroy();gpu=null;
    }
    layer.style.visibility=gpu?'visible':'hidden';resize();
  }
  function paint(lift,arc) {
    const {sin,cos,w,h,unit,room}=cam;
    const {board,last,me,active}=state;
    gl.uniform4f(gpu.view,2*unit/w,2*unit/h,0,PITCH);gl.uniform2f(gpu.dir,sin,cos);
    const stones=[];
    board.forEach((c,i)=>{
      if(!c)return;
      const [x,z]=grid(i);
      stones.push([c===1?mesh.black:mesh.white,x,last.includes(i)?lift:0,z]);
    });
    const bowls=w>=480&&room>.72;
    function actors() {
      for(const [model,x,y,z] of stones)model(x,y,z);
      looks.forEach((look,k)=>{
        const near=k===0,color=near?me:3-me,side=near?1:-1;
        const reach=last.some(i=>board[i]===color)?arc*room:0;
        const seat=chessSeat(near,look,sin,cos,.055*reach,room);
        mesh.bunny(...seat);seat[1]+=.12*reach;seat[2]-=side*.22*reach;mesh.paw(...seat);
        if(bowls) {
          const x=side*2.32,z=side*5.37;
          (color===1?mesh.ink:mesh.ivory)(x,-.41,z);
          if(near&&active)mesh.glow(x,.102,z);
        }
      });
    }
    gpu.pass(true);actors();gpu.pass(false);mesh.board();
    gl.enable(gl.BLEND);gl.depthMask(false);
    for(const [,x,y,z] of stones)mesh.shadow(x,.002,z,0,.55-y*.35);
    gl.depthMask(true);gl.disable(gl.BLEND);actors();
  }
  function draw(t) {
    raf=0;if(!cam||!state)return;
    const f=drop!=null&&!reduced.matches?Math.max(0,Math.min(1,(t-drop)/150)):1;
    const flat=!gpu||gl.isContextLost(),lift=flat?0:.32*(1-f*f);
    if(!flat&&(dirty||drop!=null))paint(lift,Math.sin(f*Math.PI));
    dirty=false;overlay(g,cam,state,flat,lift);
    if(f<1)queue();else drop=null;
  }
  function lost(e){e.preventDefault();gpu=null;layer.style.visibility='hidden';queue();}
  layer.addEventListener('webglcontextlost',lost);
  layer.addEventListener('webglcontextrestored',init);
  init();
  const observer=new ResizeObserver(resize);observer.observe(canvas);
  return {
    pick(e){const r=canvas.getBoundingClientRect();return cam?.pick(e.clientX-r.left,e.clientY-r.top)??-1;},
    show(next){
      const changed=next.last.join()!==state?.last.join(),angle=next.steep!==state?.steep;
      if(changed&&state&&next.last.length&&!reduced.matches)drop=performance.now();
      if(changed||next.active!==state?.active)dirty=true;
      state=next;
      if(angle)resize();else queue();
    },
    close(){
      observer.disconnect();cancelAnimationFrame(raf);
      layer.removeEventListener('webglcontextlost',lost);layer.removeEventListener('webglcontextrestored',init);
      gpu?.destroy();gl?.getExtension('WEBGL_lose_context')?.loseContext();layer.remove();state=null;
      canvas.width=canvas.height=1;
    }
  };
}
