// 한 번 입장하면 최신 순번을 고정한다. 이후 등록은 다음 입장에서 보이므로
// 걸어가는 사이에 다음 구역으로 밀린 작품을 두 번 만나거나 건너뛰지 않는다.
export const SPAN=64, SIZE=24;
export const district=z=>Math.max(0,Math.floor((36-z)/SPAN));
export function stands(index,items){
  return items.map((item,i)=>{
    const x=[-2.65,2.65,-6.7,6.7][i%4];
    return {item,index,i,x,z:2-5*Math.floor(i/4)-(i%4>=2?1:0)-SPAN*index,yaw:-Math.sign(x)*(Math.abs(x)>4?.55:.29)};
  });
}
export function archive(load){
  const pages=new Map(),pending=new Map();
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
      const data={works:stands(i,items),offline};
      if(!i||Math.abs(i-center)<=1)pages.set(i,data);
      return data;
    }).finally(()=>pending.delete(i));
    pending.set(i,request);return request;
  }
  return {pages,focus,get,get count(){return count;}};
}
