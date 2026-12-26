import {snowScale} from './snow-store.js';
// 한 번 입장하면 최신 순번을 고정한다. 이후 등록은 다음 입장에서 보이므로
// 걸어가는 사이에 다음 구역으로 밀린 작품을 두 번 만나거나 건너뛰지 않는다.
export const SPAN=64, SIZE=24;
export const district=z=>Math.max(0,Math.floor((36-z)/SPAN));
// A normal district fits in one village. Taller exhibits use paired stands,
// with extra 64 m blocks as needed. Keep the central walking path clear.
export function stands(index,items,block=index){
  const compact=items.every(item=>snowScale(item.id)<=1.55);
  let z=2,previous=0;
  return items.map((item,i)=>{
    const scale=snowScale(item.id),side=i%2?1:-1;
    if(compact){
      const x=[-2.65,2.65,-6.7,6.7][i%4];
      return {item,index,i,scale,x,z:2-5*Math.floor(i/4)-(i%4>=2?1:0)-SPAN*block,yaw:-side*(Math.abs(x)>4?.55:.29)};
    }
    if(i%2===0){
      const r=Math.max(2,1.25*scale,1.25*snowScale(items[i+1]?.id));
      if(i)z-=previous+r+.6;
      if(z-r< -26){block++;z=2;}
      previous=r;
    }
    return {item,index,i,scale,x:side*(1.55+1.1*scale),z:z-SPAN*block,yaw:-side*.48};
  });
}
export function archive(load){
  const pages=new Map(),pending=new Map(),starts=[0];
  // Only tiny block offsets survive eviction; previous districts never move.
  function at(z){
    const b=district(z);
    let lo=0,hi=starts.length;
    while(lo+1<hi){const i=(lo+hi)>>1;if(starts[i]<=b)lo=i;else hi=i;}
    return Math.min(count-1,lo);
  }
  let head=0,count=1,center=0;
  function focus(n){
    center=Math.max(0,Math.min(n,count-1));
    for(const i of pages.keys())if(i!==0&&Math.abs(i-center)>1)pages.delete(i);
  }
  function get(i,retryOffline=false){
    if(!Number.isInteger(i)||i<0||i>=count)return Promise.reject(new RangeError('전시 구역'));
    if(pending.has(i))return pending.get(i);
    const cached=pages.get(i);
    // Only an offline snapshot can be refreshed during a visit. Keep an
    // online head fixed so new registrations never shift district boundaries.
    if(cached&&!(retryOffline&&cached.offline))return Promise.resolve(cached);
    const cursor=i?head-i*SIZE:null;
    const request=load(cursor).then(({items,offline})=>{
      if(!i){head=items[0]?.q||0;count=offline?1:Math.max(1,Math.ceil(head/SIZE));}
      const works=stands(i,items,starts[i]);
      if(starts[i]!==undefined)starts[i+1]=works.length?district(works.at(-1).z)+1:starts[i]+1;
      const data={works,offline};
      if(!i||Math.abs(i-center)<=1)pages.set(i,data);
      return data;
    }).finally(()=>pending.delete(i));
    pending.set(i,request);return request;
  }
  return {pages,focus,get,at,block:i=>starts[i]??i,get count(){return count;}};
}
