// Each twig card is painted in memory, including small petal veins, pistils, buds and serrated leaves.
export function blossomAtlas(){
 let seed=813391;
 const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
 const rr=(a,b)=>a+(b-a)*rand(), {sin,cos,floor}=Math, TAU=2*Math.PI;
 let c=document.createElement('canvas'); c.width=c.height=1024;let ctx=c.getContext('2d');
 function line(x,y,u,v,w,col){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.strokeStyle=col;ctx.lineWidth=w;ctx.stroke()}
 function disc(x,y,r,col){ctx.fillStyle=col;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill()}
 function flower(x,y,r){ctx.save();ctx.translate(x,y);ctx.rotate(rand()*TAU);ctx.scale(r,r*rr(.54,1));
  let f=ctx.createRadialGradient(0,0,0,0,0,1);f.addColorStop(0,'#9f253e');f.addColorStop(.32,'#f485a0');f.addColorStop(.85,rand()<.5?'#fff7f0':'#ffcada');f.addColorStop(1,'#ffd3dc');
  for(let i=0;i<5;i++){ctx.rotate(1.2566);ctx.beginPath();ctx.moveTo(0,0);ctx.bezierCurveTo(-.9,-.82,-.17,-1.24,0,-.91);ctx.bezierCurveTo(.23,-1.22,.82,-.8,0,0);ctx.fillStyle=f;ctx.fill();line(0,0,.14,-.82,.022,'#cd45653d')}
  for(let i=0;i<8;i++){let a=TAU*i/8,x=.31*cos(a),y=.31*sin(a);line(0,0,x,y,.026,'#fff9df');disc(x,y,.05,'#f9bf52')}ctx.restore()}
 for(let m=0;m<4;m++){
  ctx.save();ctx.translate(m%2*512,floor(m/2)*512);let blooms=[];
  for(let i=0;i<7;i++){let x=rr(100,412),y=rr(95,367),sx=256+(x-256)*.28,sy=440+(y-370)*.32;
   line(256,508,sx,sy,6,'#814239');line(sx,sy,x,y,3,'#a94444');
   for(let j=0;j<3;j++){ctx.save();ctx.translate(x,y);ctx.rotate(rr(-2,2));ctx.fillStyle=rand()<.5?'#7e913c':'#9c5837';ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(-38,-30,0,-88);ctx.quadraticCurveTo(24,-43,0,0);ctx.fill();line(0,0,0,-82,1,'#d6c175');ctx.restore()}
   for(let j=0;j<9;j++){let a=rand()*TAU,d=rr(4,50),u=x+d*cos(a),v=y+d*sin(a);line(x,y,u,v,1.8,'#b0414c');blooms.push([u,v,rr(17,43)])}
  }
  for(let b of blooms)flower(...b);ctx.restore()
 }return c
}
