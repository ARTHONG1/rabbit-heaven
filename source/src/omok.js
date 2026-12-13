import { art, HANDS } from './game-art.js';
import { memoryBadge } from './memory-art.js';
// 오목 배틀: 가까운 토끼에게 신청(E) → 상대가 수락해야 시작, 거절·시간 초과·취소면 끝
// 메시지는 개인 수신함으로 짧은 JSON. 수마다 전체 수 목록을 보내고 3초마다 다시 보내 유실을 복구
import { P, CAM } from './player.js';
import { REMOTE, MAXR, sendDirect, onDirect, netOnline } from './net.js';
import { NICK, nickText } from './names.js';
import { fate } from './fate.js';
import { school, prepareRank, reportWin, matchId } from './ranking.js';
import { guguBattle } from './gugu.js';
import { PointGame, SIZE as N } from './point-game.js';
import { pointCSS, pointClock, pointPanel, drawPoints } from './point-ui.js';
const KINDS = { omok: '오목', gugu: '19단', rps: '가위바위보', point: '포인트 오목' };
const RULES = { omok: '다섯 돌 잇기', gugu: '100초 곱셈', rps: '3판 2선승', point: '비밀 점수 대결' };
const RPS = ['바위', '가위', '보']; // 메시지의 손 번호와 같은 순서
const NEAR = 4.5, ASK_SEC = 20, GONE_SEC = 15;
let S = null;          // 진행 중인 상태 {g, op, opNick, me(1흑/2백), phase:'asking'|'asked'|'play'|'over', moves[], t0, seen}
let el = {}, lastHb = 0, lastNear = 0;
const now = () => performance.now();
const name = (n) => nickText(n) || '친구 토끼';

const blocked = () => P.lock2 || P.out || P.help || P.travel || P.choosing || CAM.free;

