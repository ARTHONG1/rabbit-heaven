import { SIZE as N } from './point-game.js';
export const PITCH=.56;
const mid=(N-1)/2;
export const coord=i=>`${Math.floor(i/N)+1}행 ${i%N+1}열`;
export const grid=i=>[(i%N-mid)*PITCH,(Math.floor(i/N)-mid)*PITCH];
// 흑백 모두 좌상단이 1행 1열이다. 외곽 반 칸 밖의 입력은 버린다.
export function camera(w,h,steep=false) {
  const angle=(steep?88:72)*Math.PI/180, sin=Math.sin(angle),cos=Math.cos(angle);
  const room=Math.min(1,Math.max(.53,(h-230)/310));
  const unit=Math.min(w/9.18,h/(9*sin+5.2*room)), step=unit*PITCH;
  function at(i,height=0) {
    const [x,z]=grid(i);
    return [w/2+x*unit,h/2+(z*sin-height*cos)*unit];
  }
  function pick(x,y) {
    const col=Math.floor((x-w/2)/step+mid+.5), row=Math.floor((y-h/2)/(step*sin)+mid+.5);
    return col>=0&&row>=0&&col<N&&row<N ? row*N+col : -1;
  }
  return {w,h,sin,cos,unit,step,room,at,pick};
}

