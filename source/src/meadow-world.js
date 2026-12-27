import {rng, vnoise, smooth, clamp} from './math.js';
import {Mesh, sphere} from './mesh.js';
import {meadowModel} from './meadow-models.js';
import {drawFigures} from './snow-figures.js';
import {meadowAvatar} from './meadow-avatar.js';

const TILE=24, {sin,cos,hypot,abs,round}=Math;
const channel=(x,z)=>abs(x-34-6*sin(z*.055)-3*cos(z*.103));
export function ground(x,z){
  const edge=smooth(11,49,abs(x)),lake=smooth(5,10,channel(x,z));
  const slope=3.8*vnoise(x*.037,z*.037)+7*vnoise(x*.014,z*.014)+.52*vnoise(x*.14,z*.14);
  return edge*(lake*(slope+1.7)-.52)+.08*smooth(8,13,abs(x))*lake;
}
// Both sides of each tile sample the same absolute positions, including normals.
export function terrain(ix,iz,step){
  const m=new Mesh(), n=TILE/step, h=[];
  const at=(i,j)=>(j+1)*(n+3)+i+1;
  for(let j=-1;j<=n+1;j++)for(let i=-1;i<=n+1;i++)h.push(ground(ix*TILE+i*step,iz*TILE+j*step));
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
    const x=ix*TILE+i*step,z=iz*TILE+j*step,y=h[at(i,j)];
    const nx=h[at(i-1,j)]-h[at(i+1,j)],nz=h[at(i,j-1)]-h[at(i,j+1)],d=hypot(nx,2*step,nz);
    const ice=channel(x,z)<4.8;
    const b=.93+.058*vnoise(x*.49,z*.49)+.06*vnoise(x*.11,z*.11);
    const c=ice?[.24*b,.58*b,.81*b]:[.86*b,.94*b,b];
    const k=m.vert([i*step,y,j*step],[nx/d,2*step/d,nz/d],c,ice?41:40);
    if(i&&j){m.tri(k-n-2,k-1,k);m.tri(k-n-2,k,k-n-1);}
  }
  return m;
}
// Stable regional seed. No array of previously visited regions is retained.
export function village(i,j){
  const rand=rng(Math.imul(185137,i)^Math.imul(86413,j)^1737), props=[];
  function put(name,x,z,yaw=0,s=1,r=0,y=0){
    x+=i*64;z+=j*64;
    props.push({name,x,z,y:ground(x,z)+y,yaw,s,r:r*s});
  }
  if(i===0){
    if(!j){
      put('palace',0,-31);put('gondola',-21,-24,.31,1,0,13);
      put('gondola',24,-43,-.35,.69,0,22);
    }else put('arch',0,-30);
    for(const s of [-1,1]){
      put('festive',s*10.7,-5,.7*s,1.35,1.45);
      put('lodge',s*16.5,-14,-s*.74,1.18,4);
      put('lodge',s*15,14,-s*1.8,.86,4);
      for(let k=0;k<8;k++)put('lamp',s*(k<4?5:4.8),5.5-k*8,0,1,.53);
      for(const z of [-22,-2,7,24])put('crystal',s*(10+rand()*2),z,rand()*6,.5+rand()*.7,.82);
      for(let k=0;k<3;k++)put('fir',s*(10+k*2),-17-k*3,rand()*6,1.2+rand()*.55,.9);
    }
  }else{
    const x=rand()*24-12,z=rand()*24-12;
    if(rand()<.6){put('lodge',x,z,rand()*6,.91,4);put('lamp',x+5,z+1,0,1,.5);}
    else put('festive',x,z,rand()*6,1.5,1.1);
    if(rand()<.24)put('gondola',-9,5,0,.75,0,17+rand()*12);
  }
  const density=28+Math.floor(44*rand());
  for(let n=0;n<density;n++){
    const x=rand()*64-32,z=rand()*64-32,s=.51+rand()**2*1.12;
    if(!i&&abs(x)<19||channel(x+i*64,z+j*64)<6||props.some(o=>(x+i*64-o.x)**2+(z+j*64-o.z)**2<(o.r+1.35*s)**2))continue;
    put(rand()<.13?'crystal':'fir',x,z,rand()*6,s,.84,-.12);
  }
  return props;
}
export function walk(player,input,yaw,dt,blocks){
  const speed=input.run?11:5.35;
  const dx=(input.x*cos(yaw)+input.z*sin(yaw))*speed*dt,dz=(input.x*sin(yaw)-input.z*cos(yaw))*speed*dt;
  let x=player.x+dx,z=player.z+dz;
  if(input.jump&&player.ground){player.vy=6.9;player.ground=false;}
  for(const b of blocks){
    const a=x-b.x,c=z-b.z,r=b.r+.33;
    if(abs(a)>r||abs(c)>r)continue;
    const d=hypot(a,c);
    if(d<r){x=b.x+(d?a/d:1)*r;z=b.z+(d?c/d:0)*r;}
  }
  const distance=hypot(player.x-x,player.z-z);
  player.speed=Math.min(speed,distance/Math.max(dt,.001));player.hop+=distance*2.05;
  if(dx||dz){const angle=Math.atan2(dx,dz)-player.yaw;player.yaw+=Math.atan2(sin(angle),cos(angle))*(1-Math.exp(-dt*19));}
  player.x=x;player.z=z;
  const floor=ground(x,z);player.vy-=dt*17;player.y+=player.vy*dt;
  if(player.ground||player.y<=floor){player.ground=true;player.y=floor;player.vy=0;}
}
function place(d,x,y,z,yaw,s,h=s,w=s){
  if(d.count*8>=d.arr.length)return;
  const k=d.count++*8,a=d.arr;
  a[k]=x;a[k+1]=y;a[k+2]=z;a[k+3]=yaw;a[k+4]=s;a[k+5]=h;a[k+6]=w;a[k+7]=.2;
}
export function meadowWorld(R,low,cpu,look,lamb=false){
  const radius=cpu?60:low?77:118, step=cpu?3:2;
  // A pair of village mascots, including when the archive is empty.
  const welcome=[-1,1].map(s=>({x:s*7.2,z:5.8,r:.8,yaw:-s*.85,style:s<0?[0,0,1,0,1]:[3,2,2,1,2]}));
  const sentries=welcome.map((o,i)=>({...o,x:i?2.45:-2.45,z:1.75,yaw:i?-.31:.31}));
  const sculptures=works=>works.length?welcome:sentries;
  const zones=new Map(), chunks=new Map(), batches=new Map(), pose=meadowAvatar(R,low,look,lamb);
  const rand=rng(331), snow=R.addDynamic(sphere(1,2,[1,1,1],39),cpu?55:low?190:420);
  const flakes=Array.from({length:snow.arr.length/8},()=>[rand()*32-16,rand()*15,rand()*32-16,.012+rand()*.025]);
  const feet=R.addDynamic(sphere(1,3,[.44,.64,.82],38),48),prints=[];
  const blocks=[], scenery=[];
  let tileX,tileZ,lastStep=0,ox,oz;
  function prop(name,far=false){
    const light=low||far,key=name+light;
    if(!batches.has(key))batches.set(key,R.addDynamic(meadowModel(name,light),name==='fir'?800:160));
    return batches.get(key);
  }
  function stream(p){
    const a=round(p.x/TILE),b=round(p.z/TILE);
    if(a===tileX&&b===tileZ)return;
    tileX=a;tileZ=b;ox=a*TILE;oz=b*TILE;
    const extent=radius+34;
    for(const [id,c] of chunks)if(hypot(c.x+12-ox,c.z+12-oz)>extent){R.release(c.batch);chunks.delete(id);}
    for(let j=b-7;j<=b+7;j++)for(let i=a-7;i<=a+7;i++){
      const x=i*TILE,z=j*TILE;
      if(hypot(x+12-ox,z+12-oz)>extent)continue;
      const id=i+':'+j;
      if(!chunks.has(id))chunks.set(id,{x,z,batch:R.addDynamic(terrain(i,j,step),1)});
    }
    for(const [id,zone] of zones)if(hypot(zone.x-ox,zone.z-oz)>radius+74)zones.delete(id);
    const u=round(ox/64),v=round(oz/64);
    for(let j=v-3;j<=v+3;j++)for(let i=u-3;i<=u+3;i++){
      if(hypot(i*64-ox,j*64-oz)>radius+74)continue;
      const id=i+':'+j;
      if(!zones.has(id))zones.set(id,{x:i*64,z:j*64,items:village(i,j)});
    }
    scenery.length=0;
    for(const zone of zones.values())for(const o of zone.items)if(hypot(o.x-ox,o.z-oz)<radius+26)scenery.push(o);
  }
  // A giant replaces intersecting scenery, both for drawing and collision.
  function displaced(o,works){
    if(abs(o.x)>23||!o.r)return false;
    return works.some(w=>w.scale>1.55&&abs(w.z-o.z)<14&&hypot(w.x-o.x,w.z-o.z)<o.r+1.25*w.scale);
  }
  function obstacles(p,works){
    stream(p);blocks.length=0;
    for(const o of scenery){
      if(abs(o.x-p.x)>20||abs(o.z-p.z)>20)continue;
      if(o.r&&!displaced(o,works))blocks.push(o);
      if(o.name==='palace'||o.name==='arch')for(const s of [-1,1]){
        if(o.name==='palace')for(const t of [5.6,10])blocks.push({x:o.x+s*t,z:o.z,r:3.2});
        else blocks.push({x:o.x+s*5,z:o.z,r:.51});
      }
    }
    for(const o of sculptures(works))if(hypot(p.x-o.x,p.z-o.z)<15&&!displaced(o,works))blocks.push(o);
    for(const w of works)if(hypot(p.x-w.x,p.z-w.z)<15)blocks.push({x:w.x,z:w.z,r:Math.max(1.07,.84*w.scale)});
    return blocks;
  }
  const shadows=[],models=[];
  function populate(p,eye,target,time,works,inspect){
    stream(target);
    const a=target.x-eye.x,b=target.z-eye.z,inv=1/Math.max(.01,hypot(a,b));
    const front=(x,z)=>(a*(x-eye.x)+b*(z-eye.z))*inv;
    for(const {x,z,batch} of chunks.values()){
      batch.count=0;
      if(front(x+12,z+12)>-22&&hypot(x+12-eye.x,z+12-eye.z)<radius+18)place(batch,x-ox,0,z-oz,0,1);
    }
    for(const d of batches.values())d.count=0;
    shadows.length=0;models.length=0;
    const focus=inspect||p;
    // Clear the sight line instead of forcing the portrait camera into a giant.
    function occludes(o,r){
      if(!inspect||o===inspect)return false;
      const t=clamp(((o.x-eye.x)*a+(o.z-eye.z)*b)*inv*inv,0,1);
      return hypot(o.x-eye.x-a*t,o.z-eye.z-b*t)<r+inspect.scale*.84;
    }
    if(!inspect)shadows.push([p.x-ox,ground(p.x,p.z),p.z-oz,.74]);
    for(const w of works){
      const d=hypot(w.x-focus.x,w.z-focus.z);
      if(d>(cpu?26:low?34:48)||front(w.x,w.z)<-2||occludes(w,w.scale))continue;
      const x=w.x-ox,z=w.z-oz;
      const pad=Math.max(1,.82*w.scale);
      place(prop('dais',d>17),x,0,z,0,pad,1,pad);
      if(d<15)shadows.push([x,0,z,1.55*pad]);
      models.push({x,y:.18,z,scale:w.scale,n:w.item.n,inspect:!cpu&&w===inspect,style:w.item.style,yaw:w.yaw,wave:d<6*w.scale,far:d/w.scale>(cpu?7:low?13:23),distance:d});
    }
    for(const mascot of sculptures(works)){
      if(displaced(mascot,works)||occludes(mascot,1))continue;
      const {x,z,yaw,style}=mascot;
      const d=hypot(focus.x-x,focus.z-z);
      if(d<30&&front(x,z)>0){
        models.push({x:x-ox,y:0,z:z-oz,yaw,wave:d<10,style,far:d>16,distance:d});
        shadows.push([x-ox,0,z-oz,1.05]);
      }
    }
    models.sort((a,b)=>a.distance-b.distance);
    drawFigures(R,models,time);
    for(const o of scenery){
      const d=hypot(o.x-eye.x,o.z-eye.z),wide=o.name==='palace';
      if(d>radius||front(o.x,o.z)<(wide?-16:-8)||displaced(o,works))continue;
      if(occludes(o,wide?13:o.name==='arch'?6:o.r||1))continue;
      const x=o.x-ox,z=o.z-oz;
      if(o.name==='gondola')place(prop(o.name,d>55),x+sin(time*.17)*2.5,o.y+.8*cos(time*.51+o.x),z,time*.11,o.s);
      else place(prop(o.name,!wide&&d>(o.name==='fir'?27:44)),x,o.y,z,o.yaw,o.s);
      if(o.r&&d<24&&shadows.length<40)shadows.push([x,ground(o.x,o.z),z,o.r*1.34]);
    }
    if(!inspect){
      pose({...p,x:p.x-ox,z:p.z-oz},time);
      if(p.ground&&p.hop-lastStep>1.08){
        lastStep=p.hop;const side=prints.length%2?.17:-.17;
        prints.push([p.x+cos(p.yaw)*side,p.z-sin(p.yaw)*side,p.yaw,time]);
        if(prints.length>48)prints.splice(0,2);
      }
    }else pose({...p,x:0,y:-1000,z:0},time);
    feet.count=0;
    for(const [x,z,yaw,at] of prints)if(time-at<6&&hypot(x-focus.x,z-focus.z)<22)
      place(feet,x-ox,ground(x,z)+.008,z-oz,yaw,.105,.014,.17);
    snow.count=0;
    // Wrap in world space so flakes drift past the lens rather than following it.
    const wrap=(x,n)=>x-n*Math.floor(x/n+.5);
    for(const [x,y,z,r] of flakes){
      const u=eye.x+wrap(x-eye.x+sin(time*.65+y)*1.2+time*.34,32);
      const v=eye.z+wrap(z-eye.z+cos(time*.4+x),32),depth=front(u,v);
      if(depth<1.7)continue;
      const size=r*(inspect?.48:.68)*smooth(1.7,4,depth);
      place(snow,u-ox,eye.y+2+wrap(y-eye.y-time*(.72+11*r),15),v-oz,0,size,size*1.26,size);
    }
    return {origin:[ox,oz],shadows};
  }
  return {populate,obstacles};
}