const CSS = `
#ok .card{--gold:#ffda75;--mint:#80f4d1;--ink:#201b3e;--gap:clamp(12px,2.2vmin,22px);
  display:grid;grid-template-columns:minmax(0,1fr);gap:var(--gap);align-items:center;text-align:center;
  color:#fff9ec;word-break:keep-all;overflow-wrap:anywhere;font-weight:700;line-height:1.4}
#ok #ok-c[hidden],#ok .card :is(#ok-b,#ok-p,#ok-extra):empty{display:none}
#ok header{display:grid;gap:6px;justify-items:center}
#ok .tag{font-size:clamp(15px,2.4vmin,19px);font-weight:850;color:var(--mint);letter-spacing:.025em}
#ok .tag:not(.match)::before,#ok .tag:not(.match)::after{content:'✦';color:var(--gold);margin:0 .6em}
#ok #ok-h{margin:0;font-size:clamp(24px,5vmin,40px);font-weight:950;letter-spacing:-.045em;line-height:1.24;text-shadow:0 3px 0 #201b3e99;outline:none}
#ok #ok-p,#ok #ok-extra{font-size:clamp(15px,2.4vmin,20px);margin:0;white-space:pre-line;color:#eeeaff}
#ok #ok-extra{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;justify-items:center}
#ok .rule{font-size:clamp(14px,2.1vmin,17px);color:#e1dcff}
#ok .rule b,#ok .score b{color:var(--gold)}
#ok #ok-b{display:flex;align-items:center;justify-content:center;gap:12px;flex-wrap:wrap;min-width:0}
#ok .card button{margin:0;min-height:46px;font-size:clamp(17px,2.6vmin,22px);font-weight:900;line-height:1.2;cursor:pointer}
#ok .card button:not(.tile){border-radius:999px;padding:10px clamp(24px,5vw,42px);min-width:min(116px,42%)}
#ok .card button.mint{background:var(--mint);border:2px solid #cafff1;color:var(--ink);box-shadow:0 5px #339b99,0 7px 0 #201b3e}
#ok .choices{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:clamp(8px,2vmin,18px);width:100%;padding-bottom:6px}
#ok .card .tile{min-width:0;padding:clamp(10px,2.3vmin,24px) 1px;display:grid;gap:5px;justify-items:center;align-content:center;
  border-radius:clamp(16px,3vmin,27px);border:2px solid #fffcf4;color:var(--ink);font-size:clamp(16px,4.5vw,25px);letter-spacing:-.04em;
  background:radial-gradient(ellipse at 50% 32%,#ffffff91,transparent 58%),linear-gradient(#fff4,transparent),var(--tile);
  box-shadow:inset 0 -4px #46265113,0 6px var(--base),0 9px 0 #201b3e;transition:transform .15s,filter .15s}
#ok .tile:first-child{--tile:#ffbd9c;--base:#cb7185}
#ok .tile:nth-child(2){--tile:var(--mint);--base:#4997a3}
#ok .tile:nth-child(3){--tile:var(--gold);--base:#d98a4e}
#ok .tile small{font-size:clamp(12px,2vmin,16px);font-weight:750;color:#453454}
#ok svg{width:clamp(64px,13vmin,108px);display:block;filter:drop-shadow(0 4px 0 #24184e35)}
#ok .tile svg{width:min(92%,clamp(72px,16vmin,138px))}
#ok .tile:disabled{cursor:default}
#ok .tile:disabled:not(.selected){filter:saturate(.3);opacity:.58}
#ok .card .solos{display:grid;grid-template-columns:1fr 1fr;gap:10px;width:100%;margin-bottom:3px}
#ok .card .solos button{display:flex;justify-content:center;align-items:center;gap:6px}
#ok .card .solos svg{width:clamp(28px,5vmin,42px);flex:none}
#ok .card .solos .memory{background:#ffcfac;color:var(--ink);border:2px solid #ffecd4;box-shadow:0 5px #c16d83,0 7px #201b3e}
@media(max-width:475px){#ok .solos span{display:grid;gap:2px}#ok .solos small{font-size:12px}}
@media(max-height:430px) and (min-width:560px){#ok .card .solos{width:auto;flex:1}#ok .card .solos svg{display:none}}
#ok .card .tile.selected{outline:3px solid var(--mint);outline-offset:3px}
#ok .card :is(button,canvas):focus-visible{outline:3px solid white;outline-offset:5px}
@media (hover:hover) and (prefers-reduced-motion:no-preference){
  #ok .card .tile:hover:enabled{transform:translateY(-4px);filter:brightness(1.08)}
  #ok .card .tile:hover:enabled svg{transform:rotate(-6deg)}}
#ok .card button:enabled:active{transform:translateY(3px)}
#ok .score{display:flex;align-items:center;justify-content:center;gap:.6em;background:#18123f88;border-radius:18px;padding:4px 16px;font-size:clamp(15px,2.4vmin,18px)}
#ok .score b{font-size:1.6em;font-variant-numeric:tabular-nums}
#ok .history{display:flex;gap:.45em;align-items:center;justify-content:center;font-size:clamp(13px,2.1vmin,17px);color:#eeeaff}
#ok .history svg{width:2em}
#ok .history b{color:var(--mint)}
#ok .rounds{display:flex;gap:6px;max-width:100%;overflow:auto;padding:3px}
#ok .rounds span{flex:none;font-size:14px;background:#18123f88;border-radius:10px;padding:4px 9px}
#ok .timer{display:flex;align-items:center;justify-content:center;gap:.7em;width:min(100%,320px);color:var(--gold);font-variant-numeric:tabular-nums}
#ok .timer i{flex:1;height:9px;background:#18123faa;border-radius:10px;overflow:hidden}
#ok .timer i::before{content:'';display:block;width:var(--left,100%);height:100%;border-radius:10px;background:linear-gradient(90deg,var(--mint),var(--gold));transition:width .4s}
#ok .board{padding:clamp(14px,2.3vmin,26px);gap:14px;justify-items:center}
#ok .board #ok-h{font-size:clamp(22px,4vmin,34px)}
#ok .board #ok-p{font-size:clamp(14px,2.1vmin,18px)}
#ok .players{display:flex;align-items:center;justify-content:center;gap:.7em;font-size:clamp(13px,2.1vmin,18px)}
#ok .players span{display:flex;align-items:center;gap:.35em}
#ok .players i{flex:none;width:1em;height:1em;border-radius:50%;border:1px solid #c3bcff;background:radial-gradient(at 30% 25%,#656080,#09051d 72%)}
#ok .players i.white{background:radial-gradient(at 30% 25%,white,#dcdbea 72%)}
#ok #ok-c{display:block;width:min(100%,max(220px,100dvh - 288px));height:auto;aspect-ratio:1;border:0;padding:0;margin:0;touch-action:manipulation;
  border-radius:2.5%;box-shadow:0 0 0 3px #ffeca9,0 5px 0 3px #a45e49,0 10px 14px #160c4988;cursor:default}
#ok #ok-c[data-active=true]{cursor:crosshair}
@media(min-width:560px) and (min-aspect-ratio:6/5){
  #ok .card.board{--side:min(680px,100dvh - 68px,96vw - 266px);width:min(96vw,calc(var(--side) + 364px));
    grid-template-columns:var(--side) minmax(0,1fr);grid-template-rows:1fr auto auto 1fr;column-gap:clamp(16px,3vmin,32px)}
  #ok .board #ok-c{grid-area:1/1/5/2;width:100%}
  #ok .board header{grid-area:2/2;gap:12px}
  #ok .board #ok-b{grid-area:3/2}
  #ok .board .players{flex-direction:column;gap:.25em}
}
@media(max-height:500px){
  #ok .card:not(.board){gap:8px;padding:10px 16px 14px}
  #ok header{gap:2px}
  #ok .card #ok-h{font-size:23px}
  #ok #ok-p,#ok #ok-extra,#ok .tag{font-size:14px}
  #ok .card .tile{padding:5px 1px;font-size:18px;gap:2px}
  #ok .tile svg,#ok svg{width:min(16vh,78px)}
  #ok .card button{min-height:40px}
  #ok .score{padding:2px 14px}
  #ok .choices{padding-bottom:4px}
  #ok .timer{width:200px}
  #ok #ok-extra{gap:4px}
}
`;

