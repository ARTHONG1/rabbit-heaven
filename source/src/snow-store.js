import { rabbitScale, validLevel } from './growth.js';
import { databaseURL, snowSession } from './ranking.js';

// 제작 당시 모습(기존 토끼 / 새 양) + 체형·성장 + 96비트 난수. 기존 작품과 DB 구조는 유지한다.
const mark='5a0b1e', lambMark='5a0b1f';
function snowCode(id) {
  if(typeof id!=='string' || !(id.startsWith(mark)||id.startsWith(lambMark)) || !/^[a-f0-9]{32}$/.test(id))return -1;
  const code=parseInt(id.slice(6,8),16);
  return (code>>4)<3 && validLevel(code&15) ? code : -1;
}
export const snowLamb = id => snowCode(id)>=0 && id.startsWith(lambMark);
export function snowScale(id) {
  const code=snowCode(id);
  return code<0 ? 1 : +rabbitScale((code>>4)<<6,code&15).toFixed(2);
}
function snowId(look,level,lamb) {
  if(!validLevel(level)||!(look>=0&&look<192))throw RangeError('캐릭터 크기');
  const code=(look>>6)*16+level;
  const salt=Array.from(crypto.getRandomValues(new Uint8Array(12)),b=>b.toString(16).padStart(2,'0')).join('');
  return (lamb?lambMark:mark)+code.toString(16).padStart(2,'0')+salt;
}

// Reserve a full arm span on the ring, leaving the entry and ice gate clear.
export function plazaSpots(rows) {
  const pages=[];
  let angles, group;
  for(const row of rows){
    const scale=.91*snowScale(row.id), half=Math.max(.126,Math.asin(1.25*scale/13.4));
    if(!group||group.length>=24||Math.min(...angles)+2*half>Math.PI){
      group=[];pages.push(group);angles=[.064,.064];
    }
    const left=angles[0],right=scale>1.4?Math.max(1.06,angles[1]):angles[1];
    const side=left<=right?0:1;
    const yaw=(side?1:-1)*((side?right:left)+half);
    angles[side]=Math.abs(yaw)+half;
    group.push({row,scale,yaw,x:13.4*Math.sin(yaw),y:1.6,z:13.4*Math.cos(yaw)});
  }
  return pages;
}

export const PLAZA_MS = 10 * 60000;
export const inPlaza = (item, now) => item.t + PLAZA_MS > now;

