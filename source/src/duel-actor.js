import { Mesh, xf } from './mesh.js';
import { chessBunny } from './chess-bunny.js';
import { lambMeshes } from './lamb.js';

// +Z가 판 쪽. 움직이는 오른발은 몸과 같은 원점을 써서 착수·종 치기와 함께 그린다.
export function seatActor(lamb, separatePaw=false, point=false) {
  const paw=separatePaw ? new Mesh() : null;
  if(!lamb) return {body:chessBunny(paw),paw};
  const parts=lambMeshes(true),body=new Mesh(),face=parts.head;
  // 뒷다리를 접어 앉히고, 포인트 오목의 더 가파른 시점에서는 얼굴을 들어 준다.
  body.merge(parts.body,xf(0,-.095,0,0,1.04,.94,.84));
  for(const side of [-1,1]) {
    const angle=-side*1.81, c=Math.cos(angle),s=Math.sin(angle);
    const root=xf(side*.31,.054,.082,side*.11);
    const tilt=f=>(x,y,z)=>f(x*c-y*s,x*s+y*c,z);
    face.merge(parts.ear,{p:tilt(root.p),n:tilt(root.n)});
    body.merge(parts.back,xf(side*.24,.37,-.27,side*.15,1,.37/.526,1));
    // 보드의 발판 평면 y=0. 앞발은 발굽이 살짝 앞으로 나오도록 기울인다.
    const pitch=point ? -.86 : -.39;
    const y=.526*Math.cos(pitch)-.046*Math.sin(pitch);
    const limb=side===1 && paw ? paw : body;
    limb.merge(parts.front,xf(side*.205,y,.28,side*.11,1,1,1,pitch));
  }
  const size=point ? 1.13 : 1;
  body.merge(face,xf(0,.942,.29,0,size,size,size,point ? -.79 : -.28));
  return {body,paw};
}

// 장면별로 필요한 종만 한 번 업로드. 복구 후에는 새 GPU로 다시 만든다.
export function seatModels(gpu,lambs=[false,false]) {
  const models=new Map();
  return lambs.map(lamb=>{
    if(!models.has(lamb)) models.set(lamb,gpu.upload(seatActor(lamb).body));
    return models.get(lamb);
  });
}
