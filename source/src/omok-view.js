// 같은 원목 판의 외곽 교차점은 고정하고 줄 수에 맞춰 간격과 돌 크기만 조정한다.
export const PITCH=.56;
export const pitchFor=(size=15)=>PITCH*14/(size-1);
export const coord=(i,size=15)=>`${Math.floor(i/size)+1}행 ${i%size+1}열`;
export function grid(i,size=15) {
  const mid=(size-1)/2,pitch=pitchFor(size);
  return [(i%size-mid)*pitch,(Math.floor(i/size)-mid)*pitch];
}
// 흑백 모두 좌상단이 1행 1열이다. 외곽 반 칸 밖의 입력은 버린다.
export function camera(w,h,steep=false,size=15) {
  const mid=(size-1)/2,pitch=pitchFor(size);
  const angle=(steep?88:72)*Math.PI/180, sin=Math.sin(angle),cos=Math.cos(angle);
  const room=size===19?Math.min(1.1,Math.max(.72,h/w-.35)):Math.min(1,Math.max(.53,(h-230)/310));
  const unit=Math.min(w/9.18,h/(9*sin+5.2*room)), step=unit*pitch;
  function at(i,height=0) {
    const [x,z]=grid(i,size);
    return [w/2+x*unit,h/2+(z*sin-height*cos)*unit];
  }
  function pick(x,y) {
    const col=Math.floor((x-w/2)/step+mid+.5), row=Math.floor((y-h/2)/(step*sin)+mid+.5);
    return col>=0&&row>=0&&col<size&&row<size ? row*size+col : -1;
  }
  return {w,h,size,pitch,sin,cos,unit,step,room,at,pick};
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
function flatBoard(g,{w,h,size:N,unit,pitch,step:s,sin,at},board) {
  g.fillStyle='#173b40';g.fillRect(0,0,w,h);
  const wood=g.createLinearGradient(0,0,w*.3,h);
  wood.addColorStop(0,'#ffe4a2');wood.addColorStop(1,'#e9a456');g.fillStyle=wood;
  const edge=7.8*PITCH*unit, end=N-1;
  g.fillRect(w/2-edge,h/2-edge*sin,2*edge,2*edge*sin);
  g.strokeStyle='#6a3821';g.lineWidth=Math.max(1,s*.032);
  for(let j=0;j<N;j++) {segment(g,at(j),at(end*N+j));segment(g,at(j*N),at(j*N+end));}
  g.fillStyle='#532e1f';
  const stars=[3,end/2,end-3];
  for(const row of stars)for(const col of stars) {
    if(N===15 && (row===7)!==(col===7))continue;
    circle(g,...at(row*N+col),s*.09);g.fill();
  }
  board.forEach((c,i)=>{if(c)disk(g,...at(i,.097*pitch/PITCH),s,c);});
}
// WebGL이 없을 때도 나는 아래, 상대는 위에서 서로 마주 본다.
function flatPlayers(g,{w,h,unit,sin,room},{me,last,board},looks,lambs,arc) {
  const coats=['#ecd4b8','#f8f6f1','#a7a6a3','#b67d57','#72584e','#eda663','#e8b7a7','#9a9fb4'];
  const scale=unit*room, distance=4.5*unit*sin+1.3*scale;
  function oval(x,y,a,b,color,angle=0) {
    g.beginPath();g.ellipse(x,y,a,b,angle,0,Math.PI*2);g.fillStyle=color;g.fill();
  }
  for(const k of [0,1]) {
    const side=k?-1:1, color=k?3-me:me, lamb=lambs[k];
    const coat=lamb?'#d8363e':coats[looks[k]&7], face=lamb?'#ffdfb6':coat;
    const reach=lamb&&arc&&last.some(i=>board[i]===color) ? .2*arc : 0;
    g.save();g.translate(w/2,h/2+side*distance);g.scale(scale*side,scale*side);
    oval(0,.15,1.24,.89,'#e8bb69');oval(0,.15,1.17,.82,color===1?'#313344':'#fff6db');
    oval(0,.19,.71,.68,coat);oval(0,.8,.21,.21,'#fff6e7');
    for(const d of [-1,1]) {
      if(lamb) {
        for(let j=0;j<3;j++)oval((.54-j*.09)*d,.18+j*.22,.24,.23,coat);
        oval(.77*d,-.24,.36,.18,face,.33*d);oval(.78*d,-.23,.24,.10,'#ff9487',.33*d);
      } else {
        oval(.48*d,.32,.18,.83,coat,-.55*d);oval(.48*d,.32,.10,.69,'#ffad9b',-.55*d);
      }
      const y=-.73-(d<0?reach:0);
      oval(.56*d,y,.17,.29,face);oval(.56*d,y-.15,.14,.12,lamb?'#553226':'#fff6e7');
    }
    oval(0,-.35,.65,.65,face);oval(0,-.79,.33,.28,'#fff4dd');
    if(lamb) {
      oval(0,.36,.4,.12,'#087967');oval(0,.44,.13,.13,'#ffcc43');
      for(let j=-2;j<=2;j++)oval(j*.23,.14-j*j*.055,.21,.19,j?'#ec4442':'#fff4dd');
    }
    for(const d of [-1,1]) {
      oval(.34*d,-.56,.088,.115,'#201a23');oval(.34*d-.023,-.55,.031,.036,'white');
    }
    oval(0,-.87,.10,.067,'#d7726c');g.restore();
  }
}
function loupe(g,cam,state) {
  const {board,markers,lens:i,ghost,me}=state, [x,y]=cam.at(i);
  const N=cam.size, s=Math.min(39,cam.h/8), r=s*1.6, col=i%N,row=Math.floor(i/N);
  g.save();g.translate(Math.min(cam.w-r-4,Math.max(r+4,x)),y>=cam.h/2?Math.max(r+4,y-r-40):Math.min(cam.h-r-4,y+r+40));
  circle(g,0,0,r);g.fillStyle='#ffda95';g.fill();g.strokeStyle='#103036';g.lineWidth=5;g.stroke();g.clip();
  g.lineWidth=1.4;g.strokeStyle='#62452a';
  for(let a=-1;a<=1;a++) {
    if(col+a>=0&&col+a<N)segment(g,[a*s,Math.max(-row*s,-r)],[a*s,Math.min((N-1-row)*s,r)]);
    if(row+a>=0&&row+a<N)segment(g,[Math.max(-col*s,-r),a*s],[Math.min((N-1-col)*s,r),a*s]);
  }
  for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++) {
    if(col+a<0||col+a>=N||row+b<0||row+b>=N)continue;
    const j=i+a+b*N, k=markers.indexOf(j);
    if(k>=0)label(g,a*s,b*s,s,k,k>=state.confirmed,false);
    else if(board[j]||j===ghost)disk(g,a*s,b*s,s,board[j]||me);
  }
  circle(g,0,0,s*.49);g.strokeStyle=state.valid?'#007b67':'#e13a40';g.lineWidth=3;g.stroke();g.restore();
}
// 판정과 무관한 표시만 별도 캔버스에 그려 포인터를 움직일 때 3D 재렌더링을 피한다.
export function overlay(g,cam,state,flat,lift=0,looks=[0,1],lambs=[],arc=0) {
  const {w,h,at,step:s}=cam, {board,last,markers,confirmed,restart,highlight,ghost,cursor,lines,lens}=state;
  const scale=cam.pitch/PITCH;
  g.clearRect(0,0,w,h);g.save();
  if(flat) {
    flatBoard(g,cam,board);
    if(cam.size===19)flatPlayers(g,cam,state,looks,lambs,arc);
  }
  for(const i of last) {
    circle(g,...at(i,.11*scale+lift),s*.18);g.lineWidth=Math.max(1.5,s*.065);
    g.strokeStyle=board[i]===1?'#91ffe4':'#d03e4c';g.stroke();
  }
  if(ghost>=0){g.globalAlpha=.58;disk(g,...at(ghost),s,state.me);g.globalAlpha=1;}
  if(restart>=0) {
    g.save();g.setLineDash([s*.12,s*.09]);g.lineWidth=Math.max(1.5,s*.08);
    circle(g,...at(restart),s*.41);g.strokeStyle='#086756';g.stroke();g.restore();
  }
  markers.forEach((i,k)=>label(g,...at(i),s,k,k>=confirmed,k===highlight));
  g.lineCap='round';
  for(const {start,end} of lines){
    const a=at(start,.12*scale),b=at(end,.12*scale);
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
