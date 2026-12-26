import { byId } from './schools.js';

// 공개 웹 앱 식별자. 쓰기 권한은 별도의 익명 인증과 database.rules.json으로 확인한다.
const webKey = 'AIzaSyDjLO9wQNi1QLJHCabvAYgnJU0hAr5mbDE';
const trial = ['localhost','127.0.0.1'].includes(globalThis.location?.hostname);
const base = 'https://ace-rabbit-schools-default-rtdb.asia-southeast1.firebasedatabase.app/' + (trial ? 'trial' : 'v1');
const ttl = 300_000, cacheKey = 'ace-school-board-1';
export const school = { id: 0, public: false };
export function setSchool(id, share) {
  school.id = byId.has(id) ? id : 0;
  school.public = !!school.id && share === true;
}
export const matchId = () => crypto.randomUUID();
export function standings(scores) {
  const rows = [];
  for (const [key, wins] of Object.entries(scores || {})) {
    const id = Number(key.slice(1));
    if (key === 's' + id && byId.has(id) && Number.isSafeInteger(wins) && wins > 0) rows.push({id, wins});
  }
  rows.sort((a,b) => b.wins - a.wins || a.id - b.id);
  rows.forEach((row,i) => { row.rank = i && row.wins === rows[i-1].wins ? rows[i-1].rank : i+1; });
  return rows;
}
function readStore(key) { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } }
function store(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} }
let cached, reading, retryAfter = 0;
export async function loadRanking() {
  const saved = readStore(cacheKey);
  if (saved?.at > (cached?.at || 0) && saved.at <= Date.now()) cached = saved;
  const view = stale => ({ at:cached.at, rows:standings(cached.scores), stale });
  if (cached && Date.now() - cached.at < ttl) return view(false);
  if (reading) return reading;
  if (retryAfter > Date.now()) {
    if (cached) return view(true);
    throw Error('순위 일시 중단');
  }
  reading = (async () => {
    try {
      const r = await fetch(`${base}/wins.json`, {cache:'no-store',signal:AbortSignal.timeout(5000)});
      if (!r.ok) throw Error('학교 순위 조회 실패');
      const scores = await r.json();
      cached = {at:Date.now(), scores};
      store(cacheKey,cached);
      return view(false);
    } catch (e) {
      retryAfter = Date.now()+60_000;
      if (cached) return view(true);
      throw e;
    }
  })();
  try { return await reading; } finally { reading = null; }
}

// 대항전 매칭 또는 눈사람 등록 때만 익명 인증. 토큰은 메모리에서만 사용한다.
export const databaseURL = base;
export async function snowSession() {
  if (!await authenticate()) throw Error('눈사람 등록 인증 실패');
  return {uid:session.uid, token:session.token};
}
let session, signing, authRetry = 0;
export async function prepareRank() {
  return school.public ? authenticate() : '';
}
async function authenticate() {
  if (Date.now() < authRetry) return '';
  if (session?.until > Date.now()) return session.uid;
  if (signing) return signing;
  signing = (async () => {
    try {
      const renew = !!session;
      const url = renew ? 'https://securetoken.googleapis.com/v1/token' : 'https://identitytoolkit.googleapis.com/v1/accounts:signUp';
      const body = renew ? new URLSearchParams({grant_type:'refresh_token',refresh_token:session.refresh}) : JSON.stringify({returnSecureToken:true});
      const r = await fetch(`${url}?key=${webKey}`, { method:'POST', body, signal:AbortSignal.timeout(5000),
        headers:renew ? {} : {'Content-Type':'application/json'} });
      if (!r.ok) throw Error('인증 실패');
      const a = await r.json();
      session = {uid:a.localId || a.user_id, token:a.idToken || a.id_token, refresh:a.refreshToken || a.refresh_token,
        until: Date.now() + 1000 * (Number(a.expiresIn || a.expires_in) - 120)};
      return session.uid;
    } catch { authRetry = Date.now()+60_000; return ''; }
  })();
  try { return await signing; } finally { signing = null; }
}

// 한 브라우저에서 같은 상대와의 반복 경기와 재전송을 제한한다. 기기 간 신원 인증은 아니다.
const pairKey = 'ace-pairs-v1';
let recent;
function reserve(op, match) {
  const day = Math.floor((Date.now()+9*3600000)/86400000);
  const saved = readStore(pairKey) || recent;
  recent = saved?.day === day && Array.isArray(saved.matches) ? saved : {day,matches:[]};
  if (recent.matches.some(x => x[1] === match) || recent.matches.filter(x => x[0] === op).length >= 3) return false;
  recent.matches.push([op,match]);
  store(pairKey, recent);
  return true;
}
const hex = buf => [...new Uint8Array(buf)].map(n => n.toString(16).padStart(2,'0')).join('');
async function hash(value) { return hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))); }
export async function reportWin({match, kind, me, op, mySchool, opSchool, win, reason}) {
  try {
    if (kind === 'kingdom' && !['area','capture'].includes(reason)) return false;
    if (kind === 'baduk' && reason !== 'score') return false;
    if (kind === 'chess' && reason !== 'mate') return false;
    if (kind === 'baseball' && reason !== 'homerun') return false;
    if (typeof win !== 'boolean' || me === op || !school.public || school.id !== mySchool || mySchool === opSchool ||
        !byId.has(opSchool) || !['omok','point','gugu','rps','memory','carrot','chess','baduk','kingdom','baseball'].includes(kind) || !/^[a-f0-9-]{36}$/.test(match) ||
        !/^[a-zA-Z0-9]{20,40}$/.test(op) || me !== session?.uid || me !== await prepareRank()) return false;
    const winner = win ? me : op, other = win ? op : me;
    const s = 's'+(win ? mySchool : opSchool), o = 's'+(win ? opSchool : mySchool);
    const m = await hash([match,kind,winner,other,s,o].join(':'));
    if (!reserve(await hash(op),match)) return false;
    const t = {'.sv':'timestamp'};
    // 상대 기기가 먼저 확인권을 발급하고 승자는 이를 소비하면서 승수만 원자적으로 +1.
    const ticket = `tickets/${winner}`;
    const patch = win ? {[ticket]:{m,t,done:true}, ['wins/'+s]:{'.sv':{increment:1}}} : {[ticket]:{m,t,s,o,by:me}};
    const submit = () => fetch(`${base}.json?print=silent&auth=${encodeURIComponent(session.token)}`, {
      method:'PATCH', body:JSON.stringify(patch), signal:AbortSignal.timeout(6000), keepalive:true, referrerPolicy:'no-referrer'
    });
    if (win) await new Promise(resolve => setTimeout(resolve,700));
    let r = await submit();
    if (win && (r.status === 401 || r.status === 403)) {
      // 도착 순서가 바뀐 경우 한 번만 재시도한다.
      await new Promise(resolve => setTimeout(resolve,1800));
      r = await submit();
    }
    return r.ok;
  } catch { return false; }
}