function ui() {
  const st = document.createElement('style'); st.textContent = CSS + pointCSS; document.head.appendChild(st);
  el.near = document.createElement('button'); el.near.id = 'ok-near'; el.near.style.display = 'none';
  el.near.onclick = openGames; document.body.appendChild(el.near);
  el.wrap = document.createElement('div'); el.wrap.id = 'ok';
  el.wrap.setAttribute('aria-describedby', 'ok-h ok-p');
  el.wrap.innerHTML = `<div class="card">
    <header><div class="tag"></div><h3 id="ok-h" tabindex="-1"></h3><p id="ok-p" aria-live="polite"></p></header>
    <canvas id="ok-c" tabindex="0" role="button" aria-describedby="ok-p"></canvas>
    <div id="ok-extra"></div><div id="ok-b"></div></div>`;
  document.body.appendChild(el.wrap);
  el.card = el.wrap.querySelector('.card'); el.tag = el.wrap.querySelector('.tag');
  for (const key of ['h','p','c','extra','b']) el[key] = el.wrap.querySelector('#ok-' + key);
  el.wrap.onkeydown = (e) => {
    e.stopPropagation(); // 게임 단축키와 방향키·공백 입력이 겹치지 않게
    if (e.key === 'Escape') escapeDuel();
  };
  el.c.onclick = (e) => {
    const rect = el.c.getBoundingClientRect();
    const x = Math.floor((e.clientX - rect.left) * N / rect.width);
    const y = Math.floor((e.clientY - rect.top) * N / rect.height);
    if (x >= 0 && x < N && y >= 0 && y < N) { cursor = y * N + x; place(cursor); }
  };
  el.c.onkeydown = moveCursor;
  el.c.onfocus = el.c.onblur = draw;
  new ResizeObserver(draw).observe(el.c);
}
function button(title, fn, style = '', parent = el.b) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = style; b.textContent = title; b.onclick = fn;
  parent.appendChild(b); return b;
}
function choices(hands) {
  const row = document.createElement('div'); row.className = hands ? 'choices' : 'choices games'; el.b.appendChild(row);
  const keys = hands ? HANDS : Object.keys(KINDS);
  keys.forEach((key, i) => {
    const title = hands ? RPS[i] : KINDS[key];
    const b = button(title, () => hands ? hand(i) : pick(key), 'tile', row);
    b.setAttribute('aria-label', title);
    b.innerHTML = art(key === 'rps' ? 'scissors' : key) + `<span>${title}</span>` + (hands ? '' : `<small>${RULES[key]}</small>`);
    if (hands && S.myHand >= 0) { b.disabled = true; b.classList.toggle('selected', S.myHand === i); }
  });
}
function show(on) {
  el.wrap.style.display = on ? 'grid' : 'none'; P.lock = !!on || !!P.out;
  if (on) el.near.style.display = 'none';
}
function escapeDuel() {
  if (!S || S.phase === 'play') return;
  if (S.phase === 'asked') answer(false); else close();
}

