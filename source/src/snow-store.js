import { databaseURL, snowSession } from './ranking.js';

export const PLAZA_MS = 10 * 60000;
export const inPlaza = (item, now) => item.t + PLAZA_MS > now;

// The permanent archive is append-only. Its short-lived plaza view is keyed by
// rabbit number, not by work ID. Server sequence wins even on timestamp ties.
export function plazaDisplay() {
  const latest=new Map();
  let cursor=null, head=0, until=0, rows=[], start=0;
  function merge(items,now) {
    for(const [n,row] of latest) if(!inPlaza(row,now)) latest.delete(n);
    for(const row of items) {
      if(inPlaza(row,now) && row.q>(latest.get(row.n)?.q??0)) latest.set(row.n,row);
    }
    rows=Array.from(latest.values()).sort((a,b)=>b.q-a.q);
    if(start>=rows.length)start=0;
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
    visible(now,advance=false) {
      if(rows.some(row=>!inPlaza(row,now)))merge([],now);
      if(advance) start=start+24<rows.length?start+24:0;
      return rows.slice(start,start+24);
    }
  };
}
const sizes = [4,5,4,3,3];
export function encode(style) {
  if (style?.length !== sizes.length || !sizes.every((m,i)=>Number.isInteger(style[i]) && style[i]>=0 && style[i]<m)) throw RangeError('눈사람 꾸미기');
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
    if(cursor===null) save(prefix+'recent',result.items);
    return result;
  } catch(e) {
    const cached=read(prefix+'recent');
    if(cursor!==null||!Array.isArray(cached)) throw e;
    return {items:cached,next:null,offline:true};
  }
}
export const lastSnow=()=>read(prefix+'last');
const pending=new Map();
try {
  for (const key of Object.keys(localStorage)) if(key.startsWith(queue)) {
    const item=read(key);
    if(item && key===queue+item.id && /^[a-f0-9]{32}$/.test(item.id) && Number.isInteger(item.n) && item.n>0 && item.n<1e7) {
      encode(item.style); pending.set(item.id,item);
    }
  }
} catch {}
export const waiting=()=>pending.size;
export function queueSnow(n,style) {
  encode(style);
  const id=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
  const item={id,n,style,t:snowNow()};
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
    if(!row || row.n!==item.n || row.s!==encode(item.style) || !Number.isSafeInteger(row.t)) throw Error('등록 대기');
    pending.delete(id);
    try { localStorage.removeItem(queue+id); } catch {}
    item.q=row.q; item.t=row.t;
    if(lastSnow()?.id===id) save(prefix+'last',item);
    return item;
  } finally { sending=false; }
}
