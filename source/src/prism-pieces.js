import {Mesh,xf,box,cyl,torus} from './mesh.js';
import {N} from './prism-rules.js';
const porcelain=[.89,.924,.98];
const colors=[null,[.045,.225,.72],[1,.265,.056],[.98,.99,1]];
export const pitch=8/N;
export const coords=i=>[(i%N-4)*pitch,(Math.floor(i/N)-4)*pitch];

// Profiles: outer radius, height, corner radius. Match the bevel normal around each arc.
function shell(m,profile,color,mat,steps=7) {
  for(let j=1;j<profile.length;j++){
    const [r0,y0]=profile[j-1],[r1,y1]=profile[j];
    const dy=y1-y0,dr=r0-r1, len=Math.hypot(dy,dr);
    const base=m.count;
    for(let side=0;side<4;side++)for(let t=0;t<=steps;t++){
      const a=(side+t/steps)*Math.PI/2, c=Math.cos(a),s=Math.sin(a);
      const n=[c*dy/len,dr/len,s*dy/len];
      for(const [r,y,b] of [profile[j-1],profile[j]]){
        m.vert([(side===1||side===2?b-r:r-b)+b*c,y,(side>1?b-r:r-b)+b*s],n,color,mat);
      }
    }
    for(let v=base;v<m.count;v+=2){
      const u=v+2===m.count?base:v+2;
      m.tri(v,v+1,u);m.tri(u,v+1,u+1);
    }
  }
}
function board(){
  const m=new Mesh();
  m.merge(box(96,.05,96,[0,0,0],5),xf(0,-.48,0));
  shell(m,[[4.32,-.422,.235],[4.412,-.365,.327],[4.44,-.325,.355],
    [4.44,-.303,.355],[4.424,-.282,.339]], [.63,.69,.77],21,12);
  shell(m,[[4.424,-.281,.339],[4.456,-.249,.371],[4.456,-.032,.371],
    [4.439,.014,.354],[4.39,.046,.305],[4.086,.046,.101],
    [4.026,.018,.041],[4.01,-.095,.025]],porcelain,21,12);
  m.merge(box(8.14,.11,8.14,[.63,.69,.76]),xf(0,-.21,0));
  // Each moulded square has a shallow recessed seat and a narrow lip.
  const tile=new Mesh();
  shell(tile,[[.497,-.113,.054],[.497,-.022,.054],[.48,.003,.046],[.438,.003,.045],
    [.422,-.009,.043],[.411,-.059,.041],[.385,-.074,.034],[.33,-.074,.029],
    [.313,-.067,.026],[.295,-.067,.024],[.282,-.071,.02]],porcelain,21,4);
  tile.merge(box(.567,.012,.567,porcelain,21),xf(0,-.083,0));
  for(let i=0;i<N*N;i++){
    const [x,z]=coords(i);m.merge(tile,xf(x,0,z,0,pitch,pitch,pitch));
  }
  return m;
}

// All three injection-moulded castles share the same die. The square foot fits
// the recess, and the crown steps down into a small central courtyard.
function tower(side){
  const m=new Mesh(),c=colors[side],mat=side===3?22:20;
  shell(m,[[.363,-.066,.06],[.399,-.04,.071],[.399,.05,.071],
    [.414,.07,.074],[.414,.098,.074],[.392,.127,.059],[.359,.152,.056],
    [.331,.389,.048],[.351,.412,.056],[.389,.44,.06],[.389,.525,.06],
    [.372,.543,.045],[.247,.543,.035],[.226,.525,.028],[.226,.462,.028],
    [.21,.446,.019]],c,mat,5);
  m.merge(box(.422,.02,.422,c,mat),xf(0,.426,0));
  const post=new Mesh();
  shell(post,[[.108,.542,.034],[.108,.656,.034],[.091,.673,.017]],c,mat,4);
  post.merge(box(.181,.01,.181,c,mat),xf(0,.663,0));
  for(const dx of [-1,1])for(const dz of [-1,1])m.merge(post,xf(dx*.278,0,dz*.278));
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2;
    for(const dx of [-.262,.262])m.merge(box(.043,.265,.046,c,mat),
      xf(dx*Math.cos(a)+.349*Math.sin(a),.145,.349*Math.cos(a)-dx*Math.sin(a),a));
  }
  return m;
}
export function parts(){
  return {board:board(),blue:tower(1),orange:tower(2),white:tower(3),
    shadow:box(1.35,.001,1.35,[0,0,0],7),last:torus(.078,.018,28,6,[1,.97,.8],6),
    mark1:cyl(.115,.11,.028,24,colors[1],1),mark2:cyl(.115,.11,.028,24,colors[2],1),
    siege:torus(.24,.027,32,6,[.88,.18,.09],1)};
}