// ── 신청·수락 ──
function nearby(preferred) {
  if (!netOnline()) return null;
  let best = NEAR * NEAR, friend = null;
  for (let i = 0; i < MAXR; i++) {
    const r = REMOTE[i]; if (!r.alive) continue;
    const d = (r.x - P.x) ** 2 + (r.z - P.z) ** 2;
    if (r.id === preferred && d < NEAR * NEAR) return r;
    if (d < best) { best = d; friend = r; }
  }
  return friend;
}
function updateOpponent(r) {
  S.op = r?.id; S.opNick = r?.nick;
  el.p.textContent = r ? `${name(r.nick)}와 대결할 게임을 골라요!` : '친구와 대결하려면 다른 토끼 가까이 가세요.';
  for (const b of el.b.querySelectorAll('.tile')) b.disabled = !r;
}
export function duelGuide() {
  if (!S || S.phase === 'pick') return '';
  return S.phase === 'play' && S.kind !== 'gugu' ? S.kind : 'busy';
}
function openGames() {
  if (S || blocked()) return;
  S = { phase: 'pick', moves: [] };
  render();
}
// 신청 때 공개 학교 번호를 복사한다. 중계에서 학교 외에 교환하는 순위 정보는 익명 UID와 대결 번호뿐이다.
const validId = v => typeof v === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(v);
function schoolMatch(r, offer) {
  const mySchool = school.public ? school.id : 0, opSchool = r?.school;
  if (!Number.isSafeInteger(mySchool) || mySchool <= 0 || !Number.isSafeInteger(opSchool) || opSchool <= 0) return null;
  if (mySchool === opSchool) { S.sameSchool = true; return null; }
  if (offer && (offer.mySchool !== opSchool || offer.opSchool !== mySchool || !validId(offer.match) || !validId(offer.uid))) return null;
  return { mySchool, opSchool, match: offer?.match, op: offer?.uid };
}
function matchLabel() {
  if (S.sameSchool) return '같은 학교 친선전';
  if (!S.rank) return '친선전';
  return S.rank.me && S.rank.op ? '학교 대항전' : '학교 대항전 준비 중';
}
async function rankSignal(s) {
  const rank = s.rank;
  let timer;
  try {
    // 인증이 지연되거나 실패해도 친선전으로 계속한다.
    const wait = Math.min(3000, ASK_SEC * 1000 - (now() - s.t0) - 500);
    const timeout = new Promise(resolve => { timer = setTimeout(resolve, wait, ''); });
    const uid = await Promise.race([prepareRank(), timeout]);
    if (S === s && s.rank === rank && validId(uid) && uid !== rank.op && school.public && school.id === rank.mySchool) {
      rank.match ??= matchId();
      if (validId(rank.match)) {
        rank.me = uid;
        const { match, mySchool, opSchool } = rank;
        return s.me === 1 ? { match, uid, mySchool, opSchool } : { match, uid };
      }
    }
  } catch { /* 친선전 */ } finally { clearTimeout(timer); }
  s.rank = null;
}
async function pick(kind) {
  if (!S || S.phase !== 'pick' || blocked()) return;
  // 고르는 사이 친구가 떠났다면 다른 토끼에게 대신 신청하지 않는다.
  const r = nearby(S.op);
  if (!r || r.id !== S.op) return updateOpponent(r);
  S.g = (Math.random() * 1e9) | 0; S.me = 1; S.seen = S.t0 = now();
  S.kind = kind; S.phase = 'asking';
  const s = S;
  s.rank = schoolMatch(r);
  render();
  let signal;
  if (s.rank) {
    signal = await rankSignal(s);
    if (S !== s || s.phase !== 'asking') return;
    if (blocked()) { close(); return; }
    s.t0 = now(); // 상대가 신청을 받은 뒤 20초를 온전히 쓸 수 있게 한다.
    el.tag.textContent = inviteTag();
  }
  sendDirect(s.op, { t: 'ask', g: s.g, nick: NICK.code, kind, ...signal });
}
async function answer(ok) {
  if (!S || S.phase !== 'asked') return;
  if (ok && (blocked() || S.accepting)) return;
  const s = S;
  let signal;
  if (ok && s.rank) {
    s.accepting = true;
    signal = await rankSignal(s);
    if (S !== s || s.phase !== 'asked') return;
    if (blocked()) { close(); return; }
  }
  sendDirect(S.op, { t: 'ans', g: S.g, ok, ...signal });
  if (ok) { S.phase = 'play'; S.seen = now(); begin(); } else end('대결 신청을 거절했어요.');
}
function end(msg, title = '대결 종료') {
  if (!S) return;
  if (S.phase !== 'play') S.rank = null;
  S.phase = 'over'; S.title = title; S.msg = msg; render();
}
function close() {
  if (S && S.phase !== 'pick' && S.phase !== 'over') sendDirect(S.op, { t: 'quit', g: S.g });
  S = null; show(false);
}

// ── 대국 ──
const turn = () => (S.moves.length % 2 === 0 ? 1 : 2);
function winner(m) {
  const B = new Uint8Array(N * N); m.forEach((i, k) => (B[i] = (k % 2) + 1));
  const last = m[m.length - 1]; if (last === undefined) return 0;
  const c = B[last], x0 = last % N, y0 = (last / N) | 0;
  for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
    let n = 1;
    for (const s of [1, -1]) { let x = x0 + dx * s, y = y0 + dy * s; while (x >= 0 && y >= 0 && x < N && y < N && B[y * N + x] === c) { n++; x += dx * s; y += dy * s; } }
    if (n >= 5) return c;
  }
  return m.length >= N * N ? 3 : 0;
}
function place(i) {
  if (S?.point && S.phase === 'play' && !S.surrender && S.point.select(i)) return render();
  if (!S || S.kind !== 'omok' || S.phase !== 'play' || turn() !== S.me || i < 0 || i >= N * N || S.moves.includes(i)) return;
  S.moves.push(i); sendDirect(S.op, { t: 'mv', g: S.g, m: S.moves }); after();
}
function after() {
  const w = winner(S.moves);
  if (w === 3) end('빈자리가 없어요.', '비겼어요!');
  else if (w) completed(w === S.me);
  else render();
}

