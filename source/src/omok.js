import { nearby, InviteLimit, INVITE_MS } from './invite.js';
import { initCarrot } from './carrot.js';
import { carrotBadge } from './carrot-art.js';
import { art, HANDS } from './game-art.js';
import { memoryBadge } from './memory-art.js';
import { Search, available, groups } from './match.js';
import { createMemoryDuel } from './memory-duel.js';
import { notify } from './game-ui.js';
// 메시지는 개인 수신함으로 짧은 JSON. 수마다 전체 수 목록을 보내고 3초마다 다시 보내 유실을 복구
import { P, CAM, clearInput } from './player.js';
import { REMOTE, NET, sendDirect, onDirect, netOnline } from './net.js';
import { NICK, nickText } from './names.js';
import { CUR } from './realm.js';
import { fate } from './fate.js';
import { school, prepareRank, reportWin, matchId } from './ranking.js';
import { guguBattle, stopGuguBattle } from './gugu.js';
import { GRACE, OmokClock, seconds, mmss, expired, rpsResult } from './duel-clock.js';
import { PointGame, SIZE as N } from './point-game.js';
import { pointCSS, pointClock, pointPanel, drawPoints } from './point-ui.js';
const KINDS = { omok: '오목', gugu: '19단', rps: '가위바위보', point: '포인트 오목', memory: '동물 메모리', carrot: '무거운 13' };
const RULES = { omok: '한 수 1분 · 각 3분', gugu: '100초 · 제출 25초', rps: '8초 · 2선승', point: '선택 15초 · 배분 25초', memory: '두 장 12초 · 3분', carrot: '15초 · 최대 12회' };
const RPS = ['바위', '가위', '보']; // 메시지의 손 번호와 같은 순서
const GONE_SEC = 15;
const cooldown = new Map();
const inbox = new InviteLimit(), outbox = new InviteLimit();
let receiving = true; // 예전 OFF 저장값과 무관하게 접속할 때마다 켠다.
let carrot, S = null, search = null;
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
#ok header{position:relative}
#ok .duel-time{color:var(--gold);font-size:clamp(15px,2.3vmin,19px);font-variant-numeric:tabular-nums}
#ok .duel-time.urgent{color:#ffa6ac}
#duel-confirm{color:#fff9ec;background:#312851;border:2px solid #ac9cdb;border-radius:24px;text-align:center;width:min(360px,92vw);padding:22px 16px;box-shadow:0 12px 44px #130b32aa}
#duel-confirm::backdrop{background:#10072799}
#duel-confirm p{font-weight:700;line-height:1.6;margin:0 0 18px}
#duel-confirm button{border:0;border-radius:14px;background:#80f4d1;color:#201b3e;font:800 16px system-ui;padding:12px 16px;cursor:pointer}
#duel-confirm button+button{margin-left:10px;background:#ffc2c1}
#ok .card #inbox{position:absolute;right:0;top:0;display:flex;align-items:center;gap:7px;min-width:0;min-height:36px;padding:4px 6px 4px 11px;background:#211b43;font-size:14px;color:#eeeaff;box-shadow:none}
#ok #inbox::after{content:'OFF';padding:5px 8px;border-radius:14px;color:#fff;background:#645981;font-size:12px}
#ok #inbox[aria-checked=true]::after{content:'ON';background:var(--mint);color:var(--ink)}
#ok .card:not([data-mode=pick]) #inbox,#ok .card #inbox[hidden],#ok .games .tile em:empty{display:none}
#ok .card[data-mode=pick] .direct{grid-template-columns:repeat(5,minmax(0,1fr))}
@media(max-width:700px) and (min-height:481px), (max-width:559px){
 #ok .card[data-mode=pick] .direct{grid-template-columns:repeat(6,minmax(0,1fr))}
 #ok .direct .tile:nth-child(4){grid-column:2/span 2}
}
@media(max-width:540px),(max-height:500px){
 #ok .card #inbox{font-size:12px;min-height:32px;gap:5px;padding:3px 4px 3px 8px}
 #ok .card #inbox::after{font-size:11px;padding:4px 6px}
 #ok header:has(#inbox:not([hidden])) .tag{justify-self:start;line-height:32px}
}
#ok .card[data-mode=pick]{width:min(96vw,980px);padding:clamp(12px,3vmin,30px)}
#ok .choices.games{grid-template-columns:repeat(6,minmax(0,1fr));gap:clamp(6px,1.4vw,14px)}
#ok .games .tile{font-size:clamp(15px,2.35vw,22px);padding:clamp(6px,1.6vh,16px) 1px}
#ok .games .tile:nth-child(4){--tile:#cab6ff;--base:#8860c7}
#ok .games .tile:nth-child(6){--tile:#ffce83;--base:#c77a3d}
#ok .games .tile:nth-child(5){--tile:#ffbad9;--base:#c66c97}
#ok .games .tile svg{width:min(80%,14vh,105px)}
#ok .games .tile small{font-size:clamp(12px,1.65vw,15px)}
#ok .games .tile em{font-style:normal;font-size:13px;padding:3px 8px;background:#fff9;border-radius:20px}
#ok .games .tile em.busy{background:#38295d;color:#fff}
#play-ui #context:has(#ok-invite.group){flex-direction:column}
#play-ui #ok-near{align-items:center;justify-content:center;gap:6px;background:#201942ed;border:1px solid #86eed6;border-radius:24px;padding:4px 5px 4px 13px;color:#fff;max-width:96vw;word-break:keep-all;font-weight:850}
#play-ui #context #ok-near button{flex:none;padding:.36em .65em;font-size:1em;min-width:38px;min-height:38px}
@media(max-width:700px) and (min-height:481px), (max-width:559px){
 #ok .choices.games{grid-template-columns:repeat(6,minmax(0,1fr));gap:14px 6px}
 #ok .games .tile{grid-column:span 2;padding:6px 1px;gap:2px;font-size:clamp(14px,4vw,18px)}
 #ok .games .tile svg{width:min(10vh,68px)}
 #ok .games .tile small{display:none}
 #ok .card .solos button:not(.tile){padding:7px 3px;font-size:16px}
 #ok [data-mode=pick] #ok-p{font-size:14px}
 #play-ui #ok-near{font-size:13px}
}
@media(max-height:480px){#ok .games .tile small{display:none}#ok .games .tile svg{width:11vh}}
`;

function ui() {
  const st = document.createElement('style'); st.textContent = CSS + pointCSS; document.head.appendChild(st);
  el.near = document.createElement('div'); el.near.id = 'ok-near'; el.near.style.display = 'none';
  el.status = document.createElement('span'); el.near.appendChild(el.status);
  button('변경', openGames, '', el.near);
  button('✕', () => carrot.active ? carrot.stop() : cancelSearch(), '', el.near).setAttribute('aria-label','친구 찾기 취소');
  document.body.appendChild(el.near);
  el.invite = button('', openInvite, '', document.body); el.invite.id = 'ok-invite';
  el.invite.style.display = 'none'; el.invite.setAttribute('aria-haspopup','dialog');
  el.wrap = document.createElement('div'); el.wrap.id = 'ok';
  el.wrap.setAttribute('aria-describedby', 'ok-h ok-p');
  el.wrap.innerHTML = `<div class="card">
    <header><div class="tag"></div><h3 id="ok-h" tabindex="-1"></h3><p id="ok-p" aria-live="polite"></p></header>
    <canvas id="ok-c" tabindex="0" role="button" aria-describedby="ok-p"></canvas>
    <div id="ok-extra"></div><div id="ok-b"></div></div>`;
  document.body.appendChild(el.wrap);
  el.card = el.wrap.querySelector('.card'); el.tag = el.wrap.querySelector('.tag');
  for (const key of ['h','p','c','extra','b']) el[key] = el.wrap.querySelector('#ok-' + key);
  el.inbox = button('초대 받기', () => setInbox(!receiving), '', el.card.querySelector('header'));
  el.inbox.id = 'inbox'; el.inbox.hidden = true; el.inbox.setAttribute('role','switch');
  setInbox(receiving);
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
  el.time = document.createElement('div'); el.time.className='duel-time'; el.time.role='timer';
  el.card.querySelector('header').append(el.time);
  el.confirm = document.createElement('dialog'); el.confirm.id='duel-confirm';
  el.confirm.setAttribute('aria-label','기권 확인');
  el.confirm.innerHTML='<p>기권하면 패배해요.<br>유배지에서는 게임 아웃이에요.</p>';
  button('계속하기',()=>el.confirm.close(),'',el.confirm).autofocus=true;
  button('기권 확정',resign,'',el.confirm);
  el.confirm.onkeydown=e=>e.stopPropagation();
  document.body.append(el.confirm);
  new ResizeObserver(draw).observe(el.c);
}
function button(title, fn, style = '', parent = el.b) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = style; b.textContent = title; b.onclick = fn;
  parent.appendChild(b); return b;
}
const iconFor = key => key === 'carrot' ? carrotBadge : key === 'memory' ? memoryBadge : art(key === 'rps' ? 'scissors' : key);
function choices(hands) {
  const row = document.createElement('div'); row.className = hands ? 'choices' : 'choices games'; el.b.appendChild(row);
  const direct = !hands && S.op !== undefined;
  if (direct) row.classList.add('direct');
  const keys = hands ? HANDS : Object.keys(KINDS).filter(k => !direct || k !== 'carrot');
  keys.forEach((key, i) => {
    const title = hands ? RPS[i] : KINDS[key];
    const b = button(title, () => hands ? hand(i) : pick(key), 'tile', row);
    b.setAttribute('aria-label', title);
    if (!hands) b.dataset.kind = key;
    b.innerHTML = iconFor(key) + `<span>${title}</span>` + (hands ? '' : `<small>${RULES[key]}</small><em></em>`);
    if (hands && S.myHand >= 0) { b.disabled = true; b.classList.toggle('selected', S.myHand === i); }
  });
}
function show(on) {
  el.wrap.style.display = on ? 'grid' : 'none'; P.lock = !!on || !!P.out;
  if (on) el.invite.style.display = el.near.style.display = 'none';
}
function escapeDuel() {
  if (!S && carrot.active) return carrot.escape();
  if (!S) return;
  if (S.phase === 'play') {
    if (S.kind!=='gugu' || S.myScore!==null) askResign();
    return;
  }
  close();
}
function updateCounts(t) {
  if (S.op !== undefined) {
    const r = peer(t,4.5), seconds = outbox.remaining(S.op,t);
    const hint = !r ? '친구가 멀어졌어요. 다시 가까이 가세요.' : seconds ? `${seconds}초 후 다시 신청할 수 있어요.` : `${name(S.opNick)}와 대결할 게임을 골라요!`;
    if (el.p.textContent !== hint) el.p.textContent = hint;
    for (const b of el.b.querySelectorAll('[data-kind]')) b.disabled = !r || !!seconds;
    return;
  }
  const solo = NET.state === '혼자 모드';
  const hint = solo ? '혼자 모드예요. 아래에서 혼자 할 게임을 골라요.' : '같은 게임을 고른 토끼에게 다가가면 자동으로 시작해요.';
  if (el.p.textContent !== hint) el.p.textContent = hint;
  for (const b of el.b.querySelectorAll('[data-kind]')) {
    const group = b.dataset.kind === 'carrot';
    const n = REMOTE.filter(r => group ? groups.get(r.wait)?.open && available(r,r.wait,t) : available(r,b.dataset.kind,t)).length;
    const count = b.querySelector('em'), text = group ? `모집 ${n}팀` : `대기 ${n}명`;
    if (count.textContent !== text) {
      count.textContent = text; count.classList.toggle('busy', n > 0);
      b.setAttribute('aria-description',text);
    }
    if (b.disabled !== solo) b.disabled = solo;
  }
}
export function duelGuide() {
  if (!S && carrot?.active) return carrot.guide;
  if (!S || S.phase === 'pick') return '';
  return S.phase === 'play' && S.kind !== 'gugu' ? S.kind : 'busy';
}
function openGames() {
  if (S || blocked()) return;
  if (carrot.active) return carrot.edit();
  S = { phase: 'pick', moves: [] };
  render();
}
function cancelSearch() {
  search = null; NET.wait = ''; el.near.style.display = 'none';
}
function pick(kind) {
  if (S?.phase === 'pick' && S.op !== undefined) return ask(kind);
  if (P.out || NET.state === '혼자 모드') return;
  close();
  if (kind === 'carrot') { cancelSearch(); return carrot.setup(); }
  search = new Search(kind,now());
  updateSearch(now());
}
// 직접 신청은 자동 대기 신호를 내보내지 않는다. 수락 이후부터 같은 대결 준비 절차를 쓴다.
const pending = () => S?.phase === 'asked' || S?.phase === 'asking';
const free = () => !S && !search && !P.lock && !blocked() && !document.hidden && netOnline();
function setInbox(on) {
  receiving = on;
  el.inbox.setAttribute('aria-checked',String(on));
  if (!on && S?.phase === 'asked') close();
}
function peer(t,range=5) {
  return netOnline() && NET.channel === S.channel && !blocked() && !document.hidden &&
    nearby(REMOTE,P,t,S.op,range);
}
function promptInvite(t) {
  const host = carrot.recruiting;
  const r = free() && (!carrot.active || host) && nearby(host ?
    REMOTE.filter(r => !host.list.some(p => p.id === r.id)) : REMOTE,P,t);
  el.invite.classList.toggle('group',!!(host && r));
  el.invite.style.display = r ? 'flex' : 'none';
  if (!r) return;
  el.target = r.id;
  el.team = host?.key;
  const label = host ? `${name(r.nick)} 초대하기` : `${name(r.nick)}와 대결`;
  if (el.invite.textContent !== label) el.invite.textContent = label;
}
function openInvite() {
  const host = carrot.recruiting;
  if (!free() || (carrot.active && !host) || host?.key !== el.team || host?.list.some(p => p.id === el.target)) return;
  const t = now(), r = nearby(REMOTE,P,t,el.target);
  if (!r) return promptInvite(t);
  const seconds = outbox.remaining(r.id,t);
  if (seconds) return notify(`${seconds}초 후 다시 신청할 수 있어요.`);
  clearInput();
  S = {phase:'pick',op:r.id,opNick:r.nick,channel:NET.channel};
  if (host) return ask('carrot',host.key);
  render();
}
function ask(kind,key) {
  const t = now();
  if (!peer(t,4.5) || !outbox.take(S.op,t)) return close();
  Object.assign(S,{phase:'asking',kind,key,g:1+Math.floor(Math.random()*0x7fffffff),t0:t});
  sendDirect(S.op,{t:'ask',g:S.g,kind,key,channel:S.channel});
  render();
}
function invitation(m) {
  if (!netOnline() || m.channel !== NET.channel || m.g < 1 || m.g > 0x7fffffff ||
      typeof m.kind !== 'string' || !Object.hasOwn(KINDS,m.kind)) return;
  const group = m.kind === 'carrot';
  if (group && (typeof m.key !== 'string' || !/^[a-f0-9-]{36}$/.test(m.key))) return;
  const t = now();
  if (m.t === 'join-ok') {
    if (!group || !S?.joining || S.op !== m.from || S.g !== m.g || S.key !== m.key) return;
    if (!peer(t) || t-S.t0 >= INVITE_MS) return dismiss(true);
    close(false); return carrot.join(m.from,m.key);
  }
  if (m.t === 'accept') {
    if (S?.phase !== 'asking' || S.op !== m.from || S.g !== m.g || S.kind !== m.kind) return;
    const r = peer(t);
    if (!r || t-S.t0 >= INVITE_MS) return dismiss(true);
    if (group) {
      if (S.key !== m.key || carrot.recruiting?.key !== S.key) return dismiss(true);
      sendDirect(r.id,{t:'join-ok',channel:S.channel,g:S.g,key:S.key,kind:S.kind});
      return close(false);
    }
    return startCountdown(r,m,t,true,true);
  }
  const r = nearby(REMOTE,P,t,m.from,5);
  if (!r || (S?.phase === 'asked' && S.op === m.from && S.g === m.g)) return;
  if (!receiving || !free() || carrot.active || !inbox.take(r.id,t)) {
    // 바쁨·수신 거부·횟수 제한은 모두 같은 응답. 기존 대결을 취소하는 quit과 구분한다.
    return sendDirect(r.id,{t:'unavailable',g:m.g});
  }
  clearInput();
  S = {phase:'asked',op:r.id,opNick:r.nick,g:m.g,channel:m.channel,kind:m.kind,key:group?m.key:undefined,t0:t};
  render();
}
function accept() {
  if (S?.phase !== 'asked') return;
  const t = now(), r = peer(t);
  if (!r || !receiving || t-S.t0 >= INVITE_MS) return dismiss(true);
  if (S.kind === 'carrot') {
    S.joining = true;
    sendDirect(S.op,{t:'accept',kind:S.kind,key:S.key,channel:S.channel,g:S.g});
    el.p.textContent = '모집 인원을 확인하고 있어요.';
    el.b.replaceChildren(); button('취소',close,'mint'); return;
  }
  inbox.rest(t);
  startCountdown(r,S,t,false,true);
}
function dismiss(tell) {
  const outgoing = S.phase === 'asking';
  close(tell);
  if (outgoing) notify('지금은 함께하기 어려워요. 다음에 다시 만나요!');
}
function inviteTick(t) {
  if (S.kind === 'carrot' && S.phase === 'asking' && carrot.recruiting?.key !== S.key) return dismiss(true);
  if (!peer(t) || t-S.t0 >= INVITE_MS) return dismiss(true);
  const left = Math.ceil((S.t0+INVITE_MS-t)/1000);
  if (left === S.left) return;
  S.left = left;
  el.timer.style.setProperty('--left',(left*1000/INVITE_MS)*100+'%');
  el.timer.lastElementChild.textContent = `${left}초 남음`;
}
function invitePanel(op) {
  const incoming = S.phase === 'asked';
  el.tag.textContent = `${KINDS[S.kind]} · ${RULES[S.kind]}`;
  el.h.textContent = incoming ? '대결 신청이 왔어요!' : '대결을 신청했어요';
  el.p.textContent = incoming ? `${op}와 한판 할까요?` : `${op}의 답을 기다리고 있어요.`;
  const group = S.kind === 'carrot';
  if (group) {
    el.h.textContent = incoming ? '무거운 13에 초대받았어요!' : '무거운 13에 초대했어요';
    if (incoming) el.p.textContent = `${op}의 모임에 참여할까요?`;
  }
  const rules = group ? '<div class="rule">방장 곁에 모여요. 다 모이면 3초 뒤에 시작해요!<br>1등은 한 단계 위로, 꼴찌만 한 단계 아래로!</div>' : stakes;
  el.extra.innerHTML = iconFor(S.kind) + rules + '<div class="timer"><i aria-hidden="true"></i><span></span></div>';
  el.timer = el.extra.querySelector('.timer');
  if (incoming) {
    button('수락',accept,'y'); button('거절',close);
  } else button('취소',close,'mint');
  inviteTick(now());
}
function canSearch(t) {
  return search && t < search.until && !S && !blocked() && !document.hidden && netOnline();
}
function updateSearch(t) {
  if (t >= search.until || P.out) {
    cancelSearch(); if (!P.out) notify('3분이 지나 친구 찾기를 마쳤어요.'); return;
  }
  const active = canSearch(t);
  NET.wait = active ? search.kind : '';
  el.near.style.display = !S && !blocked() ? 'flex' : 'none';
  const text = `${KINDS[search.kind]} · ${active ? '친구 찾는 중…' : '연결 중…'}`;
  if (el.status.textContent !== text) el.status.textContent = text;
  if (!active || search.channel !== NET.channel) {
    search.reset(); search.channel = NET.channel;
    if (!active) return;
  }
  const r = search.focus(REMOTE,P,cooldown,t);
  if (!r || r.id < NET.id) return;
  // 각자 고른 가장 가까운 상대 한 명에게만, 작은 ID 쪽에서 예약을 보낸다.
  const o = search.offer ??= {g:1 + Math.floor(Math.random()*0x7fffffff), next:0};
  if (t < o.next) return;
  o.next = t + (o.delay ?? 600);
  o.delay = Math.min(2400,(o.delay ?? 600)*1.5);
  sendDirect(r.id,{t:'pair',g:o.g,kind:search.kind,channel:NET.channel});
}
function pair(m) {
  const t = now();
  if (!canSearch(t) || m.channel !== NET.channel || search.channel !== NET.channel ||
      m.kind !== search.kind || m.g < 1 || m.g > 0x7fffffff) return;
  const leader = NET.id < m.from;
  const r = search.focus(REMOTE,P,cooldown,t);
  if (!r || r.id !== m.from || (leader ? m.t !== 'paired' || search.offer?.g !== m.g : m.t !== 'pair')) return;
  startCountdown(r,m,t,leader,false);
}
function startCountdown(r,m,t,leader,direct) {
  cancelSearch(); clearInput();
  // 선공은 대결마다 무작위. 두 쪽의 예약 확인 전에는 이동 신호에서 선택을 지우지 않는다.
  const me = leader === !!(m.g & 1) ? 1 : 2;
  S = {phase:'count', op:r.id, opNick:r.nick, leader, me, g:m.g, kind:m.kind,
    moves:[], channel:NET.channel, t0:t, seen:t, next:0, confirmed:leader, direct};
  if (!leader && !direct) NET.wait = S.kind;
  const mySchool = school.public && school.id;
  if (mySchool && r.school) {
    if (mySchool === r.school) S.sameSchool = true;
    else S.rank = {mySchool, opSchool:r.school};
  }
  render(); countdown(t);
}
// 양쪽에서 예약한 다른 학교 경기만 익명 인증. 인증이 늦어도 친선전은 그대로 시작한다.
async function rankSignal(s) {
  try {
    const uid = await prepareRank();
    if (S !== s || s.phase !== 'count' || s.done || !s.rank) return;
    if (uid && school.public && s.rank.mySchool === school.id) {
      if (s.leader) s.rank.match = matchId();
      s.rank.me = uid;
    } else s.rank = null;
  } catch { s.rank = null; }
}
function matchLabel() {
  if (S.sameSchool) return '같은 학교 친선전';
  if (!S.rank) return '친선전';
  return S.rank.me && S.rank.op ? '학교 대항전' : '학교 대항전 준비 중';
}
function signal() {
  const {op,kind,channel,g,rank,done,confirmed} = S;
  if (!confirmed) return sendDirect(op,{t:S.direct?'accept':'paired',g,kind,channel});
  const info = rank?.me ? {uid:rank.me, match:rank.match, mySchool:rank.mySchool, opSchool:rank.opSchool} : null;
  sendDirect(op,{t:'ready',version:2,g,done:!!done, ack:S.phase === 'play', ...info});
}
function ready(m) {
  if (S.phase === 'play') {
    if (m.done && !m.ack && now()-S.started < 5000) signal();
    return;
  }
  if (S.phase !== 'count') return;
  if (m.version!==2) { close(); notify('게임 버전이 달라요. 두 사람 모두 새로고침해 주세요.'); return; }
  S.confirmed = true; NET.wait = '';
  const r = S.rank;
  if (r && !S.done && m.mySchool === r.opSchool && m.opSchool === r.mySchool &&
      typeof m.uid === 'string' && /^[a-zA-Z0-9]{20,40}$/.test(m.uid) && m.uid !== r.me) {
    if (!S.leader && typeof m.match === 'string' && /^[a-f0-9-]{36}$/.test(m.match)) r.match = m.match;
    if (r.match && m.match === r.match) r.op = m.uid;
  }
  if (m.done) {
    S.peerDone = true;
    if (!r || !r.op || r.op !== m.uid || r.match !== m.match) S.rank = null;
  }
  countdown(now());
}
function end(msg, title = '대결 종료') {
  if (!S || S.phase==='over') return;
  el.confirm.close();
  el.card.inert=false;
  if (S.kind==='gugu') stopGuguBattle();
  if (S.phase !== 'play') S.rank = null;
  else cooldown.set(S.op,now()+15000);
  S.memory?.destroy(); S.memory = null;
  S.phase = 'over'; S.title = title; S.msg = msg; render();
}
function close(tell = true) {
  if (S?.phase === 'asked') inbox.rest(now());
  if (tell && S && S.phase !== 'pick' && S.phase !== 'over') sendDirect(S.op, { t: 'quit', g: S.g });
  if (S?.phase === 'count') NET.wait = '';
  S?.memory?.destroy();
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
  if (S?.point && S.phase === 'play' && S.point.select(i)) return render();
  if (!S || S.kind !== 'omok' || S.phase !== 'play' || turn() !== S.me || i < 0 || i >= N * N || S.moves.includes(i)) return;
  if (!S.clock.move(now())) return;
  S.moves.push(i); sendDirect(S.op, { t: 'mv', g: S.g, m: S.moves, spent:S.clock.spent }); after();
}
function after() {
  const w = winner(S.moves);
  if (w === 3) end('빈자리가 없어요.', '비겼어요!');
  else if (w) completed(w === S.me);
  else render();
}

onDirect((m) => {
  if (m.t === 'garden') return carrot?.receive(m);
  // 대결 안내와 결과에도 상대가 보낸 문자열을 표시하지 않는다.
  if (!Number.isInteger(m.from) || !Number.isInteger(m.g)) return;
  if (m.t === 'ask' || m.t === 'accept' || m.t === 'join-ok') return invitation(m);
  if (m.t === 'pair' || m.t === 'paired') return pair(m);
  if (receipt && receipt.g===m.g && receipt.op===m.from && now()<receipt.until) {
    if (m.t==='resign') sendDirect(m.from,{t:'ackResign',g:m.g});
    return;
  }
  if (!S || m.g !== S.g || m.from !== S.op || S.phase === 'over') return;
  if (pending()) {
    if (m.t === 'quit' || (m.t === 'unavailable' && S.phase === 'asking')) dismiss(false);
    return;
  }
  if (S.phase === 'play' && now() - S.seen > GONE_SEC * 1000) return disconnect();
  S.seen = now();
  if (m.t === 'ready') return ready(m);
  if (m.t === 'quit') {
    if (S.phase === 'count') { close(); notify('친구가 대결을 취소했어요.'); return; }
    end('연결이 끊겨 승패 없이 종료했어요.');
  } else if (S.phase!=='play') return;
  else if (m.t==='resign') {
    receipt={op:S.op,g:S.g,until:now()+15000};
    sendDirect(S.op,{t:'ackResign',g:S.g});
    if (S.resigning) end('두 사람이 동시에 기권했어요.');
    else result(true,'상대가 기권했어요.');
  } else if (m.t==='ackResign' && S.resigning) {
    result(false,'기권했어요.');
  } else if (m.t === 'mem' && S.phase === 'play' && S.memory) {
    S.memory.receive(m.data);
  } else if (S.point && m.t === 'pt' && S.phase === 'play') {
    receivePoint(m);
  } else if (S.kind==='gugu' && (m.t==='sc' || m.t==='progress') && Number.isSafeInteger(m.v) && m.v>=0 && S.opScore===null) {
    if (m.t==='sc') S.opScore=m.v;
    else if (Number.isFinite(m.at) && m.at>S.opSubmit && m.at<100000 && m.at<=now()-S.started+GRACE) {
      S.opSubmit=m.at; S.opPoints=m.v;
    }
    judgeGugu();
  } else if (m.t === 'rp' && S.kind === 'rps' && S.phase === 'play') {
    if (m.r === S.round && now()<S.until+GRACE && S.opHand<0 && Number.isInteger(m.h) && m.h>=0 && m.h<3) { S.opHand = m.h; judgeRps(); }
    else if (m.r===S.previousHand?.r && S.previousHand && !m.replay) sendDirect(S.op,{...S.previousHand,replay:true});
  } else if (S.kind === 'omok' && (m.t === 'mv' || m.t === 'hb') && S.phase === 'play' && Array.isArray(m.m)) {
    // 상대 목록이 내 목록을 이어 가고 한 수 더 많을 때만 반영
    const a = m.m, b = S.moves;
    if (Number.isInteger(a[a.length - 1]) && a.length === b.length + 1 && b.every((v, k) => v === a[k]) && a[a.length - 1] >= 0 && a[a.length - 1] < N * N && !b.includes(a[a.length - 1]) && turn()!==S.me && Number.isFinite(m.spent) && S.clock.move(now(),m.spent)) { S.moves = a.slice(); after(); }
  }
});


// 포인트 오목: 마지막 배분 전송이 유실되면 한 라운드 뒤에서도 복구한다.
function sendPoint(packet = S.point.packet()) {
  sendDirect(S.op, { t:'pt', g:S.g, ...packet });
}
function confirmPoint() {
  if (S?.phase === 'play' && S.point?.confirm(now())) { sendPoint(); render(); }
}
// 기권은 취소·접속 종료와 다른 신호다. 결과창을 닫은 뒤에도 짧게 수신 확인한다.
let receipt;
function canResign() {
  return S?.phase==='play' && !S.resigning && !S.idle && !S.memory?.settled;
}
function askResign() {
  if (canResign() && !el.confirm.open) el.confirm.showModal();
}
function resign() {
  if (!canResign()) { el.confirm.close(); return; }
  S.resigning=lastHb=now();
  P.lock=true;
  sendDirect(S.op,{t:'resign',g:S.g});
  el.confirm.close();
  el.card.inert=true;
}
function disconnect() {
  sendDirect(S.op,{t:'quit',g:S.g});
  end('연결을 확인할 수 없어 승패 없이 종료했어요.');
}
function timeout(loser) {
  if (!S || S.phase!=='play' || !loser || S.resigning) return;
  if (!netOnline() || now()-S.seen>5500) return;
  if (loser===3) return end('두 사람 모두 시간 안에 선택하지 않았어요.');
  result(loser!==S.me,loser===S.me?'시간을 초과했어요.':'상대가 시간을 초과했어요.');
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
  } else sendPoint();
  if (game.outcome === 3) end(game.lines.length ? '둘 다 다섯 돌을 이었어요!' : '빈자리가 없어요.', '비겼어요!');
  else if (game.outcome) completed(game.outcome === S.me, game.outcome === S.me ? '다섯 돌을 이었어요!' : '상대가 다섯 돌을 이었어요.');
  else render();
}

// ── 승패 → 세계 이동 ──
// 학교 순위에는 정상 승부만 보고한다. 기권·시간패는 개인 결과만 반영한다.
function completed(win, extra) {
  if (S.rank?.me && S.rank.op && netOnline() && now() - S.seen <= GONE_SEC * 1000) {
    void reportWin({ ...S.rank, kind: S.kind, win });
  }
  result(win, extra);
}
function result(win, extra = '') {
  if (S?.phase!=='play') return;
  S.won = win; S.eliminated = !win && CUR.W.NAME === 'exile';
  end([extra, fate(win)].filter(Boolean).join('\n'), win ? '이겼어요!' : '아쉽게 졌어요');
}
// ── 종목 시작 ──
function begin() {
  S.seen = now();
  cursor = (N * N - 1) / 2;
  if (S.kind === 'gugu') {
    S.myScore = null; S.opScore = null;
    S.myPoints=S.opPoints=S.mySubmit=S.opSubmit=0;
    show(false);
    const s = S;
    guguBattle(S.g, `19단 ${matchLabel()} · ${name(S.opNick)}`, (v) => {
      if (S !== s || s.phase !== 'play') return;
      S.myScore = v; sendDirect(S.op, { t: 'sc', g: S.g, v });
      render(); judgeGugu();
    },{
      onSubmit(points) {
        s.mySubmit=now()-s.started; s.myPoints=points;
        sendProgress(); judgeGugu();
      },
      onResign:resign,
      onTimeout() { s.idle=true; render(); }
    });
    return;
  }
  if (S.kind === 'omok') S.clock=new OmokClock(now());
  if (S.kind === 'point') S.point = new PointGame(S.me, now());
  if (S.kind === 'rps') { S.until=now()+8000; S.round = 1; S.win = 0; S.lose = 0; S.myHand = -1; S.opHand = -1; S.log = []; }
  render();
}
function sendProgress() {
  sendDirect(S.op,S.myScore===null ? {t:'progress',g:S.g,at:S.mySubmit,v:S.myPoints} : {t:'sc',g:S.g,v:S.myScore});
}
function judgeGugu() {
  if (S?.phase!=='play' || S.kind!=='gugu' || S.resigning) return;
  // 한쪽이 목숨을 다 쓴 뒤 상대가 확정 점수를 앞서면 더 기다릴 필요가 없다.
  const a=S.myScore??S.myPoints, b=S.opScore??S.opPoints;
  if (S.myScore===null && (S.opScore===null || a<=b)) return;
  if (S.opScore===null && b<=a) return;
  const t = `나 ${a}점 : ${b}점 ${name(S.opNick)}`;
  if (a===b) end(t, '비겼어요!'); else completed(a>b,t);
}
function hand(h) {
  if (!S || S.kind !== 'rps' || S.phase !== 'play' || S.myHand >= 0) return;
  if (now()>=S.until) return;
  S.myHand = h; sendDirect(S.op, { t: 'rp', g: S.g, r: S.round, h }); judgeRps();
}
function judgeRps() {
  if (S.myHand < 0) return;
  if (S.opHand < 0) return render();
  const d = (S.myHand - S.opHand + 3) % 3; // 0 무, 1 짐(✊<🖐…), 2 이김
  const r = d === 0 ? '무' : d === 2 ? '승' : '패';
  if (d === 2) S.win++; else if (d === 1) S.lose++;
  S.log.push({ round: S.round, me: S.myHand, op: S.opHand, result: r });
  S.previousHand={t:'rp',g:S.g,r:S.round,h:S.myHand};
  S.round++; S.myHand = -1; S.opHand = -1; S.until=now()+8000;
  const won=rpsResult(S.win,S.lose,S.log.length);
  if (won===null) end('7판을 마쳤어요.', '비겼어요!');
  else if (won!==undefined) completed(won);
  else render();
}

// ── 대결 화면 ──
const stakes = `<div class="rule">이기면 한 단계 위로! 천국도라면 그대로!<br>지면 한 단계 아래로!<br><b>유배지에서 지면 게임 아웃</b></div>`;
function countdown(t) {
  if (blocked() || document.hidden || !netOnline() || NET.channel !== S.channel || t-S.t0 > 8500) {
    close(); notify('연결이 중단되어 대결을 취소했어요.'); return;
  }
  if (S.confirmed && S.rank && !S.auth) { S.auth = true; void rankSignal(S); }
  const left = Math.max(0,Math.ceil((S.t0+3000-t)/1000));
  if (!left && !S.done && S.confirmed) {
    if (!S.rank?.me || !S.rank.op || S.rank.me === S.rank.op) S.rank = null;
    S.done = true; S.next = 0;
  }
  if (t >= S.next || (S.done && S.peerDone)) {
    S.next = t + 450; signal();
    el.tag.textContent = `${KINDS[S.kind]} · ${RULES[S.kind]} · ${matchLabel()}`;
  }
  if (S.done && S.peerDone) {
    S.phase = 'play'; S.started = lastHb = t; begin(); return;
  }
  if (S.left === left) return;
  S.left = left;
  el.timer.style.setProperty('--left', left * 100 / 3 + '%');
  el.timer.lastElementChild.textContent = left ? `${left}초 후 시작` : '연결 확인 중…';
}
function memoryPanel(op) {
  const s = S;
  el.tag.textContent = op; el.h.textContent = '동물 메모리';
  s.memory = createMemoryDuel({el, me:s.me, g:s.g,
    send:data => sendDirect(s.op,{t:'mem',g:s.g,data}),
    onTimeout(local) {
      if (S===s && s.phase==='play') s.memoryLoser=local?s.me:3-s.me;
    },
    finish(win,summary) {
      if (s !== S || s.phase !== 'play') return;
      if (win === null) end(summary,'비겼어요!'); else completed(win,summary);
    }
  });
  button('규칙',null).dataset.guide = '';
  button('기권',askResign);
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
  el.time.hidden=true; el.card.inert=playing && !!S.resigning;
  el.card.dataset.mode = playing ? S.kind : S.phase;
  el.card.classList.toggle('board', board);
  el.card.classList.toggle('point', !!S.point);
  el.tag.classList.toggle('match', board && playing);
  el.c.hidden = !board;
  el.b.replaceChildren(); el.extra.replaceChildren();
  el.inbox.hidden = S.phase !== 'pick' || S.op !== undefined;
  if (pending()) {
    invitePanel(op);
  } else if (S.phase === 'pick' && S.op !== undefined) {
    el.tag.textContent = '게임하기'; el.h.textContent = '어떤 게임을 할까요?';
    choices(false); updateCounts(now());
    button('게임 도감', null).dataset.guide = '';
    button('닫기', close);
  } else if (S.phase === 'pick') {
    el.tag.textContent = '게임하기';
    el.h.textContent = '함께 하기';
    choices(false);
    updateCounts(now());
    const solos = document.createElement('div'); solos.className = 'solos'; el.b.append(solos);
    for (const [title, icon, style, launch] of [['19단',art('gugu'),'mint',el.solo],['동물 메모리',memoryBadge,'memory',el.memory]]) {
      const b = button(title, () => { cancelSearch(); close(); launch(); }, style, solos);
      b.innerHTML = `${icon}<span><small>혼자 하기</small> ${title}</span>`;
    }
    button('게임 도감', null).dataset.guide = '';
    button('닫기', close);
  } else if (S.phase === 'count') {
    el.h.textContent = '친구를 찾았어요!';
    el.p.textContent = `${op}와 함께 해요.`;
    el.extra.innerHTML = iconFor(S.kind) + stakes + '<div class="timer"><i aria-hidden="true"></i><span></span></div>';
    el.timer = el.extra.querySelector('.timer');
    button('취소',close,'mint');
  } else if (playing && S.kind === 'memory') {
    memoryPanel(op);
  } else if (playing && S.point) {
    pointPanel(el,S,button,confirmPoint,askResign,render);
  } else if (playing && S.kind === 'gugu') {
    el.tag.textContent = '19단 대결';
    el.h.textContent = S.idle?'시간 종료':`내 점수 ${S.myScore}점`;
    el.p.textContent = S.idle?'결과 확인 중…':`${op}가 끝내길 기다리고 있어요.`;
    if (!S.idle) button('기권',askResign);
    el.extra.innerHTML = art('gugu');
  } else if (playing && S.kind === 'rps') {
    el.tag.textContent = `${S.round}/7판 · 2선승`;
    el.h.textContent = '가위바위보';
    el.p.textContent = S.myHand < 0 ? '낼 손을 골라 주세요!' : `${RPS[S.myHand]} 선택! 상대를 기다리고 있어요.`;
    rpsScore(op); choices(true);
    button('기권',askResign);
    button('규칙', null).dataset.guide = '';
  } else if (playing) {
    players(op);
    el.h.textContent = turn() === S.me ? '내 차례예요!' : '상대 차례예요';
    el.p.textContent = turn() === S.me ? '빈 교차점을 눌러 돌을 놓으세요.' : '돌 다섯 개를 먼저 이으면 승리!';
    button('규칙', null).dataset.guide = '';
    button('기권',askResign);
  } else {
    el.tag.textContent = `${KINDS[S.kind]} ${matchLabel()} · ${op}`;
    el.h.textContent = S.title;
    el.p.textContent = S.msg;
    if (S.log) rpsScore(op);
    else if (!board) el.extra.innerHTML = iconFor(S.won ? 'cup' : S.kind);
    if (!S.eliminated) button('한 번 더 찾기', () => pick(S.kind), 'mint');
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
  const active = S.phase === 'play' && (game ? game.picking : turn() === S.me);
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

function clockText(left, text) {
  el.time.hidden=false;
  const urgent=left<=5;
  const value=left<=0?'시간 종료 · 판정 중':text+(urgent?' · 곧 마감!':'');
  if (el.time.textContent!==value) {
    el.time.textContent=value;
    el.time.classList.toggle('urgent',urgent);
  }
}
function playTick(t) {
  if (t-S.seen>GONE_SEC*1000) return disconnect();
  if (S.resigning) {
    if (t-S.resigning>GRACE) return result(false,'기권했어요.');
    if (t-lastHb>250) { lastHb=t; sendDirect(S.op,{t:'resign',g:S.g}); }
    return;
  }
  if (t-lastHb>2500) {
    lastHb=t;
    if (S.memory && !S.memoryLoser) S.memory.sync();
    else if (S.point) sendPoint();
    else if (S.clock) sendDirect(S.op,{t:'hb',g:S.g,m:S.moves,spent:S.clock.spent});
    else if (S.kind==='gugu') sendProgress();
    else if (S.kind==='rps' && S.myHand>=0) sendDirect(S.op,{t:'rp',g:S.g,r:S.round,h:S.myHand});
    else sendDirect(S.op,{t:'hb',g:S.g});
  }
  if (S.clock) {
    const c=S.clock, left=seconds(c.deadline-t);
    clockText(left,`${turn()===S.me?'내 차례':'상대 차례'} ${left}초 · 내 총시간 ${mmss(c.remaining(S.me,t))}`);
    if (t>=c.deadline+GRACE) timeout(turn());
  } else if (S.point) {
    const game=S.point;
    pointClock(el,game,t);
    if (t>game.deadline+GONE_SEC*1000) return disconnect();
    timeout(expired(t,game.due(1),game.due(2)));
  } else if (S.kind==='rps') {
    const left=seconds(S.until-t);
    clockText(left,`${S.myHand<0?'선택':'상대 대기'} ${left}초`);
    if (t>=S.until+GRACE) timeout((S.myHand<0?S.me:0)+(S.opHand<0?3-S.me:0));
  } else if (S.kind==='gugu') {
    if (t>S.started+115000) return disconnect();
    const mine=S.myScore===null && S.mySubmit<75000 ? S.mySubmit+25000 : Infinity;
    const other=S.opScore===null && S.opSubmit<75000 ? S.opSubmit+25000 : Infinity;
    const loser=expired(t-S.started,mine,other);
    if (loser) timeout(loser===3?3:loser===1?S.me:3-S.me);
  } else if (S.memoryLoser) timeout(S.memoryLoser);
}
export function omokUpdate(t) {
  if (carrot?.active) {
    carrot.tick(t);
    if (pending()) return inviteTick(t);
    if (t-lastNear >= 250) { lastNear = t; promptInvite(t); }
    return;
  }
  if (pending()) return inviteTick(t);
  if (search) updateSearch(t);
  if (S) {
    if (S.rank && (!netOnline() || (S.phase === 'play' && t-S.seen > GONE_SEC*1000))) S.rank = null;
    if (S.phase === 'count') return countdown(t);
    if (S.phase === 'play') playTick(now());
  }
  if (t - lastNear < 250) return; lastNear = t;
  if (S?.phase === 'pick') updateCounts(t);
  promptInvite(t);
  for (const [id,until] of cooldown) if (t >= until) cooldown.delete(id);
}
export function initOmok(solo, memory) {
  ui(); carrot = initCarrot(el,show,openGames); el.solo = solo; el.memory = memory;
  addEventListener('keydown', (e) => {
    if (e.code === 'KeyE' && !e.repeat && !e.metaKey && !e.altKey && !e.ctrlKey) openGames();
    if (e.code === 'Escape' && !e.defaultPrevented) escapeDuel();
  });
  addEventListener('resize', draw);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && (S?.phase === 'count' || pending())) close();
    if (search) updateSearch(now());
  });
  addEventListener('pagehide', () => {
    if (pending()) close();
    if (carrot.active) carrot.stop();
    cancelSearch();
    if (!S || S.phase === 'pick' || S.phase === 'over') return;
    S.rank = null;
    sendDirect(S.op, { t: 'quit', g: S.g });
    end('대결이 취소됐어요.');
  });
  return openGames;
}
