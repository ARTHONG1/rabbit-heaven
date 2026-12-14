import {Mesh} from './mesh.js';
import {signs} from './exile-mural.js';
import {HALL, LO} from './exile-hall.js';

// 바닥면에 직접 그리는 먹선과 돌 상감. 위에서 보아 오른쪽이 +x, 아래가 +z.
const ash=[.055,.05,.048], chalk=[.64,.61,.55], cinnabar=[.46,.086,.053];
const up=[0,1,0];
export function pavement(){
  const m=new Mesh();
  function polygon(layer,color,xy,mat=30){
    const first=m.count;
    for(const [x,z] of xy){
      const i=m.vert([x,HALL.slab+.009+layer*.003,z],up,color,mat);
      if(i>=first+2) m.tri(first,i,i-1);
    }
  }
  function stroke(layer,color,x,z,X,Z,w,mat){
    const a=Math.atan2(Z-z,X-x), u=-Math.sin(a)*w/2,v=Math.cos(a)*w/2;
    polygon(layer,color,[[x-u,z-v],[X-u,Z-v],[X+u,Z+v],[x+u,z+v]],mat);
  }
  function cut(layer,color,x,z,r,cut=.08){
    const b=r-cut;
    polygon(layer,color,[[x-b,z-r],[x+b,z-r],[x+r,z-b],[x+r,z+b],
      [x+b,z+r],[x-b,z+r],[x-r,z+b],[x-r,z-b]]);
  }
  function seal(x,z,id,s,c){
    for(const path of signs[id]){
      for(let i=2;i<path.length;i+=2){
        stroke(2,c,x+path[i-2]*s,z-path[i-1]*s,x+path[i]*s,z-path[i+1]*s,3.6*s);
      }
    }
  }
  // 두 개의 비문 띠와 네 모서리의 꺾쇠. 벽과 같은 문자로 방향을 표시한다.
  for(const side of [-1,1]){
    for(const x of [2.42,3.54,6.53,6.66]) stroke(0,ash,side*x,-7.4,side*x,7.4,.048);
    for(let i=-6;i<=6;i++){
      const x=side*2.98, z=i*1.09;
      cut(0,ash,x,z,.496);
      cut(1,i%3===0?[.36,.32,.285]:[.45,.42,.37],x,z,.45);
      seal(x,z,(i+8+side*2)%8,.022,i%3===0?cinnabar:ash);
    }
    for(let k=-2;k<=2;k++){
      const x=side*5,z=k*2.94;
      for(const dx of [-1,1])for(const dz of [-1,1]){
        const X=x+dx*1.18,Z=z+dz*1.18;
        stroke(1,ash,X,Z,X-dx*.66,Z,.082);
        stroke(1,ash,X,Z,X,Z-dz*.66,.082);
      }
      seal(x,z,(k+4+side)%8,.054,ash);
      cut(3,cinnabar,x,z-.99,.106,.064);
    }
    for(let i=-2;i<=2;i++){
      seal(i*.89,side*5.93,(i+4+side)%8,.019,ash);
    }
    stroke(1,ash,-2.2,side*5.33,2.2,side*5.33,.042);
  }
  // 낙서 마방진의 합 15를 점으로 표현. 실제 퍼즐은 회전·반전돼 출제된다.
  cut(0,ash,0,0,2.16,.29);
  cut(1,[.44,.4,.36],0,0,2.07,.24);
  cut(2,ash,0,0,1.96,.2);
  LO.forEach((count,i)=>{
    const x=(i%3-1)*1.275,z=(Math.floor(i/3)-1)*1.275;
    cut(3,i===4?chalk:[.47,.43,.39],x,z,.612,.096);
    const sites=[[0,0],[-1,-1],[1,1],[-1,1],[1,-1],[-1,0],[1,0],[0,-1],[0,1]];
    for(const [dx,dz] of sites.slice(count%2?0:1,count%2?count:count+1)){
      cut(4,i===4?cinnabar:ash,x+.32*dx,z+.32*dz,.099,.059);
    }
  });
  return m;
}