onDirect((m) => {
  // 대결 안내와 결과에도 상대가 보낸 문자열을 표시하지 않는다.
  if (!Number.isInteger(m.from) || !Number.isInteger(m.g)) return;
  if (m.t === 'ask') {
    if (typeof m.kind !== 'string' || !Number.isInteger(m.nick) || m.nick<0 || m.nick>=1e7 || !Object.hasOwn(KINDS,m.kind)) return;
    if ((S && S.phase !== 'over') || blocked()) { sendDirect(m.from, { t: 'ans', g: m.g, ok: false, busy: true }); return; } // 대국 중·19단 게임 중이면 자동 사양
    S = { g: m.g, op: m.from, opNick: m.nick, me: 2, phase: 'asked', kind: m.kind, moves: [], t0: now(), seen: now() };
    S.rank = schoolMatch(REMOTE.find(r => r.alive && r.id === m.from), m);
    render(); return;
  }
  if (!S || m.g !== S.g || m.from !== S.op) return;
  if (S.phase === 'play' && now() - S.seen > GONE_SEC * 1000) S.rank = null;
  S.seen = now();
  if (m.t === 'ans' && S.phase === 'asking') {
    if (m.ok && blocked()) { close(); return; }
    if (m.ok) {
      const rank = S.rank;
      if (rank?.me && m.match === rank.match && validId(m.uid) && m.uid !== rank.me) rank.op = m.uid;
      else S.rank = null;
      S.phase = 'play'; begin();
    }
    else end(m.busy ? `${name(S.opNick)}는 지금 대결할 수 없어요.` : `${name(S.opNick)}가 신청을 거절했어요.`);
  } else if (m.t === 'quit' && S.phase !== 'over') {
    end(S.phase === 'play' ? `${name(S.opNick)}가 나갔어요.` : '상대가 신청을 취소했어요.');
  } else if (S.point && m.t === 'pt' && S.phase === 'play') {
    receivePoint(m);
  } else if (S.point && m.t === 'resign' && S.phase === 'play') {
    result(true, '상대가 기권했어요.');
  } else if (m.t === 'sc' && S.kind === 'gugu' && S.phase === 'play' && Number.isSafeInteger(m.v) && m.v>=-1) { S.opScore = m.v; S.opAt = now(); judgeGugu();
  } else if (m.t === 'rp' && S.kind === 'rps' && S.phase === 'play') { if (m.r === S.round && Number.isInteger(m.h) && m.h>=0 && m.h<3) { S.opHand = m.h; judgeRps(); }
  } else if (S.kind === 'omok' && (m.t === 'mv' || m.t === 'hb') && S.phase === 'play' && Array.isArray(m.m)) {
    // 상대 목록이 내 목록을 이어 가고 한 수 더 많을 때만 반영
    const a = m.m, b = S.moves;
    if (Number.isInteger(a[a.length - 1]) && a.length === b.length + 1 && b.every((v, k) => v === a[k]) && a[a.length - 1] >= 0 && a[a.length - 1] < N * N && !b.includes(a[a.length - 1])) { S.moves = a.slice(); after(); }
  }
});


// 포인트 오목: 마지막 배분 전송이 유실되면 한 라운드 뒤에서도 복구한다.
function sendPoint(packet = S.point.packet()) {
  sendDirect(S.op, { t:'pt', g:S.g, ...packet });
}
function confirmPoint() {
  if (S?.phase === 'play' && S.point?.confirm(now())) { sendPoint(); render(); }
}
function resignPoint() {
  if (S?.phase !== 'play' || !S.surrender) return;
  sendDirect(S.op, { t:'resign', g:S.g });
  result(false, '기권했어요.');
}
function receivePoint(m) {
  const game = S.point;
  if (m.r === game.previous?.r && game.previous) {
    if (!m.replay) sendPoint({ ...game.previous, replay:true });
    return;
  }
  if (!game.receive(m,now())) return;
  if (game.previous?.r === m.r) {
    sendPoint({ ...game.previous, replay:true });
    S.surrender = false;
  } else sendPoint();
  if (game.outcome === 3) end(game.lines.length ? '둘 다 다섯 돌을 이었어요!' : '빈자리가 없어요.', '비겼어요!');
  else if (game.outcome) completed(game.outcome === S.me, game.outcome === S.me ? '다섯 돌을 이었어요!' : '상대가 다섯 돌을 이었어요.');
  else render();
}

