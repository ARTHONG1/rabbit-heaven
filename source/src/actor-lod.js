import { lookAt } from './math.js';

// 매 프레임 같은 카메라로 판정. 가장자리에서 귀·몸짓과 화면 안으로 뻗는 그림자까지 남긴다.
export function actorList(capacity) {
  const view = new Float32Array(16), peers = [];
  const rows = Array.from({length:capacity}, () => ({}));
  let tanX, tanY, padX, padY, shadow;
  function begin(cam, aspect, casts) {
    peers.length=0;
    lookAt(view,cam.x,cam.y,cam.z,cam.tx,cam.ty,cam.tz);
    tanY=Math.tan(cam.fov*.5); tanX=tanY*aspect;
    padX=Math.sqrt(1+tanX*tanX); padY=Math.sqrt(1+tanY*tanY);
    shadow=casts ? 2.4 : 0;
  }
  function include(r, y, size) {
    const x=r.x, z=r.z, cy=y+size;
    const depth=-(view[2]*x+view[6]*cy+view[10]*z+view[14]);
    const radius=(1.66+shadow)*size;
    if(depth < -radius) return;
    const dx=view[0]*x+view[8]*z+view[12];
    if(Math.abs(dx)>depth*tanX+padX*radius) return;
    const dy=view[1]*x+view[5]*cy+view[9]*z+view[13];
    if(Math.abs(dy)>depth*tanY+padY*radius) return;
    const row=rows[peers.length];
    row.r=r; row.y=y; row.d2=(dx*dx+dy*dy+depth*depth)/(size*size);
    peers.push(row);
  }
  // 맨 먼저 접속한 친구가 아니라 화면에서 가장 큰 친구 순으로 상세 메시 배정.
  return {begin, include, sorted:()=>peers.sort((a,b)=>a.d2-b.d2)};
}
