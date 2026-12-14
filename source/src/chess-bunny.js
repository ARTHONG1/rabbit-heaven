// 맵과 같은 고해상도 부위로 한 번만 조립한다. 외형은 그릴 때 플레이어별로 적용한다.
import { Mesh, xf } from './mesh.js';
import { rabbitBody, rabbitHead, rabbitEar, rabbitLeg } from './rabbit.js';
import { rabbitScale } from './growth.js';

export function chessBunny(paw=null) {
  const m=new Mesh(), ear=rabbitEar(true), front=rabbitLeg(false,true), back=rabbitLeg(true,true);
  const nod=-.16, hy=1.026, hz=.354;
  m.merge(rabbitBody(true),xf(0,0,0));
  m.merge(rabbitHead(true),xf(0,hy,hz,0,1,1,1,nod));
  for(const side of [-1,1]) {
    // player.js의 귀 뿌리와 관절 순서(앞뒤 → 좌우 → 방향). 위에서 두 귀가 구별되도록 펼친다.
    const pitch=xf(0,0,0,0,1,1,1,-.48+.084*side+nod);
    const roll=-side*(1.10+.048*side), c=Math.cos(roll),s=Math.sin(roll);
    const root=xf(side*.088,hy+.155*Math.cos(nod)+.087*Math.sin(nod),
      hz-.087*Math.cos(nod)+.155*Math.sin(nod),side*.35);
    const tilt=fn=>(...v)=>{
      const [x,y,z]=pitch.p(...v);
      return fn(x*c-y*s,x*s+y*c,z);
    };
    m.merge(ear,{p:tilt(root.p),n:tilt(root.n)});
    (side===1 && paw ? paw : m).merge(front,xf(side*.123,.45,.318,side*.06));
    m.merge(back,xf(side*.242,.38,-.201,side*.072));
  }
  return m;
}

// 내 진영은 흑·백 모두 +Z. 토끼의 로컬 +Z(코)가 자기 폰의 전진 방향과 같아야 한다.
export function chessSeat(near,look,sin,cos,lean=0,fit=1) {
  // 야외 연승 확대는 제외하고 원래 체격을 유지한다. 가까운 쪽은 머리의 투영 높이만큼 더 물린다.
  const scale=fit*1.32*rabbitScale(look,0), y=-.415;
  const gap=near ? .73*scale+(1.06*scale+y)*cos/sin : .65*scale;
  const distance=4.53+gap-lean;
  return [0,y,near?distance:-distance,near?Math.PI:0,scale,look];
}