// ── 승패 → 세계 이동 ──
// 두 쪽 모두 정상 승부만 보고한다. 기권·연결 종료의 세계 이동은 기존대로 처리한다.
function completed(win, extra) {
  if (S.rank?.me && S.rank.op && netOnline() && now() - S.seen <= GONE_SEC * 1000) {
    void reportWin({ ...S.rank, kind: S.kind, win });
  }
  result(win, extra);
}
function result(win, extra = '') {
  S.won = win;
  end([extra, fate(win)].filter(Boolean).join('\n'), win ? '이겼어요!' : '아쉽게 졌어요');
}
// ── 종목 시작 ──
function begin() {
  S.seen = now();
  cursor = (N * N - 1) / 2;
  if (S.kind === 'gugu') {
    S.myScore = null; S.opScore = null; show(false);
    const s = S;
    guguBattle(S.g, `19단 ${matchLabel()} · ${name(S.opNick)}`, (v) => {
      if (S !== s || s.phase !== 'play') return;
      S.myScore = v; sendDirect(S.op, { t: 'sc', g: S.g, v });
      if (v < 0) { end(fate(false), '기권했어요'); return; }
      render(); judgeGugu();
    });
    return;
  }
  if (S.kind === 'point') S.point = new PointGame(S.me, now());
  if (S.kind === 'rps') { S.round = 1; S.win = 0; S.lose = 0; S.myHand = -1; S.opHand = -1; S.log = []; }
  render();
}
function judgeGugu() {
  if (!S || S.kind !== 'gugu' || S.phase === 'over') return;
  if (S.opScore !== null && S.opScore < 0) { if (S.myScore === null) return; result(true, `${name(S.opNick)}가 기권했어요.`); return; }
  if (S.myScore === null || S.opScore === null) return;
  const t = `나 ${S.myScore}점 : ${S.opScore}점 ${name(S.opNick)}`;
  if (S.myScore === S.opScore) end(t, '비겼어요!'); else completed(S.myScore > S.opScore, t);
}
function hand(h) {
  if (!S || S.kind !== 'rps' || S.phase !== 'play' || S.myHand >= 0) return;
  S.myHand = h; sendDirect(S.op, { t: 'rp', g: S.g, r: S.round, h }); judgeRps();
}
function judgeRps() {
  if (S.myHand < 0) return;
  if (S.opHand < 0) return render();
  const d = (S.myHand - S.opHand + 3) % 3; // 0 무, 1 짐(✊<🖐…), 2 이김
  const r = d === 0 ? '무' : d === 2 ? '승' : '패';
  if (d === 2) S.win++; else if (d === 1) S.lose++;
  S.log.push({ round: S.round, me: S.myHand, op: S.opHand, result: r });
  S.round++; S.myHand = -1; S.opHand = -1;
  if (S.win >= 2 || S.lose >= 2) completed(S.win > S.lose); else render();
}

// ── 대결 화면 ──
const stakes = `<div class="rule">이기면 한 단계 위로! 천국도라면 그대로!<br>지면 한 단계 아래로!<br><b>유배지에서 지면 게임 아웃</b></div>`;
function countdown(t) {
  const left = Math.min(ASK_SEC, Math.max(0, Math.ceil(ASK_SEC - (t - S.t0) / 1000)));
  if (S.left === left) return;
  S.left = left;
  el.timer.style.setProperty('--left', left * 100 / ASK_SEC + '%');
  el.timer.lastElementChild.textContent = left + '초';
}
const inviteTag = () => `${KINDS[S.kind]} · ${RULES[S.kind]} · ${matchLabel()}`;
function invite(op) {
  const incoming = S.phase === 'asked';
  el.tag.textContent = inviteTag();
  el.h.textContent = incoming ? '대결 신청이 왔어요!' : '대결을 신청했어요';
  el.p.textContent = incoming ? `${op}와 한판 할까요?` : `${op}의 답을 기다리고 있어요.`;
  el.extra.innerHTML = art(S.kind === 'rps' ? 'scissors' : S.kind) + stakes +
    '<div class="timer"><i aria-hidden="true"></i><span></span></div>';
  el.timer = el.extra.querySelector('.timer'); countdown(now());
  if (incoming) {
    button('수락', () => answer(true), 'y');
    button('거절', () => answer(false));
  } else button('취소', close, 'mint');
}
function rpsScore(op) {
  const last = S.log.at(-1);
  const score = `<div class="score">나 <b>${S.win} : ${S.lose}</b> ${op}</div>`;
  el.extra.innerHTML = score + (last ? `<div class="history">${last.round}판 · 나 ${art(HANDS[last.me])}${RPS[last.me]}
    : 상대 ${art(HANDS[last.op])}${RPS[last.op]} <b>${last.result}</b></div>` : '');
  if (S.phase === 'over' && S.log.length > 1) {
    const rounds = document.createElement('div'); rounds.className = 'rounds';
    for (const r of S.log) {
      const item = document.createElement('span');
      item.textContent = `${r.round}판 ${RPS[r.me]} : ${RPS[r.op]} · ${r.result}`;
      rounds.appendChild(item);
    }
    el.extra.appendChild(rounds);
  }
}
function players(op) {
  const stone = (black) => `<i class="${black ? '' : 'white'}" role="img" aria-label="${black ? '흑돌' : '백돌'}"></i>`;
  el.tag.innerHTML = `<div class="players"><span>${stone(S.me === 1)}나 · ${name(NICK.code)}</span>VS<span>${stone(S.me === 2)}${op}</span></div>`;
}
function render() {
  if (!S) return show(false);
  show(true);
  const op = name(S.opNick), playing = S.phase === 'play';
  const board = !!S.point || S.kind === 'omok' && (playing || (S.phase === 'over' && S.moves.length > 0));
  const hadBoardFocus = document.activeElement === el.c;
  el.card.classList.toggle('board', board);
  el.card.classList.toggle('point', !!S.point);
  el.tag.classList.toggle('match', board && playing);
  el.c.hidden = !board;
  el.b.replaceChildren(); el.extra.replaceChildren();
  if (S.phase === 'pick') {
    el.tag.textContent = '게임하기';
    el.h.textContent = '어떤 게임을 할까요?';
    choices(false);
    updateOpponent(nearby());
    const solos = document.createElement('div'); solos.className = 'solos'; el.b.append(solos);
    for (const [title, icon, style, launch] of [['19단',art('gugu'),'mint',el.solo],['동물 메모리',memoryBadge,'memory',el.memory]]) {
      const b = button(title, () => { close(); launch(); }, style, solos);
      b.innerHTML = `${icon}<span><small>혼자 하기</small> ${title}</span>`;
    }
    button('게임 도감', null).dataset.guide = '';
    button('닫기', close);
  } else if (S.phase === 'asking' || S.phase === 'asked') {
    invite(op);
  } else if (playing && S.point) {
    pointPanel(el,S,button,confirmPoint,resignPoint,render);
  } else if (playing && S.kind === 'gugu') {
    el.tag.textContent = '19단 대결';
    el.h.textContent = `내 점수 ${S.myScore}점`;
    el.p.textContent = `${op}가 끝내길 기다리고 있어요.`;
    el.extra.innerHTML = art('gugu');
  } else if (playing && S.kind === 'rps') {
    el.tag.textContent = `${S.round}판 · 3판 2선승`;
    el.h.textContent = '가위바위보';
    el.p.textContent = S.myHand < 0 ? '낼 손을 골라 주세요!' : `${RPS[S.myHand]} 선택! 상대를 기다리고 있어요.`;
    rpsScore(op); choices(true);
    button('규칙', null).dataset.guide = '';
  } else if (playing) {
    players(op);
    el.h.textContent = turn() === S.me ? '내 차례예요!' : '상대 차례예요';
    el.p.textContent = turn() === S.me ? '빈 교차점을 눌러 돌을 놓으세요.' : '돌 다섯 개를 먼저 이으면 승리!';
    button('규칙', null).dataset.guide = '';
    button('기권', () => { sendDirect(S.op, { t: 'quit', g: S.g }); end('기권했어요.'); });
  } else {
    el.tag.textContent = `${KINDS[S.kind]} ${matchLabel()} · ${op}`;
    el.h.textContent = S.title;
    el.p.textContent = S.msg;
    if (S.log) rpsScore(op);
    else if (!board) el.extra.innerHTML = art(S.won ? 'cup' : S.kind === 'rps' ? 'scissors' : S.kind);
    button('닫기', close, 'y');
  }
  if (playing) el.tag.prepend(matchLabel() + (S.kind === 'omok' ? '' : ' · '));
  if (board) draw();
  if (!(hadBoardFocus && board && playing)) el.h.focus({ preventScroll: true });
}