// The permanent archive is append-only. Its short-lived plaza view is keyed by
// rabbit number, not by work ID. Server sequence wins even on timestamp ties.
export function plazaDisplay() {
  const latest=new Map();
  let cursor=null, head=0, until=0, groups=[], start=0;
  function merge(items,now) {
    for(const [n,row] of latest) if(!inPlaza(row,now)) latest.delete(n);
    for(const row of items) {
      if(inPlaza(row,now) && row.q>(latest.get(row.n)?.q??0)) latest.set(row.n,row);
    }
    groups=plazaSpots(Array.from(latest.values()).sort((a,b)=>b.q-a.q));
    if(start>=groups.length)start=0;
  }
  return {
    get cursor(){return cursor;},
    receive({items,next,offline},now) {
      merge(items,now);
      // Read backwards only through the unvisited part of the live window.
      // Never infer the end from the deduplicated length, or skip on offline reads.
      if(offline)return;
      if(cursor===null && items.length) {
        until=head;
        head=items[0].q;
      }
      cursor=next>until && items.length && inPlaza(items.at(-1),now)?next:null;
    },
    restart(){if(cursor!==null)head=until;cursor=null;},
    publish(item,now){merge([item],now);start=0;},
    visible(now,advance=false,spots=false) {
      if(groups.some(g=>g.some(({row})=>!inPlaza(row,now))))merge([],now);
      if(advance) start=start+1<groups.length?start+1:0;
      const group=groups[start]||[];
      return spots?group:group.map(({row})=>row);
    }
  };
}
const sizes = [4,5,4,3,3];
function validStyle(style) {
  return Array.isArray(style) && style.length===sizes.length &&
    sizes.every((m,i)=>Number.isInteger(style[i]) && style[i]>=0 && style[i]<m);
}
export function encode(style) {
  if (!validStyle(style)) throw RangeError('눈사람 꾸미기');
  return sizes.reduce((n,m,i)=>n*m+style[i],0);
}
export function decode(n) {
  if (!Number.isInteger(n) || n<0 || n>=720) throw RangeError('눈사람 번호');
  const a=[];
  for (let i=sizes.length-1;i>=0;i--) { a[i]=n%sizes[i]; n=Math.floor(n/sizes[i]); }
  return a;
}
// 시각 대신 증가하는 전시 순번으로 페이지를 나눈다. 같은 밀리초에 등록해도 누락되지 않는다.
const pageSize=24;
export function page(data) {
  const rows=Object.entries(data||{}).map(([id,{q,n,t,s}])=>({id,q,n,t,style:decode(s)})).sort((a,b)=>b.q-a.q);
  return {items:rows.slice(0,pageSize),next:rows[pageSize]?.q??null,offline:false};
}
const prefix='rabbit-snow-'+databaseURL.split('/').pop()+'-', queue=prefix+'waiting-';
function save(key,value) { try { localStorage.setItem(key,JSON.stringify(value)); } catch {} }
function read(key) { try { return JSON.parse(localStorage.getItem(key)); } catch {return null;} }
// Local storage can contain partial data from older versions. Never let one
// malformed design break rendering or stop the rest of the queue loading.
function validDesign(item) {
  return item && Number.isInteger(item.n) && item.n>0 && item.n<1e7 &&
    Number.isSafeInteger(item.t) && item.t>=0 && item.t<=8640000000000000 &&
    validStyle(item.style);
}
function recent() {
  const cache=read(prefix+'recent');
  if(!Array.isArray(cache))return null;
  const rows=cache.filter(item=>validDesign(item)&&Number.isSafeInteger(item.q)&&item.q>0);
  return rows.length||!cache.length?rows.slice(0,pageSize):null;
}
// Committed work is immutable. An older read finishing after a successful
// write must not evict the newer registration from the offline snapshot.
function remember(items) {
  const rows=new Map();
  for(const item of [...(recent()??[]),...items])rows.set(item.q,item);
  save(prefix+'recent',[...rows.values()].sort((a,b)=>b.q-a.q).slice(0,pageSize));
}
let offset=0;
export const snowNow=()=>Date.now()+offset;
async function request(path, options={}) {
  const r=await fetch(databaseURL+path,{cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(6500),...options});
  if(!r.ok) throw Error('눈사람 전시 연결 실패');
  const t=Date.parse(r.headers.get('date'));
  if(Number.isFinite(t)) offset=t+500-Date.now();
  return r.json();
}
export async function loadSnow(cursor=null) {
  const query=new URLSearchParams({orderBy:'"q"',limitToLast:String(pageSize+1)});
  if(cursor!==null) query.set('endAt',String(cursor));
  try {
    const result=page(await request('/snowmen.json?'+query));
    if(cursor===null) remember(result.items);
    return result;
  } catch(e) {
    const cached=cursor===null?recent():null;
    if(!cached) throw e;
    return {items:cached,next:null,offline:true};
  }
}
export function lastSnow() {
  const item=read(prefix+'last');
  return validDesign(item)?item:null;
}
const pending=new Map();
let queuedAt=0;
try {
  // Storage key enumeration is not insertion order. Send oldest first so
  // the server assigns the greatest exhibition number to the newest work.
  const restored=[];
  for (const key of Object.keys(localStorage)) if(key.startsWith(queue)) {
    const item=read(key);
    if(validDesign(item) && key===queue+item.id && /^[a-f0-9]{32}$/.test(item.id)) restored.push(item);
  }
  for(const item of restored.sort((a,b)=>a.t-b.t)) {
    pending.set(item.id,item);queuedAt=item.t;
  }
} catch {}
export const waiting=()=>pending.size;
export function queueSnow(n,style,look=64,level=0,lamb=false) {
  encode(style);
  const id=snowId(look,level,lamb);
  queuedAt=Math.max(snowNow(),queuedAt+1);
  const item={id,n,style,t:queuedAt};
  pending.set(id,item); save(queue+id,item); save(prefix+'last',item);
  return item;
}
// 실패 시 같은 작품 ID로 재시도. 저장은 됐는데 응답만 끊긴 경우에도 중복 전시하지 않는다.
let sending=false;
export async function sendSnow() {
  if(sending || !pending.size) return null;
  sending=true;
  const [id,item]=pending.entries().next().value;
  try {
    const {uid,token}=await snowSession();
    const key='snowmen/'+id, t={'.sv':'timestamp'};
    let row;
    for(let i=0;i<3;i++) {
      const head=await request('/snowHead.json');
      const q=(head?.q||0)+1;
      try {
        const data=await request('.json?auth='+encodeURIComponent(token),{method:'PATCH',keepalive:true,
          body:JSON.stringify({snowHead:{id,q},['snowStamp/'+uid]:t,[key]:{q,n:item.n,s:encode(item.style),t}})});
        row=data[key];
        if(Number.isSafeInteger(row?.t)) break;
      } catch { /* 동시 등록 또는 응답 유실 */ }
      row=await request('/'+key+'.json');
      if(row) break;
      if((await request('/snowHead.json'))?.q===head?.q) break;
    }
    if(!row || row.n!==item.n || row.s!==encode(item.style) || !Number.isSafeInteger(row.t) || !Number.isSafeInteger(row.q) || row.q<1) throw Error('등록 대기');
    pending.delete(id);
    try { localStorage.removeItem(queue+id); } catch {}
    item.q=row.q; item.t=row.t;
    remember([item]);
    if(lastSnow()?.id===id) save(prefix+'last',item);
    return item;
  } finally { sending=false; }
}
