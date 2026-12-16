// Private greater-than for two cooperating clients, not anti-cheat. Compare the
// first differing bit: the black set marks 1 bits, white marks 0 bits. A shared
// (prefix, bit position) means black wins. Add the tie-break as the low bit.
// Both clients blind and permute independently, including on the return trip:
// neither the matching bit position nor the number of real entries is public.
// Fresh P-256 key per intersection and player. Never answer a second query.
const curve = {name:'ECDH',namedCurve:'P-256'};
const field = 0xffffffff00000001000000000000000000000000ffffffffffffffffffffffffn;
const b = 0x5ac635d8aa3a93e7b3ebbd55769886bc651d06b0cc53b0f63bce3c3e27d2604bn;
const encode = bytes => btoa(String.fromCharCode(...bytes));
const decode = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));

// ECDH returns x only. Either sign of y produces the same x on multiplication.
// Rebuild uncompressed keys for browsers without compressed point import.
function point(bytes) {
  let x=0n;
  for (const c of bytes) x=x*256n+BigInt(c);
  if (x>=field) return null;
  const rhs=(x*x*x-3n*x+b)%field;
  let y=1n;
  for(let e=(field+1n)/4n, v=rhs;e;e>>=1n,v=v*v%field) if(e&1n) y=y*v%field;
  if (y*y%field!==rhs) return null;
  const raw=new Uint8Array(65); raw[0]=4; raw.set(bytes,1);
  for(let k=64;k>32;k--,y>>=8n) raw[k]=Number(y&255n);
  return crypto.subtle.importKey('raw',raw,curve,false,[]);
}
const symbols=new Map();
async function symbol(label) {
  // Hash to independent points (not known multiples of a shared generator).
  for(let n=0;;n++) {
    const data=new TextEncoder().encode(`rabbit-point:v1:${label}:${n}`);
    const p=point(new Uint8Array(await crypto.subtle.digest('SHA-256',data)));
    if(p) return p;
  }
}
function entry(label) {
  if(!symbols.has(label)) symbols.set(label,symbol(label));
  return symbols.get(label);
}
function shuffle(values) {
  const byte=new Uint8Array(1);
  for(let i=values.length;i>1;i--) {
    do { crypto.getRandomValues(byte); } while(byte[0]>=256-256%i);
    const j=byte[0]%i;
    [values[j],values[i-1]]=[values[i-1],values[j]];
  }
  return values;
}
async function blind(key,points) {
  return shuffle(await Promise.all(points.map(async p=>{
    const pub=await p;
    if(!pub) throw Error('Invalid comparison point');
    return encode(new Uint8Array(await crypto.subtle.deriveBits({name:'ECDH',public:pub},key,256)));
  })));
}
export function validSet(s) {
  return Array.isArray(s) && s.length===3 && Array.from(s).every(row=>Array.isArray(row) && row.length===5 &&
    Array.from(row).every(x=>typeof x==='string' && /^[A-Za-z0-9+/]{43}=$/.test(x)) && new Set(row).size===5);
}
export async function seal(bids,me,selector) {
  const keys=await Promise.all(bids.map(async()=> (await crypto.subtle.generateKey(curve,false,['deriveBits'])).privateKey));
  const offer=await Promise.all(bids.map((bid,k)=>{
    const score=2*bid+Number(me!==selector);
    return blind(keys[k],[0,1,2,3,4].map(i=>entry(((score>>i)&1)===(2-me)
      ? `${i}:${score>>(i+1)}` : `pad:${me}:${i}`)));
  }));
  let used=false;
  return {offer,async reply(peer) {
    if(used || !validSet(peer)) throw Error('Invalid comparison offer');
    used=true;
    return Promise.all(peer.map((row,k)=>blind(keys[k],row.map(x=>point(decode(x))))));
  }};
}
export function colors(a,b) {
  return a.map((row,k)=>row.some(x=>b[k].includes(x)) ? 1 : 2);
}
