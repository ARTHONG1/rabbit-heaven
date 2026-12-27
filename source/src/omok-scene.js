import { webgl } from './webgl.js';
import { seatActor } from './duel-actor.js';
import { renderer } from './table-gl.js';
import { chessSeat } from './chess-bunny.js';
import { pointPlayers, pointSeat, pointSurface, tableModels } from './omok-models.js';
import { camera, grid, overlay, PITCH } from './omok-view.js';

// 같은 종의 몸·앞발은 한 번만 올리고, 외형과 착수 동작은 그릴 때 좌석마다 정한다.
export function uploadPlayers(upload,point,lambs) {
  const kinds=[!!lambs[0],!!lambs[1]], cache=new Map();
  const {bunny,paw,...seats}=point?pointPlayers(kinds.includes(false)):{};
  const players=kinds.map(lamb=>{
    if(!cache.has(lamb)) {
      const model=point&&!lamb?{body:bunny,paw}:seatActor(lamb,true,point);
      // 양은 발굽이 더 앞으로 나와 있어 바깥 돌을 가리지 않게 조금 짧게 뻗는다.
      cache.set(lamb,{body:upload(model.body),paw:upload(model.paw),stride:lamb ? .18 : .22});
    }
    return cache.get(lamb);
  });
  return {players,seats};
}

export function omokScene(canvas,looks,size=15,lambs=[]) {
  const layer=document.createElement('canvas');layer.className='ok-gl';layer.setAttribute('aria-hidden','true');
  canvas.before(layer);
  const g=canvas.getContext('2d'), reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const gl=webgl(layer,{alpha:false,antialias:true});
  let gpu,mesh,state,cam,raf,drop,dirty=true;
  function queue() { if(!raf && state)raf=requestAnimationFrame(draw); }
  function resize() {
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    cam=camera(w,h,state?.steep,size);
    const ratio=Math.min(2.5,Math.max(1.5,devicePixelRatio),Math.sqrt(3600000/(w*h)));
    for(const el of [canvas,layer]) {el.width=Math.round(w*ratio);el.height=Math.round(h*ratio);}
    g.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
    dirty=true;queue();
  }
  function init() {
    if(gl)try {
      gpu=renderer(gl,size===19?pointSurface:null);
      const {players,seats}=uploadPlayers(gpu.upload,size===19,lambs);
      mesh=Object.fromEntries(Object.entries({...tableModels(size),...seats}).map(([k,m])=>[k,gpu.upload(m)]));
      mesh.players=players;
    } catch(error) {
      console.warn('오목판을 2D로 전환합니다.',error);gpu?.destroy();gpu=null;
    }
    layer.style.visibility=gpu?'visible':'hidden';resize();
  }
  function paint(lift,arc) {
    const {sin,cos,w,h,unit,room}=cam;
    const {board,last,me,active}=state;
    gl.uniform4f(gpu.view,2*unit/w,2*unit/h,0,cam.pitch);gl.uniform2f(gpu.dir,sin,cos);
    const stones=[];
    board.forEach((c,i)=>{
      if(!c)return;
      const [x,z]=grid(i,size);
      stones.push([c===1?mesh.black:mesh.white,x,last.includes(i)?lift:0,z]);
    });
    const bowls=w>=480&&room>.72;
    function actors() {
      for(const [model,x,y,z] of stones)model(x,y,z);
      looks.forEach((look,k)=>{
        const near=k===0,color=near?me:3-me,side=near?1:-1;
        const reach=last.some(i=>board[i]===color)?arc*room:0;
        const seat=size===19?pointSeat(near,look,cam,reach):chessSeat(near,look,sin,cos,.055*reach,room);
        if(size===19) {
          const pad=color===1?mesh.darkSeat:mesh.lightSeat;
          pad(0,-.41,side*(4.54+.67*seat[4]),0,seat[4]);
        }
        const {body,paw,stride}=mesh.players[k];
        body(...seat);seat[1]+=.12*reach;seat[2]-=side*stride*reach;paw(...seat);
        if(bowls) {
          const x=side*2.32,z=side*5.37;
          (color===1?mesh.ink:mesh.ivory)(x,-.41,z);
          if(near&&active)mesh.glow(x,.102,z);
        }
      });
    }
    gpu.pass(true);actors();gpu.pass(false);mesh.board();
    gl.enable(gl.BLEND);gl.depthMask(false);
    for(const [,x,y,z] of stones)mesh.shadow(x,.002,z,0,(.55-y*.35)*cam.pitch/PITCH);
    gl.depthMask(true);gl.disable(gl.BLEND);actors();
  }
  function draw(t) {
    raf=0;if(!cam||!state)return;
    const f=drop!=null&&!reduced.matches?Math.max(0,Math.min(1,(t-drop)/150)):1;
    const flat=!gpu||gl.isContextLost(),lift=flat?0:.32*(1-f*f);
    const arc=f<1?Math.sin(f*Math.PI):0;
    if(!flat&&(dirty||drop!=null))paint(lift,arc);
    dirty=false;overlay(g,cam,state,flat,lift,looks,lambs,arc);
    if(f<1)queue();else drop=null;
  }
  function lost(e){e.preventDefault();gpu=null;layer.style.visibility='hidden';queue();}
  layer.addEventListener('webglcontextlost',lost);
  layer.addEventListener('webglcontextrestored',init);
  init();
  const observer=new ResizeObserver(resize);observer.observe(canvas);
  return {
    pick(e){
      const r=canvas.getBoundingClientRect();
      if(!cam||!r.width||!r.height)return -1;
      return cam.pick((e.clientX-r.left)*cam.w/r.width,(e.clientY-r.top)*cam.h/r.height);
    },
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