function circle(g,x,y,r) { g.beginPath();g.arc(x,y,r,0,Math.PI*2); }
function segment(g,a,b) { g.beginPath();g.moveTo(...a);g.lineTo(...b);g.stroke(); }
function label(g,x,y,s,k,dashed,lit) {
  g.save();g.translate(x,y);
  if(lit) {
    g.shadowBlur=9;g.shadowColor='#fff7a4';g.fillStyle='#fff6ab';circle(g,0,0,s*.59);g.fill();
  }
  g.lineWidth=Math.max(1.35,s*.055);g.strokeStyle='#182735';
  g.fillStyle=['#76efd0','#ff9886','#ffd465'][k];
  if(dashed) g.setLineDash([s*.12,s*.09]);
  if(!k)circle(g,0,0,s*.445);
  else {
    const n=k===1?4:6,r=s*(k===1?.50:.475);
    g.beginPath();
    for(let j=0;j<n;j++)g.lineTo(r*Math.cos(j*2*Math.PI/n),r*Math.sin(j*2*Math.PI/n));
    g.closePath();
  }
  g.fill();g.stroke();g.fillStyle='#152632';g.textAlign='center';g.textBaseline='middle';
  g.font=`900 ${s*(k===1?.49:.55)}px system-ui`;g.fillText('ABC'[k],0,s*.024);g.restore();
}
function disk(g,x,y,s,color) {
  const white=color===2, paint=g.createRadialGradient(x-s*.15,y-s*.19,0,x,y,s*.44);
  paint.addColorStop(0,white?'#fff':'#9391a0');paint.addColorStop(.4,white?'#fffdf3':'#292839');
  paint.addColorStop(1,white?'#c9c5ce':'#09091c');
  circle(g,x,y,s*.44);g.fillStyle=paint;g.shadowColor='#391a0faa';g.shadowOffsetY=s*.07;g.fill();g.shadowOffsetY=0;
}
function flatBoard(g,{w,h,step:s,sin,at},board) {
  g.fillStyle='#173b40';g.fillRect(0,0,w,h);
  const wood=g.createLinearGradient(0,0,w*.3,h);
  wood.addColorStop(0,'#ffe4a2');wood.addColorStop(1,'#e9a456');g.fillStyle=wood;
  g.fillRect(w/2-7.8*s,h/2-7.8*s*sin,15.6*s,15.6*s*sin);
  g.strokeStyle='#6a3821';g.lineWidth=Math.max(1,s*.032);
  for(let j=0;j<N;j++) {segment(g,at(j),at(210+j));segment(g,at(j*N),at(j*N+14));}
  g.fillStyle='#532e1f';
  for(const i of [48,56,112,168,176]){circle(g,...at(i),s*.09);g.fill();}
  board.forEach((c,i)=>{if(c)disk(g,...at(i,.097),s,c);});
}
function loupe(g,cam,state) {
  const {board,markers,lens:i,ghost,me}=state, [x,y]=cam.at(i);
  const s=Math.min(39,cam.h/8), r=s*1.6, col=i%N,row=Math.floor(i/N);
  g.save();g.translate(Math.min(cam.w-r-4,Math.max(r+4,x)),y>=cam.h/2?Math.max(r+4,y-r-40):Math.min(cam.h-r-4,y+r+40));
  circle(g,0,0,r);g.fillStyle='#ffda95';g.fill();g.strokeStyle='#103036';g.lineWidth=5;g.stroke();g.clip();
  g.lineWidth=1.4;g.strokeStyle='#62452a';
  for(let a=-1;a<=1;a++) {
    if(col+a>=0&&col+a<N)segment(g,[a*s,Math.max(-row*s,-r)],[a*s,Math.min((14-row)*s,r)]);
    if(row+a>=0&&row+a<N)segment(g,[Math.max(-col*s,-r),a*s],[Math.min((14-col)*s,r),a*s]);
  }
  for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++) {
    if(col+a<0||col+a>=N||row+b<0||row+b>=N)continue;
    const j=i+a+b*N, k=markers.indexOf(j);
    if(k>=0)label(g,a*s,b*s,s,k,false,false);
    else if(board[j]||j===ghost)disk(g,a*s,b*s,s,board[j]||me);
  }
  circle(g,0,0,s*.49);g.strokeStyle=state.valid?'#007b67':'#e13a40';g.lineWidth=3;g.stroke();g.restore();
}
// 판정과 무관한 표시만 별도 캔버스에 그려 포인터를 움직일 때 3D 재렌더링을 피한다.
export function overlay(g,cam,state,flat,lift=0) {
  const {w,h,at,step:s}=cam, {board,last,markers,confirmed,highlight,ghost,cursor,lines,lens}=state;
  g.clearRect(0,0,w,h);g.save();
  if(flat)flatBoard(g,cam,board);
  for(const i of last) {
    circle(g,...at(i,.11+lift),s*.18);g.lineWidth=Math.max(1.5,s*.065);
    g.strokeStyle=board[i]===1?'#91ffe4':'#d03e4c';g.stroke();
  }
  if(ghost>=0){g.globalAlpha=.58;disk(g,...at(ghost),s,state.me);g.globalAlpha=1;}
  if(markers.length===3) {
    const [a,b,c]=markers.map(i=>at(i));
    g.save();g.globalAlpha=confirmed===3?.62:1;g.setLineDash([s*.14,s*.13]);g.lineWidth=Math.max(2,s*.07);g.strokeStyle='#165448';
    g.shadowColor='#fff5af';g.shadowBlur=3;segment(g,a,b);g.strokeStyle='#ae5114';
    const mid=[(a[0]+b[0])/2,(a[1]+b[1])/2];
    segment(g,mid,c);g.setLineDash([]);
    if(Math.hypot(mid[0]-c[0],mid[1]-c[1])>.7*s){circle(g,...mid,s*.13);g.strokeStyle='#ffd465';g.stroke();}
    g.restore();
  }
  markers.forEach((i,k)=>label(g,...at(i),s,k,k>=confirmed,k===highlight));
  g.lineCap='round';
  for(const {start,end} of lines){
    const a=at(start,.12),b=at(end,.12);
    g.lineWidth=s*.145;g.strokeStyle='#825123';segment(g,a,b);
    g.lineWidth=s*.085;g.strokeStyle='#ffe675';segment(g,a,b);
  }
  if(cursor>=0) {
    const [x,y]=at(cursor);g.strokeStyle='#4230aa';g.lineWidth=Math.max(2,s*.075);
    g.strokeRect(x-s*.46,y-s*.46,s*.92,s*.92);
  }
  if(lens>=0)loupe(g,cam,state);
  g.restore();
}
