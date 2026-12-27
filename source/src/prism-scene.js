import { webgl } from './webgl.js';
import {renderer} from './table-gl.js';
import {seatModels} from './duel-actor.js';
import {view} from './moon-view.js';
import {parts,coords,pitch} from './prism-pieces.js';

// Sample the opaque pass through the cut surfaces. Absorption varies with the
// local chord of the glass, with two softbox reflections and a warm side light.
const surface={uniforms:'uniform sampler2D under; uniform vec2 pixels;',shade:`
  if(m==20||m==21||m==22){
    if(dot(v,n)<0.)n=-n;
    vec3 r=reflect(-v,n);
    float f=pow(1.-clamp(dot(n,v),0.,1.),4.);
    float windowLight=smoothstep(.926,.995,dot(r,normalize(vec3(-.72,.8,-.34))));
    float strip=pow(max(0.,dot(r,normalize(vec3(.8,.44,.25)))),38.);
    float spec=pow(max(0.,dot(r,l)),80.);
    vec3 shine=vec3(1.,.94,.86)*(spec+.55*windowLight)+vec3(.78,.93,1.)*strip;
    if(m==22){
      float d=.61+.17*n.y+.25*max(0.,dot(n,l));
      frag=vec4(c*d*(.75+.25*vis)+.37*shine+.08*f,1.);return;
    }
    float radius=max(abs(local.x),abs(local.z));
    if(m==21){
      vec2 q=abs(fract(P.xz*1.125+.5)-.5);
      float edge=max(q.x,q.y);
      float well=(1.-smoothstep(.412,.44,edge))*(1.-step(4.,radius));
      float ao=1.-well*(.063+.12*smoothstep(.32,.42,edge))-.05*smoothstep(.46,.5,edge)*step(radius,4.);
      float sunlit=.48+.23*n.y+.32*max(0.,dot(n,l));
      vec3 ivory=c*sunlit*ao*(.71+.29*vis)+.16*shine+.055*f+noise*.018;
      frag=vec4(ivory,1.);return;
    }
    float chord=sqrt(max(.055,1.-radius*radius*5.75));
    vec3 t=refract(-v,n,1./1.49);
    vec2 warp=vec2(t.x,t.y*dir.y-t.z*dir.x)*(.23+.26*chord);
    vec2 uv=gl_FragCoord.xy/pixels+warp*view.xy*.5;
    vec3 base=texture(under,uv).rgb;
    vec3 tintGlass=exp(-vec3(3.4,2.86,3.3)*(1.-c)*(.58+chord));
    vec3 glass=base*tintGlass*(.79+.21*vis)+c*(.14+.21*max(0.,dot(n,l)));
    glass+=c*pow(max(0.,dot(r,normalize(vec3(.34,.41,-.86)))),8.)*.56;
    glass+=.035+(.22+.43*abs(r.y))*f+shine*(.76+.25*vis);
    frag=vec4(glass,1.);return;
  }`};

export function scene(canvas,cells,looks,redraw,lambs){
  const gl=webgl(canvas,{alpha:false,antialias:true});
  const landscape=matchMedia('(orientation: landscape)');
  let gpu,mesh,players,under,ready=false;
  function init(){
    try{
      if(!gl)throw Error('WebGL 2');
      gpu=renderer(gl,surface);
      mesh=Object.fromEntries(Object.entries(parts()).map(([k,m])=>[k,gpu.upload(m)]));
      players=seatModels(gpu,lambs);
      under=gl.createTexture();gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,under);
      for(const key of [gl.TEXTURE_MAG_FILTER,gl.TEXTURE_MIN_FILTER])gl.texParameteri(gl.TEXTURE_2D,key,gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      gl.uniform1i(gpu.loc('under'),1);gl.activeTexture(gl.TEXTURE0);
      ready=true;
    }catch(e){console.warn('그레이트 킹덤 3D 초기화 실패',e);ready=false;}
  }
  // Keep the same 81 controls playable during a context loss or without WebGL 2.
  function lost(e){e.preventDefault();ready=false;redraw();}
  function restored(){init();redraw();}
  canvas.addEventListener('webglcontextlost',lost);
  canvas.addEventListener('webglcontextrestored',restored);
  landscape.addEventListener('change',redraw);
  const observer=new ResizeObserver(redraw);
  observer.observe(canvas);init();
  function close(){
    observer.disconnect();landscape.removeEventListener('change',redraw);
    canvas.removeEventListener('webglcontextlost',lost);
    canvas.removeEventListener('webglcontextrestored',restored);
    if(!gl||gl.isContextLost())return;
    if(under)gl.deleteTexture(under);
    gpu?.destroy();gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
  function paint(p,overhead,owners){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const flat=!ready||gl.isContextLost();
    cells.classList.toggle('flat',flat);
    canvas.style.visibility=flat?'hidden':'visible';
    if(flat){
      cells.style.width=cells.style.height=Math.min(w,h)*.95+'px';
      return;
    }
    const ratio=Math.min(2.5,Math.max(1.5,devicePixelRatio),Math.sqrt(3600000/(w*h)));
    const W=Math.round(w*ratio),H=Math.round(h*ratio);
    if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H;}
    const {unit,sin,cos,seats,width,height}=view(w,h,landscape.matches,overhead,looks);
    cells.style.width=width+'px';cells.style.height=height+'px';
    gl.uniform4f(gpu.view,2*unit/w,2*unit/h,0,1);
    gl.uniform2f(gpu.dir,sin,cos);gl.uniform2f(gpu.loc('pixels'),W,H);
    const models=[null,mesh.blue,mesh.orange,mesh.white],towers=[];
    p.board.forEach((v,i)=>{if(v){const [x,z]=coords(i);towers.push([models[v],x,z]);}});
    const castles=()=>{for(const [piece,x,z] of towers)piece(x,0,z,0,pitch);};
    const actors=()=>seats.forEach((seat,i)=>players[i](...seat));
    gpu.pass(true);actors();castles();gpu.pass(false);mesh.board();actors();
    gl.enable(gl.BLEND);gl.depthMask(false);
    for(const [,x,z] of towers)mesh.shadow(x,.004,z,0,pitch);
    gl.depthMask(true);gl.disable(gl.BLEND);
    for(const i of p.captured){const [x,z]=coords(i);mesh.siege(x,-.035,z);}
    owners?.forEach((v,i)=>{if(v&&!p.board[i]){const [x,z]=coords(i);mesh['mark'+v](x,-.056,z);}});
    gl.activeTexture(gl.TEXTURE1);
    gl.copyTexImage2D(gl.TEXTURE_2D,0,gl.RGB,0,0,W,H,0);
    gl.activeTexture(gl.TEXTURE0);castles();
    if(p.last>=0){const [x,z]=coords(p.last);mesh.last(x,.457*pitch,z);}
    if(owners?.[40])mesh['mark'+owners[40]](0,.454*pitch,0);
  }
  return {paint,close};
}