// ── 오목판: 화면 크기는 CSS, 그리기 해상도와 입력은 실제 캔버스 영역 기준 ──
let cursor = (N * N - 1) / 2;
function moveCursor(e) {
  const x = cursor % N, y = Math.floor(cursor / N);
  switch (e.key) {
    case 'ArrowLeft': if (x > 0) cursor--; break;
    case 'ArrowRight': if (x < N - 1) cursor++; break;
    case 'ArrowUp': if (y > 0) cursor -= N; break;
    case 'ArrowDown': if (y < N - 1) cursor += N; break;
    case 'Enter': case ' ': if (!e.repeat) place(cursor); break;
    default: return;
  }
  e.preventDefault(); draw();
}
function draw() {
  if (!S || (!S.point && S.kind !== 'omok') || el.c.hidden) return;
  if (!el.c.clientWidth) return;
  const game = S.point;
  const active = S.phase === 'play' && (game ? game.picking && !S.surrender : turn() === S.me);
  el.c.dataset.active = String(active);
  const at = game ? game.board[cursor] - 1 : S.moves.indexOf(cursor);
  const position = `${Math.floor(cursor / N) + 1}행 ${cursor % N + 1}열, ${at < 0 ? '빈자리' : at % 2 ? '백돌' : '흑돌'}`;
  el.c.setAttribute('aria-label', `오목판 ${N}×${N}. ${position}. 방향키로 이동, 엔터로 ${game ? '후보 선택' : '돌 놓기'}`);
  el.c.setAttribute('aria-disabled', String(!active));
  const dpr = Math.min(3, devicePixelRatio || 1), size = Math.round(el.c.clientWidth * dpr);
  if (el.c.width !== size || el.c.height !== size) el.c.width = el.c.height = size;
  const g = el.c.getContext('2d'), s = size / N;
  const wood = g.createLinearGradient(0, 0, size * .3, size);
  wood.addColorStop(0, '#ffe4a2'); wood.addColorStop(.5, '#f8c979'); wood.addColorStop(1, '#e9a456');
  g.fillStyle = wood; g.fillRect(0, 0, size, size);
  g.strokeStyle = '#875034'; g.lineWidth = Math.max(1, s * .032);
  g.beginPath();
  for (let k = 0; k < N; k++) {
    const o = s * (k + .5);
    g.moveTo(s / 2, o); g.lineTo(size - s / 2, o); g.moveTo(o, s / 2); g.lineTo(o, size - s / 2);
  }
  g.stroke();
  const circle = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); };
  g.fillStyle = '#693821';
  for (const [x, y] of [[3,3],[11,3],[7,7],[3,11],[11,11]]) {
    circle(s * (x + .5), s * (y + .5), s * .1); g.fill();
  }
  const stones = game ? Array.from(game.board.keys()).filter(i => game.board[i]) : S.moves;
  stones.forEach((i, k) => {
    const x = s * (i % N + .5), y = s * (Math.floor(i / N) + .5), white = game ? game.board[i] === 2 : k % 2;
    const stone = g.createRadialGradient(x - s * .15, y - s * .2, 0, x, y, s * .44);
    stone.addColorStop(0, white ? '#fff' : '#837f95'); stone.addColorStop(.45, white ? '#fffef6' : '#312d48');
    stone.addColorStop(1, white ? '#c9c5dc' : '#0b081d');
    g.fillStyle = '#65321f80'; circle(x, y + .055 * s, s * .45); g.fill();
    g.fillStyle = stone; circle(x, y, s * .44); g.fill();
    if (game ? game.last.includes(i) : k === S.moves.length - 1) {
      g.strokeStyle = white ? '#d63450' : '#80f4d1'; g.lineWidth = .09 * s;
      circle(x, y, s * .19); g.stroke();
    }
  });
  if (game) drawPoints(g,s,game,S.phase === 'play');
  if (el.c.matches(':focus-visible')) {
    g.strokeStyle = '#5b2cc0'; g.lineWidth = .08 * s;
    g.strokeRect((cursor % N + .06) * s, (Math.floor(cursor / N) + .06) * s, s * .88, s * .88);
  }
}

