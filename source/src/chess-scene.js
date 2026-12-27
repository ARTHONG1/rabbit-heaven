import { webgl } from './webgl.js';
import { chessBoard, chessMarkers } from './chess-board.js';
import { renderer } from './table-gl.js';
import { seatModels } from './duel-actor.js';
import { chessSeat } from './chess-bunny.js';
import { chessPiece } from './chess-models.js';

const heights={P:.69,N:.96,B:1.04,R:.82,Q:1.17,K:1.3};
export function chessScene(canvas,black,looks,lambs) {
  const gl=webgl(canvas,{alpha:false,antialias:true});
  if(!gl) return null;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let gpu,board,players,pieces,mark,state,move,raf,cam;
  function init() {
    gpu=renderer(gl); board=gpu.upload(chessBoard(black));
    players=seatModels(gpu,lambs);
    pieces=Object.fromEntries([...'PNBRQKpnbrqk'].map(c=>[c,gpu.upload(chessPiece(c))]));
    mark=Object.fromEntries(Object.entries(chessMarkers()).map(([k,m])=>[k,gpu.upload(m)]));
    resize();
  }
  const flip=s=>black?63-s:s;
  const coords=s=>[flip(s)%8-3.5,3.5-Math.floor(flip(s)/8)];
  function resize() {
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const ratio=Math.min(devicePixelRatio||1,2,Math.sqrt(3600000/(w*h)));
    canvas.width=Math.round(w*ratio); canvas.height=Math.round(h*ratio);
    const angle=(state?.steep?74:60)*Math.PI/180, sin=Math.sin(angle),cos=Math.cos(angle);
    // 가로 화면에서는 문구를 양옆으로 옮겨 토끼 자리까지 화면 높이를 쓴다.
    const root=canvas.parentElement, wide=getComputedStyle(root).getPropertyValue('--side-info')==='1';
    const available=wide?h:h-root.querySelector('header').offsetHeight-root.querySelector('footer').offsetHeight;
    const unit=Math.min(w/9.38,available/(9*sin+5.20));
    cam={w,h,sin,cos,unit};
    gl.uniform4f(gpu.view,2*unit/w,2*unit/h,0,0); gl.uniform2f(gpu.dir,sin,cos);
    schedule();
  }
  function schedule(){ if(!raf && state)raf=requestAnimationFrame(draw); }
  function draw(t) {
    raf=0;
    if(!cam || gl.isContextLost())return;
    const {position,selected,moves,last,check,attackers,cursor,goal}=state;
    const {sin,cos}=cam;
    const f=move?Math.min(1,Math.max(0,(t-move.start)/235)):1;
    const u=f*f*(3-2*f), arc=Math.sin(Math.PI*f);
    const men=[];
    position.board.forEach((c,s)=>{
      if(!c)return;
      let [x,z]=coords(s),y=s===selected ? .105 : 0;
      const kind=c.toUpperCase();
      if(move && (s===move.to||s===move.rookTo)) {
        const [a,b]=coords(s===move.to?move.from:move.rookFrom);
        x=a+(x-a)*u; z=b+(z-b)*u; y=arc*(kind==='N' ? .56 : .17);
      }
      const front=(c===kind)!==black;
      men.push([pieces[c],x,y,z,(front?Math.PI:0)+(kind==='N'?1.02:0)]);
    });
    const myTurn=position.turn===(black?'b':'w');
    const seats=looks.map((look,i)=>chessSeat(i===0,look,sin,cos,(i===0)===myTurn ? .065 : arc*.09));
    function actors(){
      seats.forEach((seat,i)=>players[i](...seat));
      for(const [model,x,y,z,a] of men) model(x,y,z,a);
    }
    gpu.pass(true); actors();
    gpu.pass(false); board();
    gl.enable(gl.BLEND); gl.depthMask(false);
    for(const [,x,y,z] of men)mark.shadow(x,.002,z,0,.93-y*.4);
    gl.depthMask(true); gl.disable(gl.BLEND);
    const put=(name,s,y=.025)=>{if(!(s>=0))return; const [x,z]=coords(s);mark[name](x,y,z);};
    if(last){ put('last',last.from,.009); put('last',last.to,.009); }
    put('goal',goal,.054); put('picked',selected);
    for(const {to} of moves)put(position.board[to]?'capture':'dot',to,.042);
    for(const s of attackers)put('capture',s,.044);
    put('check',check,.048); put('cursor',cursor,.059);
    actors();
    if(f<1)schedule(); else move=null;
  }
  function pick(clientX,clientY) {
    const bounds=canvas.getBoundingClientRect(),{w,h,unit,sin,cos}=cam;
    const x=(clientX-bounds.left-w/2)/unit, z=(clientY-bounds.top-h/2)/unit/sin;
    const col=Math.floor(x+4), row=Math.floor(4-z);
    if(col<0||col>7||row<0||row>8)return -1;
    const s=flip(row*8+col);
    if(!state.moves.some(m=>m.to===s) && row>0){
      const near=flip((row-1)*8+col), c=state.position.board[near];
      if(c && Math.abs(x-col+3.5)<.3 && coords(near)[1]-z<heights[c.toUpperCase()]*cos/sin+.085)return near;
    }
    return row>7?-1:s;
  }
  init();
  const observer=new ResizeObserver(resize); observer.observe(canvas);
  canvas.onwebglcontextlost=e=>e.preventDefault(); canvas.onwebglcontextrestored=init;
  return {pick,show(next){
    if(next.position!==state?.position){
      const m=next.last; move=m&&!reduced.matches?{...m,start:performance.now()}:null;
      if(move && next.position.board[m.to]?.toUpperCase()==='K' && Math.abs(m.to-m.from)===2){
        move.rookTo=(m.to+m.from)/2; move.rookFrom=m.from+(m.to>m.from?3:-4);
      }
    }
    const change=state?.steep!==next.steep; state=next;
    if(change)resize(); else schedule();
  },close(){
    observer.disconnect(); cancelAnimationFrame(raf); canvas.onwebglcontextrestored=canvas.onwebglcontextlost=null;
    gpu.destroy(); gl.getExtension('WEBGL_lose_context')?.loseContext();
  }};
}