// 매 프레임: 가까운 토끼 찾기(0.25초마다), 신청 시간 초과, 상대 연결 확인
export function omokUpdate(t) {
  if (S) {
    if (S.rank && (!netOnline() || (S.phase === 'play' && t - S.seen > GONE_SEC * 1000))) S.rank = null;
    if (S.phase === 'asking' || S.phase === 'asked') countdown(t);
    if (S.phase === 'asking' && t - S.t0 > ASK_SEC * 1000) { sendDirect(S.op, { t: 'quit', g: S.g }); end(`${name(S.opNick)}가 대답하지 않았어요. 대결이 취소됐어요.`); }
    if (S.phase === 'asked' && t - S.t0 > ASK_SEC * 1000) end('시간이 지나 신청이 취소됐어요.');
    if (S.phase === 'play') {
      if (t - lastHb > 3000) {
        lastHb = t;
        if (S.point) sendPoint();
        else sendDirect(S.op, S.kind === 'omok' ? { t: 'hb', g: S.g, m: S.moves } : S.kind === 'gugu' && S.myScore !== null ? { t: 'sc', g: S.g, v: S.myScore } : S.kind === 'rps' && S.myHand >= 0 ? { t: 'rp', g: S.g, r: S.round, h: S.myHand } : { t: 'hb', g: S.g });
      }
      if (t - S.seen > GONE_SEC * 1000) {
        // 19단 대결 중 연결이 끊기면 내 점수로 이긴 것으로
        if (S.kind === 'gugu' && S.myScore !== null && S.myScore >= 0) result(true, `${name(S.opNick)}와 연결이 끊겼어요.`);
        else if (!(S.kind === 'gugu' && S.myScore === null)) end(`${name(S.opNick)}와 연결이 끊겼어요.`);
      } else if (S.point) {
        const game = S.point;
        if (t > game.deadline + GONE_SEC * 1000) {
          sendDirect(S.op, { t:'quit', g:S.g });
          end('대결을 동기화하지 못했어요. 다시 신청해 주세요.');
        } else if (game.expire(t)) {
          S.surrender = false;
          sendPoint(); render();
        } else pointClock(el, game, t);
      }
    }
  }
  if (t - lastNear < 250) return; lastNear = t;
  if (S?.phase === 'pick') {
    const r = nearby(S.op);
    if (S.op !== r?.id || S.opNick !== r?.nick) updateOpponent(r);
    return;
  }
  const r = !S && !blocked() && nearby();
  if (r) { el.near.textContent = `${name(r.nick)}와 대결`; el.near.style.display = 'inline-flex'; }
  else el.near.style.display = 'none';
}
export function initOmok(solo, memory) {
  ui(); el.solo = solo; el.memory = memory;
  addEventListener('keydown', (e) => {
    if (e.code === 'KeyE' && !e.repeat && !e.metaKey && !e.altKey && !e.ctrlKey) openGames();
    if (e.code === 'Escape') escapeDuel();
  });
  addEventListener('resize', draw);
  addEventListener('pagehide', () => {
    if (!S || S.phase === 'pick' || S.phase === 'over') return;
    S.rank = null;
    sendDirect(S.op, { t: 'quit', g: S.g });
    if (S.phase !== 'play') end('대결이 취소됐어요.');
  });
  return openGames;
}
