import { cue, stopSounds, soundOn, toggleSound, unlockSound } from './game-sound.js';
import { nearby, InviteLimit, INVITE_MS } from './invite.js';
import { initBell } from './bell/garden.js';
import { initCarrot } from './carrot.js';
import { carrotBadge } from './carrot-art.js';
import { ChessGame, RECOVERY } from './chess-game.js';
import { openChess } from './chess-ui.js';
import { KingdomGame, kingdomText } from './kingdom-game.js';
import { openKingdom } from './kingdom-ui.js';
import { BadukGame } from './baduk-game.js';
import { openBaduk } from './baduk-ui.js';
import { scoreText } from './baduk-rules.js';
import { BaseballDuel, baseballSummary } from './baseball-game.js';
import { EquationDuel } from './equation-game.js';
import { openEquation } from './equation-ui.js';
import { openEquationPractice } from './equation-practice.js';
import { openBaseball } from './baseball-ui.js';
import { art, HANDS, chessBadge, badukBadge, kingdomBadge, baseballBadge, equationBadge } from './game-art.js';
import { memoryBadge } from './memory-art.js';
import { Search, queued, groups, bellGroups, elapsed, ticket } from './match.js';
import { createMemoryDuel } from './memory-duel.js';
import { notify } from './game-ui.js';
// 마지막 차례의 번호와 입력을 주기적으로 다시 보내 유실을 복구한다.
import { P, CAM, LOOK, clearInput } from './player.js';
import { REMOTE, NET, sendDirect, onDirect, onPeerDeparture, netOnline } from './net.js';
import { NICK, nickText, playerName, withPlayer, subject } from './names.js';
import { CUR } from './realm.js';
import { fate } from './fate.js';
import { school, prepareRank, reportWin, matchId } from './ranking.js';
import { guguBattle, stopGuguBattle } from './gugu.js';
import { GRACE, OmokGame, seconds, rpsHand, rpsResult } from './duel-clock.js';
import { PointGame } from './point-game.js';
import { pointCSS, pointClock, pointPanel } from './point-ui.js';
import { openTable } from './omok-controls.js';
import { omokCSS } from './omok-style.js';
const KINDS = { omok: '오목', gugu: '19단', rps: '가위바위보', point: '포인트 오목', memory: '동물 메모리', carrot: '무거운 13', chess: '체스', baduk: '바둑', kingdom: '그레이트 킹덤', baseball: '숫자 야구', equation: '수식 신호등' };
const DUELS = Object.keys(KINDS).filter(kind => kind !== 'carrot');
const RULES = { bell: '2~4인 · 15점 선취', omok: '한 수 60초', gugu: '150초 · 점수 대결', rps: '15초 · 2선승', point: '선택 90초 · 배분 90초', memory: '두 장 25초 · 5분', carrot: '25초 · 최대 12회', chess: '2인 · 한 수 최대 90초', baduk: '9줄 · 한 수 90초', kingdom: '한 수 90초', baseball: '4자리 · 한 턴 100초', equation: '9칸 · 차례당 5분' };
const VERSION = 3, HAND_MS = 15000;
const RPS = ['바위', '가위', '보']; // 메시지의 손 번호와 같은 순서
const version = kind => ['point','baseball','equation'].includes(kind) ? 6 : ['chess','baduk','kingdom','omok'].includes(kind) ? 5 : VERSION;
const cooldown = new Map();
const inbox = new InviteLimit(), outbox = new InviteLimit();
let receiving = true; // 예전 OFF 저장값과 무관하게 접속할 때마다 켠다.
let exileSince=null;
let carrot, bell, S = null, search = null;
let el = {}, lastHb = 0, lastNear = 0;
const now = () => performance.now();

const blocked = () => P.lock2 || P.out || P.help || P.travel || P.choosing || CAM.free;

const CSS = `
#ok .card{--gold:#ffda75;--mint:#80f4d1;--ink:#201b3e;--gap:clamp(12px,2.2vmin,22px);
  display:grid;grid-template-columns:minmax(0,1fr);gap:var(--gap);align-items:center;text-align:center;
  color:#fff9ec;word-break:keep-all;overflow-wrap:anywhere;font-weight:700;line-height:1.4}
#ok .card[hidden],#ok #ok-c[hidden],#ok .card :is(#ok-b,#ok-p,#ok-extra):empty{display:none}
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
#ok .card .recruit{display:flex;align-items:center;justify-content:center;gap:clamp(6px,2vw,16px);width:100%;color:#442e21;background:linear-gradient(#ffebbb,#ffce83);border:2px solid #fff2d5;box-shadow:0 4px #c77a3d,0 6px #201b3e}
#ok .recruit svg{width:clamp(24px,5vmin,42px);flex:none}
#ok .card .bell-online{background:linear-gradient(#c5fff1,#83e8d4);color:#133f46;border-color:#e5fff6;box-shadow:0 4px #448e8b,0 6px #201b3e}
@media(min-width:720px){#ok .card .recruit{width:calc(50% - 7px)}}
#ok .recruit small{font-size:.85em}
#ok .recruit:disabled{opacity:.58;cursor:default}
#ok .card .local-play{background:#e5ddff;color:#352652;border:2px solid #fff;box-shadow:0 4px #8375b2,0 6px #201b3e}
#ok .games .tile[data-kind=kingdom]{--tile:#b3deff;--base:#5586ac}
#ok .games .tile[data-kind=equation]{--tile:#a4efff;--base:#438fb1}
#ok .card .solos .equation{background:#a4efff;color:#142d44;border:2px solid #e0fbff;box-shadow:0 5px #438fb1,0 7px #201b3e}
#ok .games .tile[data-kind=baseball]{--tile:#b9f0be;--base:#459960}
#ok-near span{font-variant-numeric:tabular-nums;white-space:pre-line;text-align:center}
#ok .card .solos{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:8px;width:100%;margin-bottom:3px}
#ok .card .solos button:not(.tile){display:flex;justify-content:center;align-items:center;gap:6px;padding:9px 4px;font-size:clamp(14px,1.8vw,19px)}
#ok .card .solos .baduk{background:#ffe0a1;color:#442e21;border:2px solid #fff0d2;box-shadow:0 5px #b77c48,0 7px #201b3e}
#ok .card .solos .chess{background:#bcf1ed;color:#143539;border:2px solid #eefffe;box-shadow:0 5px #3e9397,0 7px #201b3e}
#ok .card .solos .bell{background:#ffe986;color:#452842;border:2px solid #fffae0;box-shadow:0 5px #c98240,0 7px #201b3e}
#ok .card .solos .baseball{background:#b9f0be;color:#143822;border:2px solid #e9ffec;box-shadow:0 5px #459960,0 7px #201b3e}
#ok .card .solos span{display:grid;gap:2px}
#ok .card .solos small{font-size:12px;font-weight:700}
#ok .card .solos svg{width:clamp(26px,4.6vmin,40px);flex:none}
#ok .card .solos .memory{background:#ffcfac;color:var(--ink);border:2px solid #ffecd4;box-shadow:0 5px #c16d83,0 7px #201b3e}
@media(max-width:740px){
 #ok .card .solos{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px 6px}
}
@media(max-height:430px) and (min-width:750px){#ok .card .solos{width:auto;flex:1}#ok .card .solos svg{display:none}}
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
#ok .players{display:flex;align-items:center;justify-content:center;gap:.7em;font-size:clamp(13px,2.1vmin,18px)}
#ok .players span{display:flex;align-items:center;gap:.35em}
#ok .players i{flex:none;width:1em;height:1em;border-radius:50%;border:1px solid #c3bcff;background:radial-gradient(at 30% 25%,#656080,#09051d 72%)}
#ok .players i.white{background:radial-gradient(at 30% 25%,white,#dcdbea 72%)}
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
#ok .card :is(#inbox,#game-sound){position:absolute;right:0;top:0;display:flex;align-items:center;gap:7px;min-width:0;min-height:36px;padding:4px 6px 4px 11px;background:#211b43;font-size:14px;color:#eeeaff;box-shadow:none}
#ok :is(#inbox,#game-sound)::after{content:'OFF';padding:5px 8px;border-radius:14px;color:#fff;background:#645981;font-size:12px}
#ok :is(#inbox,#game-sound)[aria-checked=true]::after{content:'ON';background:var(--mint);color:var(--ink)}
#ok .card:not([data-mode=pick]) :is(#inbox,#game-sound),#ok .card :is(#inbox,#game-sound)[hidden],#ok .games .tile em:empty{display:none}
@media(max-width:540px),(max-height:500px){
 #ok .games .tile em{font-size:12px;padding:2px 4px}
 #ok .card[data-mode=pick] #ok-h{font-size:clamp(20px,5vw,26px)}
 #ok .card :is(#inbox,#game-sound){font-size:12px;min-height:32px;gap:5px;padding:3px 4px 3px 8px}
 #ok .card :is(#inbox,#game-sound)::after{font-size:11px;padding:4px 6px}
 #ok header:has(:is(#inbox,#game-sound):not([hidden])) .tag{line-height:32px}
}
#ok .card #game-sound{left:0;right:auto}
@media(max-width:430px){#ok header:has(#game-sound:not([hidden])) .tag{visibility:hidden}}
#ok .card[data-mode=pick]{width:min(96vw,1160px);padding:clamp(12px,3vmin,28px)}
#ok .choices.games{grid-template-columns:repeat(10,minmax(0,1fr));gap:clamp(5px,0.9vw,12px)}
#ok .games .tile{font-size:clamp(14px,2.1vw,20px);padding:clamp(6px,1.5vh,14px) 1px}
#ok .games .tile:nth-child(4){--tile:#cab6ff;--base:#8860c7}
#ok .games .tile[data-kind=baduk]{--tile:#ffe0a1;--base:#b77c48}
#ok .games .tile[data-kind=chess]{--tile:#bcf1ed;--base:#3e9397}
#ok .games .tile:nth-child(5){--tile:#ffbad9;--base:#c66c97}
#ok .games .tile svg{width:min(80%,14vh,105px)}
#ok .games .tile small{font-size:clamp(12px,1.65vw,15px)}
#ok .games .tile em,#ok .recruit em{font-style:normal;font-size:13px;padding:3px 8px;background:#fff9;border-radius:20px}
#ok .games .tile em.busy,#ok .recruit em.busy{background:#38295d;color:#fff}
#play-ui #context:has(#ok-invite.group){flex-direction:column}
#play-ui #ok-near{align-items:center;justify-content:center;gap:6px;background:#201942ed;border:1px solid #86eed6;border-radius:24px;padding:4px 5px 4px 13px;color:#fff;max-width:96vw;word-break:keep-all;font-weight:850}
#play-ui #context #ok-near button{flex:none;padding:.36em .65em;font-size:1em;min-width:38px;min-height:38px}
@media(max-width:890px) and (min-height:481px), (max-width:720px){
 #ok .choices.games{grid-template-columns:repeat(3,minmax(0,1fr));gap:10px 6px}
 #ok .games .tile{grid-column:auto;padding:5px 1px;gap:2px;font-size:clamp(13px,3.6vw,17px)}
 #ok .games .tile[data-kind=equation]{grid-column:1/-1;display:flex;justify-content:center;gap:10px}
 #ok .games .tile[data-kind=equation] svg{width:38px}
 #ok .games .tile svg{width:min(8.5vh,58px,76%)}
 #ok .games .tile small{display:none}
 #ok .card .solos button:not(.tile){padding:6px 2px;font-size:clamp(12.5px,3.7vw,15px)}
 #ok [data-mode=pick] #ok-p{font-size:14px}
 #play-ui #ok-near{font-size:13px}
}
@media(max-height:480px){#ok .games .tile small{display:none}#ok .games .tile svg{width:11vh}}
@media(max-height:620px){#ok .card[data-mode=pick]{padding:10px;gap:6px}#ok [data-mode=pick] #ok-b{gap:10px}#ok .card .solos svg{display:none}}
@media(max-height:500px) and (min-width:320px){
 #ok header:has(#game-sound:not([hidden])) .tag{display:none}
 #ok header:has(#game-sound:not([hidden])) #ok-h{line-height:32px}
}
@media(max-height:480px) and (min-width:520px){
 #ok .card button.recruit:not(.tile){width:calc(50% - 5px);gap:5px;font-size:15px;padding:4px;min-height:38px}
 #ok .games .tile{grid-column:auto;display:grid;font-size:clamp(13px,2.2vw,17px);gap:2px}
 #ok .games .tile em{font-size:12px;padding:2px 4px}
}
`;

function ui() {
  const st = document.createElement('style'); st.textContent = CSS + pointCSS + omokCSS; document.head.appendChild(st);
  el.near = document.createElement('div'); el.near.id = 'ok-near'; el.near.style.display = 'none';
  el.status = document.createElement('span'); el.near.appendChild(el.status);
  button('변경', openGames, '', el.near);
  button('취소', () => bell.active ? bell.stop() : carrot.active ? carrot.stop() : cancelSearch(), '', el.near).setAttribute('aria-label','친구 찾기 취소');
  document.body.appendChild(el.near);
  el.invite = button('', openInvite, '', document.body); el.invite.id = 'ok-invite';
  el.invite.style.display = 'none'; el.invite.setAttribute('aria-haspopup','dialog');
  el.wrap = document.createElement('div'); el.wrap.id = 'ok';
  el.wrap.setAttribute('aria-describedby', 'ok-h ok-p');
  el.wrap.innerHTML = `<div class="card">
    <header><div class="tag"></div><h3 id="ok-h" tabindex="-1"></h3><p id="ok-p" aria-live="polite"></p></header>
    <div class="ok-stage"><canvas id="ok-c" tabindex="0" role="button" aria-describedby="ok-p"></canvas>
      <button type="button" class="ok-angle"></button></div>
    <div id="ok-extra"></div><div id="ok-b"></div></div>`;
  document.body.appendChild(el.wrap);
  el.card = el.wrap.querySelector('.card'); el.tag = el.wrap.querySelector('.tag');
  for (const key of ['h','p','c','extra','b']) el[key] = el.wrap.querySelector('#ok-' + key);
  el.inbox = button('초대 받기', () => setInbox(!receiving), '', el.card.querySelector('header'));
  el.inbox.id = 'inbox'; el.inbox.hidden = true; el.inbox.setAttribute('role','switch');
  setInbox(receiving);
  el.sound = button('효과음', () => {
    toggleSound();
    el.sound.setAttribute('aria-checked', String(soundOn()));
  }, '', el.card.querySelector('header'));
  el.sound.id = 'game-sound'; el.sound.hidden = true;
  el.sound.setAttribute('role','switch'); el.sound.setAttribute('aria-label','게임 효과음');
  // A match can start well after the tap that selected or accepted it.
  el.wrap.addEventListener('click', e => {
    if (e.target.closest('[data-kind]') || S?.phase === 'asked') unlockSound();
  }, true);
  el.wrap.onkeydown = (e) => {
    e.stopPropagation(); // 게임 단축키와 방향키·공백 입력이 겹치지 않게
    if (e.key === 'Escape') escapeDuel();
  };
  el.time = document.createElement('div'); el.time.className='duel-time'; el.time.role='timer';
  el.card.querySelector('header').append(el.time);
  el.confirm = document.createElement('dialog'); el.confirm.id='duel-confirm';
  el.confirm.setAttribute('aria-label','기권 확인');
  el.confirm.innerHTML='<p>기권하면 패배해요.<br>유배지에서는 게임 아웃이에요.</p>';
  button('계속하기',()=>el.confirm.close(),'',el.confirm).autofocus=true;
  button('기권 확정',resign,'',el.confirm);
  el.confirm.onkeydown=e=>e.stopPropagation();
  document.body.append(el.confirm);
  el.stage = el.c.parentElement;
}
function button(title, fn, style = '', parent = el.b) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = style; b.textContent = title; b.onclick = fn;
  parent.appendChild(b); return b;
}
const iconFor = key => key === 'equation' ? equationBadge() : key === 'baseball' ? baseballBadge() : key === 'kingdom' ? kingdomBadge : key === 'baduk' ? badukBadge() : key === 'chess' ? chessBadge() : key === 'carrot' ? carrotBadge : key === 'memory' ? memoryBadge : art(key === 'rps' ? 'scissors' : key);
function choices(hands) {
  const row = document.createElement('div'); row.className = hands ? 'choices' : 'choices games'; el.b.appendChild(row);
  // 공개 신청과 직접 초대 모두 같은 2인 게임 목록을 쓴다.
  if (!hands) { row.setAttribute('role','group'); row.setAttribute('aria-label','2인 대결'); }
  const keys = hands ? HANDS : DUELS;
  keys.forEach((key, i) => {
    const title = hands ? RPS[i] : KINDS[key];
    const b = button(title, () => hands ? hand(i) : pick(key), 'tile', row);
    b.setAttribute('aria-label', title);
    if (!hands) b.title = RULES[key];
    if (!hands) b.dataset.kind = key;
    b.innerHTML = iconFor(key) + `<span>${title}</span>` + (hands ? '' : `<small>${RULES[key]}</small><em></em>`);
    if (hands && S.myHand >= 0) { b.disabled = true; b.classList.toggle('selected', S.myHand === i); }
  });
}
let table;
function closeTable() {
  table?.close(); table=null;el.wrap.classList.remove('table-open');
}
function show(on) {
  if (!on) closeTable();
  el.wrap.style.display = on ? 'grid' : 'none'; P.lock = !!on || !!P.out;
  if (on) el.invite.style.display = el.near.style.display = 'none';
}
function escapeDuel() {
  if (bell.active && !bell.playing) return bell.stop();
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
    const hint = !r ? '친구가 멀어졌어요. 다시 가까이 가세요.' : seconds ? `${seconds}초 후 다시 신청할 수 있어요.` : `${withPlayer(playerName(r))} 대결할 게임을 골라요!`;
    if (el.p.textContent !== hint) el.p.textContent = hint;
    for (const b of el.b.querySelectorAll('[data-kind]')) b.disabled = !r || !!seconds;
    return;
  }
  const solo = NET.state === '혼자 모드';
  const hint = solo ? '혼자 모드예요. 아래에서 연습하거나 한 기기로 둘이 즐겨요.' : '게임을 고르고 정원을 돌아다니며 친구를 기다려요!';
  if (el.p.textContent !== hint) el.p.textContent = hint;
  for (const b of el.b.querySelectorAll('[data-kind]')) {
    const group = b.dataset.kind === 'carrot' ? groups : b.dataset.kind === 'bell' ? bellGroups : null;
    const n = REMOTE.filter(r => group ? group.get(r.wait)?.open && queued(r,r.wait,t) : queued(r,b.dataset.kind,t) && !(cooldown.get(r.id) > t)).length;
    const count = b.querySelector('em'), text = group ? `모집 ${n}팀` : `대기 ${n}명`;
    if (count.textContent !== text) {
      count.textContent = text; count.classList.toggle('busy', n > 0);
      b.setAttribute('aria-description',`${RULES[b.dataset.kind]} · ${text}`);
    }
    if (b.disabled !== solo) b.disabled = solo;
  }
}
export function duelGuide() {
  if (bell?.playing) return 'busy';
  if (!S && carrot?.active) return carrot.guide;
  if (!S || S.phase === 'pick') return '';
  if (S.phase === 'practice') return S.kind;
  return S.phase === 'play' && S.kind !== 'gugu' ? S.kind : 'busy';
}
function openGames() {
  if (S || bell.playing || blocked()) return;
  if (bell.active) bell.stop();
  if (carrot.active) return carrot.edit();
  S = { phase: 'pick' };
  render();
}
function cancelSearch() {
  search = null; NET.wait = ''; NET.ticket = null; el.near.style.display = 'none';
}
function pick(kind) {
  if (S?.phase === 'pick' && S.op !== undefined) return ask(kind);
  if (P.out || NET.state === '혼자 모드') return;
  close();
  if (kind === 'bell') { cancelSearch(); return bell.begin(); }
  if (kind === 'carrot') { cancelSearch(); return carrot.setup(); }
  search = new Search(kind,now());
  updateSearch(now());
}
// 직접 신청은 자동 대기 신호를 내보내지 않는다. 수락 이후부터 같은 대결 준비 절차를 쓴다.
const pending = () => S?.phase === 'asked' || S?.phase === 'asking';
const free = () => !S && !bell.active && !search && !P.lock && !blocked() && !document.hidden && netOnline();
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
  const label = host ? `${playerName(r)} 초대하기` : `${withPlayer(playerName(r))} 대결`;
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
  S = {phase:'pick',op:r.id,opName:playerName(r),channel:NET.channel};
  if (host) return ask('carrot',host.key);
  render();
}
function ask(kind,key) {
  const t = now();
  const r = peer(t,4.5);
  if (!r || !outbox.take(S.op,t)) return close();
  S.opName = playerName(r);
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
  S = {phase:'asked',op:r.id,opName:playerName(r),g:m.g,channel:m.channel,kind:m.kind,key:group?m.key:undefined,t0:t};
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
  el.p.textContent = incoming ? `${withPlayer(op)} 한판 할까요?` : `${op}의 답을 기다리고 있어요.`;
  const group = S.kind === 'carrot';
  if (group) {
    el.h.textContent = incoming ? '무거운 13에 초대받았어요!' : '무거운 13에 초대했어요';
    if (incoming) el.p.textContent = `${op}의 모임에 참여할까요?`;
  }
  const rules = group ? '<div class="rule">정원이 차면 3초 뒤에 시작해요!<br>1등은 한 단계 위로, 꼴찌만 한 단계 아래로!</div>' : stakes;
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
  if (!active) NET.ticket = null;
  el.near.style.display = !S && !blocked() ? 'flex' : 'none';
  const text = `${KINDS[search.kind]} ${active ? '상대를 찾는 중…' : '연결 중…'} ${elapsed(t-search.started)}`;
  if (el.status.textContent !== text) el.status.textContent = text;
  if (!active || search.channel !== NET.channel) {
    search.reset(); search.channel = NET.channel;
    if (!active) return;
  }
  NET.ticket = search.ticket ??= ticket(REMOTE,t);
  const r = search.focus(REMOTE,cooldown,t);
  if (!r || r.id < NET.id) return;
  // 대기 순서로 고른 한 명에게만, 작은 ID 쪽에서 예약을 보낸다.
  const o = search.offer ??= {g:1 + Math.floor(Math.random()*0x7fffffff), next:0};
  if (t < o.next) return;
  o.next = t + (o.delay ?? 600);
  o.delay = Math.min(2400,(o.delay ?? 600)*1.5);
  sendDirect(r.id,{t:'pair',g:o.g,kind:search.kind,channel:NET.channel,
    fromTicket:search.ticket.nonce,toTicket:r.ticket.nonce});
}
function pair(m) {
  const t = now();
  if (!canSearch(t) || m.channel !== NET.channel || search.channel !== NET.channel ||
      m.kind !== search.kind || m.g < 1 || m.g > 0x7fffffff) return;
  const leader = NET.id < m.from;
  if (!search.ticket || m.toTicket !== search.ticket.nonce) return;
  const r = search.focus(REMOTE,cooldown,t);
  if (!r || r.ticket.nonce !== m.fromTicket || r.id !== m.from || (leader ? m.t !== 'paired' || search.offer?.g !== m.g : m.t !== 'pair')) return;
  startCountdown(r,m,t,leader,false);
}
function startCountdown(r,m,t,leader,direct) {
  const reserved = search?.ticket;
  cancelSearch(); clearInput();
  // 유배지 포인트 오목을 제외하면 선공은 대결마다 무작위. 두 쪽의 예약 확인 전에는 이동 신호에서 선택을 지우지 않는다.
  const me = leader === !!(m.g & 1) ? 1 : 2;
  S = {phase:'count', op:r.id, opName:playerName(r), opNick:r.nick, opLook:r.look, leader, me, g:m.g, kind:m.kind,
    channel:NET.channel, t0:t, seen:t, next:0, confirmed:leader, direct};
  // Freeze elapsed stay once; the two performance clocks have different origins.
  if (S.kind==='point') S.stay=exileSince===null ? 0 : Math.max(0,Math.floor(t-exileSince));
  if (!leader && !direct) {
    NET.wait = S.kind; NET.ticket = reserved;
    S.reservation = {fromTicket:reserved.nonce,toTicket:m.fromTicket};
  }
  const mySchool = school.public && school.id;
  if (S.kind !== 'equation' && mySchool && r.school) {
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
  if (!confirmed) return sendDirect(op,{t:S.direct?'accept':'paired',g,kind,channel,...S.reservation});
  const info = rank?.me ? {uid:rank.me, match:rank.match, mySchool:rank.mySchool, opSchool:rank.opSchool} : null;
  sendDirect(op,{t:'ready',version:version(kind),g,stay:S.stay,lamb:!!P.lamb,done:!!done, ack:S.phase === 'play', ...info});
}
function ready(m) {
  if (S.phase === 'play') {
    if (m.done && !m.ack && now()-S.started < 5000) signal();
    return;
  }
  if (S.phase !== 'count') return;
  if (m.version!==version(S.kind)) { close(); notify('게임 버전이 달라요. 두 사람 모두 새로고침해 주세요.'); return; }
  // 이동 신호보다 늦게 받은 변신도 대결 준비 시점에 확정한다. 구버전은 기존 이동 정보 사용.
  if (typeof m.lamb==='boolean') {
    S.opLamb=m.lamb;
    S.opName=playerName({nick:S.opNick,lamb:m.lamb});
  }
  if (S.kind==='point') {
    if (!Number.isSafeInteger(m.stay) || m.stay<0 || (S.peerStay!==undefined && S.peerStay!==m.stay)) return;
    S.peerStay=m.stay;
    if (S.stay!==m.stay) S.me=S.stay>m.stay ? 1 : 2;
  }
  S.confirmed = true; NET.wait = ''; NET.ticket = null;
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
  closeBoard();
  el.card.inert=false;
  if (S.kind==='gugu') stopGuguBattle();
  if (S.phase !== 'play') S.rank = null;
  else cooldown.set(S.op,now()+15000);
  S.memory?.destroy(); S.memory = null;
  if (S.phase === 'play') {
    stopSounds();
    if (typeof S.won === 'boolean') cue(S.won ? 'win' : 'lose');
    else if (title === '비겼어요!') cue('draw');
  }
  S.phase = 'over'; S.title = title; S.msg = msg; render();
}
function close(tell = true) {
  if (['play','practice','over'].includes(S?.phase)) stopSounds();
  if (S?.phase === 'asked') inbox.rest(now());
  if (S?.phase === 'practice') tell = false;
  closeBoard();
  if (tell && S && S.phase !== 'pick' && S.phase !== 'over') sendDirect(S.op, { t: 'quit', g: S.g });
  if (S?.phase === 'count') { NET.wait = ''; NET.ticket = null; }
  S?.memory?.destroy();
  S = null; show(false);
}

// ── 대국 ──
const turn = () => S.clock.player;
function sendMove() {
  sendDirect(S.op,{t:'mv',g:S.g,...S.clock.packet()});
}
function place(i) {
  if (S?.point && S.phase === 'play' && S.point.select(i)) { cue('select'); return render(); }
  if (S?.phase !== 'play' || !S.clock || turn() !== S.me || !S.clock.place(i,now())) return;
  sendMove(); after();
}
function after() {
  const {winner:w,passed,loser}=S.clock;
  if (passed) S.rank=null;
  if (loser) return timeout(loser);
  if (w === 3) end('빈자리가 없어요.', '비겼어요!');
  else if (w) completed(w === S.me);
  else { cue(turn() === S.me ? 'turn' : passed ? 'miss' : 'move'); render(); }
}

// A missing heartbeat alone cannot identify the disconnected side. Only award
// a forfeit on a departure signal while our own connection stayed up.
onPeerDeparture(id=>{
  if (S?.phase==='play' && S.point && S.op===id && netOnline()) {
    pointLoss('peer',now());
  }
});
function pointLoss(side,t) {
  S.lostAt ??= t; S.rank=null;
  S.loss = S.loss && S.loss!==side ? 'unknown' : side;
}
function pointRecovery(t) {
  // Joining a room does not prove that the other player is reachable again.
  if (!netOnline()) pointLoss('local',t);
  const lost=S.lostAt;
  if (lost==null) return false;
  if (t-lost>=RECOVERY) {
    if (S.loss==='unknown') disconnect();
    else result(S.loss==='peer',S.loss==='peer' ? '상대가 15초 동안 돌아오지 않아 기권했어요.' : '15초 동안 연결이 복구되지 않아 기권했어요.');
  } else {
    el.clock.textContent=`연결 복구 대기 · ${Math.ceil((lost+RECOVERY-t)/1000)}초`;
    if (t-lastHb>1000 && netOnline()) { lastHb=t; sendPoint(); }
  }
  return true;
}
onDirect((m) => {
  if (m.t === 'bell') return bell?.receive(m);
  if (m.t === 'garden') return carrot?.receive(m);
  // 대결 안내와 결과에도 상대가 보낸 문자열을 표시하지 않는다.
  if (!Number.isInteger(m.from) || !Number.isInteger(m.g)) return;
  if (m.t === 'ask' || m.t === 'accept' || m.t === 'join-ok') return invitation(m);
  if (m.t === 'pair' || m.t === 'paired') return pair(m);
  // 결과를 닫아도 유실된 마지막 수신 확인은 짧게 복구한다. 확인끼리 왕복하지 않는다.
  if (pointReceipt && m.t==='pt' && pointReceipt.g===m.g && pointReceipt.op===m.from && now()<pointReceipt.until) {
    if (!m.replay && m.r===pointReceipt.packet.r) sendDirect(m.from,{t:'pt',g:m.g,...pointReceipt.packet,replay:true});
    return;
  }
  if (boardReceipt && m.t === boardReceipt.kind && boardReceipt.g === m.g && boardReceipt.op === m.from && now() < boardReceipt.until) {
    if (!m.data?.ack && m.data?.key === boardReceipt.game.key) sendBoard(boardReceipt,now());
    return;
  }
  if (receipt && receipt.g===m.g && receipt.op===m.from && now()<receipt.until) {
    if (m.t==='resign') sendDirect(m.from,{t:'ackResign',g:m.g});
    return;
  }
  if (!S || m.g !== S.g || m.from !== S.op || S.phase === 'over') return;
  if (pending()) {
    if (m.t === 'quit' || (m.t === 'unavailable' && S.phase === 'asking')) dismiss(false);
    return;
  }
  if (S.phase==='play' && S.point) {
    if (m.t==='leavePoint') return pointLoss('peer',now());
    if (S.lostAt!=null) {
      const t=now();
      const resumed=m.t==='pt' && Number.isSafeInteger(m.r) && m.r>0 && Math.abs(m.r-S.point.round)<=1;
      if (!netOnline() || t-S.lostAt>=RECOVERY || !(resumed || m.t==='resign' || m.t==='ackResign' || m.t==='quit')) {
        pointRecovery(t); return;
      }
      S.lostAt=S.loss=null; S.seen=t;
      if (resumed) sendPoint();
    }
  }
  if (S.phase === 'play' && now() - S.seen > RECOVERY) return disconnect();
  if (S.phase === 'play' && S.boardGame) {
    if (m.t === 'ready') return ready(m);
    if (m.t === 'quit') return end('연결이 끊겨 승패 없이 종료했어요.');
    if (m.t === S.kind && netOnline()) receiveBoard(m.data,now());
    return;
  }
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
    else if (Number.isFinite(m.at) && m.at>S.opSubmit && m.at<150000 && m.at<=now()-S.started+GRACE) {
      S.opSubmit=m.at; S.opPoints=m.v;
    }
    judgeGugu();
  } else if (m.t === 'rp' && S.kind === 'rps' && S.phase === 'play') {
    if (m.r === S.round && now()<S.until+GRACE && S.opHand<0 && Number.isInteger(m.h) && m.h>=0 && m.h<3) { S.opHand = m.h; judgeRps(); }
    else if (m.r===S.previousHand?.r && S.previousHand && !m.replay) sendDirect(S.op,{...S.previousHand,replay:true});
  } else if (S.clock && m.t==='mv' && turn()!==S.me && S.clock.receive(m,now())) {
    after();
  }
});


// 포인트 오목: 마지막 배분 전송이 유실되면 한 라운드 뒤에서도 복구한다.
function sendPoint(packet = S.point.packet()) {
  sendDirect(S.op, { t:'pt', g:S.g, ...packet });
}
function confirmPoint() {
  if (S?.phase === 'play' && S.point?.confirm(now())) { cue(S.point.locked ? 'move' : 'turn'); sendPoint(); render(); }
}
// 기권은 취소·접속 종료와 다른 신호다. 결과창을 닫은 뒤에도 짧게 수신 확인한다.
let receipt, pointReceipt;
function canResign() {
  return S?.phase==='play' && !S.resigning && !S.memory?.settled && !S.boardGame?.outcome;
}
function askResign() {
  if (canResign() && !el.confirm.open) el.confirm.showModal();
}
function resign() {
  if (!canResign()) { el.confirm.close(); return; }
  if (S.boardGame) {
    el.confirm.close();
    const t = now();
    if (t-S.seen > RECOVERY) return disconnect();
    S.boardGame.resign(t);
    return boardTick(t,true);
  }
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
  const who=loser===S.me?'내가':'상대가';
  const why='차례를 두 번 연속 놓쳤어요.';
  result(loser!==S.me,`${who} ${why}`);
}
function receivePoint(m) {
  const game = S.point;
  if (m.r === game.previous?.r && game.previous) {
    if (!m.replay) sendPoint({ ...game.previous, replay:true });
    return;
  }
  const bidding = game.bidding;
  if (game.receive(m,now())) {
    if (!bidding && game.bidding) cue('turn');
    if (game.dirty) S.rank=null;
    sendPoint(); render();
  }
}
function pointChanged(s) {
  if (S!==s || s.phase!=='play' || s.resigning) return;
  const game=s.point;
  if (game.failed) {
    sendDirect(s.op,{t:'quit',g:s.g});
    return end('비공개 배분 결과를 확인할 수 없어 승패 없이 종료했어요.');
  }
  if (game.dirty) s.rank=null;
  if (!game.outcome) {
    if (game.previous && s.sentRound!==game.previous.r) {
      s.sentRound=game.previous.r;
      cue(game.picking ? 'turn' : 'move');
      sendPoint({...game.previous,replay:true});
    }
    sendPoint(); return render();
  }
  pointReceipt={op:s.op,g:s.g,packet:game.previous,until:now()+RECOVERY};
  sendPoint({...game.previous,replay:true});
  const score=`오목 수 · 흑 ${game.counts[1]}줄 : 백 ${game.counts[2]}줄`;
  if (game.outcome===3) end(game.lines.length ? score : '연속한 빈 세 자리가 없어요.', '비겼어요!');
  else completed(game.outcome===s.me,score);
}

// ── 승패 → 세계 이동 ──
// 학교 순위에는 정상 승부만 보고한다. 기권·시간패는 개인 결과만 반영한다.
function completed(win, extra) {
  if (S.rank?.me && S.rank.op && netOnline() && now() - S.seen <= RECOVERY) {
    void reportWin({ ...S.rank, kind: S.kind, win, reason:S.boardGame?.outcome?.result });
  }
  result(win, extra);
}
function result(win, extra = '') {
  if (S?.phase!=='play') return;
  S.won = win; S.eliminated = !win && CUR.W.NAME === 'exile';
  end([extra, fate(win)].filter(Boolean).join('\n'), win ? '이겼어요!' : '아쉽게 졌어요');
}
// ── 체스·바둑·그레이트 킹덤: 독립 화면을 띄우되 대결 잠금과 도감, 기권 확인은 그대로 쓴다. ──
let boardReceipt;
function practiceBoard(kind) {
  S = {kind,phase:'practice'};
  launchBoard(S);
  cue('start');
}
// 내 자리부터 고정한다. 흑백·공수 순서가 바뀌어도 각자의 외형을 유지한다.
function duelPlayers(s) {
  const peer=s.op===undefined ? null : REMOTE.find(r=>r.alive && r.id===s.op);
  const look=peer?.look ?? s.opLook;
  return {looks:[LOOK,look<192 ? look : (LOOK^37)],lambs:[!!P.lamb,s.opLamb ?? !!peer?.lamb]};
}
function launchBoard(s) {
  const solo = s.phase === 'practice';
  clearInput(); show(true);
  // 기존 메뉴의 Tab 순환은 grid일 때만 동작한다. 대국 화면이 초점을 관리한다.
  el.wrap.style.display = 'flex';
  el.wrap.inert = true;
  el.card.inert = true;
  el.card.hidden = true;
  const baduk = s.kind === 'baduk', kingdom = s.kind === 'kingdom', baseball = s.kind === 'baseball';
  if (!solo && s.kind !== 'equation') {
    s.boardGame = baseball
      ? new BaseballDuel(s.me, s.g, now(), () => { if (S === s && s.phase === 'play') baseballChanged(s); })
      : kingdom ? new KingdomGame(s.me,now()) : baduk ? new BadukGame(s.me,now()) : new ChessGame(s.me === 1 ? 'w' : 'b',now());
  }
  const onExit = () => {
    if (S !== s || !s.screen) return;
    if (solo) close(false);
    else askResign();
  };
  const onMove = move => {
    if (S !== s || s.phase !== 'play' || el.confirm.open || P.help) return;
    const t = now();
    if (t-s.seen > RECOVERY) return disconnect();
    if (s.boardGame.move(move,t)) boardTick(t,true);
  };
  const {looks,lambs}=duelPlayers(s);
  if (s.kind === 'equation') {
    const options = {onExit, looks, lambs, myName:nickText(NICK.code,P.lamb), opName:s.opName};
    if (solo) {
      s.practice = true;
      s.screen = openEquationPractice(options, (secret, rounds) => {
        s.finishTimer = setTimeout(() => {
          if (S === s) end(`${rounds}차례 만에 ${secret} 찾기 성공!`, '모두 초록이에요!');
        }, 900);
      });
      return;
    }
    const active = () => S === s && s.phase === 'play' && !s.settled;
    const game = s.boardGame = new EquationDuel(s.me, s.g, now(), () => {
      if (active()) boardTick(now(), true);
    });
    const act = action => {
      if (!active() || el.confirm.open || P.help) return false;
      const t = now();
      if (t-s.seen > RECOVERY) { disconnect(); return false; }
      const accepted = action(t);
      if (active()) boardTick(t,true);
      return accepted;
    };
    s.screen = openEquation({...options, onDraft:str => game.draft(str),
      onSubmit:str => act(t => game.submit(str,t)), onAgree:() => act(t => game.agree(t))});
    return boardTick(now(),true);
  }
  s.screen = baseball
    ? openBaseball({
        solo, onExit, looks, lambs, opName: solo ? '' : s.opName,
        onSecret: digits => {
          if (S !== s || s.phase !== 'play' || el.confirm.open || P.help) return;
          const t = now(); if (t - s.seen > RECOVERY) return disconnect();
          if (s.boardGame.setSecret(digits, t)) boardTick(t, true);
        },
        onGuess: digits => {
          if (S !== s || s.phase !== 'play' || el.confirm.open || P.help) return;
          const t = now(); if (t - s.seen > RECOVERY) return disconnect();
          if (s.boardGame.guess(digits, t)) boardTick(t, true);
        },
      })
    : (kingdom ? openKingdom : baduk ? openBaduk : openChess)({solo,onExit,looks,lambs,onMove,side:s.boardGame?.side,position:s.boardGame?.position});
  if (!solo) boardTick(now(),true);
}
function closeBoard() {
  if (S?.finishTimer) { clearTimeout(S.finishTimer); S.finishTimer = 0; }
  if (!S?.screen) return;
  const screen = S.screen;
  S.screen = null;
  screen.close(); clearInput();
  el.wrap.inert = false;
  el.card.hidden = el.card.inert = false;
}
function baseballChanged(s) {
  if (S !== s || s.phase !== 'play' || !s.boardGame) return;
  const t = now();
  if (s.boardGame.dirty) s.rank = null;
  if (s.boardGame.confirmed) return settleBaseball(s, t);
  boardTick(t, true);
}
function settleBaseball(s, t) {
  if (S !== s || s.settled || s.phase !== 'play') return;
  s.settled = true;
  const game = s.boardGame;
  boardReceipt = { op: s.op, g: s.g, kind: 'baseball', game, until: t + RECOVERY };
  sendBoard(boardReceipt, t);
  el.confirm.close();
  s.screen?.update({ ...game.view(t), finished: true });
  const done = () => {
    if (S !== s || s.phase !== 'play') return;
    closeBoard();
    const { result: reason, winner } = game.outcome, won = winner === game.side;
    const text = baseballSummary(game);
    if (reason === 'homerun') return game.dirty ? result(won, text) : completed(won, text);
    if (reason === 'draw_hr' || reason === 'draw_9') return end(text, '비겼어요!');
    if (reason === 'void' || reason === 'idle') return end(text);
    if (reason === 'resign') return !winner ? end(text) : result(won, text);
    if (reason === 'forfeit') return result(won, text);
    end(text);
  };
  const immediate = ['resign', 'void', 'idle', 'forfeit'].includes(game.outcome.result);
  if (immediate) done();
  else s.finishTimer = setTimeout(done, 1100);
}
function settleEquation(s,t) {
  const game = s.boardGame;
  s.settled = true;
  boardReceipt = {op:s.op,g:s.g,kind:s.kind,game,until:t+RECOVERY};
  sendBoard(boardReceipt,t);
  el.confirm.close();
  const {result:reason,winner} = game.outcome;
  const won = winner === game.side;
  if (reason === 'agree') return end('둘이 함께 수업을 마쳤어요. 승패는 없어요.');
  if (reason === 'idle') return end('두 차례 연속 둘 다 제출하지 않아 승패 없이 마쳤어요.');
  if (reason === 'resign') return winner ? result(won,won ? '상대가 기권했어요.' : '기권했어요.') : end('둘 다 기권했어요.');
  if (reason !== 'solve' || !winner) return end('두 사람의 기록이 일치하지 않아 승패 없이 마쳤어요.');
  s.screen.update(game.view(t));
  const text = `상대 식  ${game.peerSecret}  ·  내 추측  ${game.history.at(-1)?.guess || '미제출'}\n내 식  ${game.mySecret}  ·  상대 추측  ${game.peerHistory.at(-1)?.guess || '미제출'}`;
  s.finishTimer = setTimeout(() => { if (S === s) result(won,text); }, 1200);
}
function sendBoard({op,g,kind,game},t) {
  sendDirect(op,{t:kind,g,data:game.packet(t)});
}
function boardTick(t,force=false) {
  if (S.settled) return;
  const game = S.boardGame;
  if (game.expire(t)) force = true;
  if (S.kind === 'equation' && game.confirmed) return settleEquation(S,t);
  if (game.outcome && !S.settling) {
    S.settling = t;
    el.confirm.close();
  }
  if (S.settling && t-S.settling > RECOVERY) return disconnect();
  if (force || t-lastHb >= (game.outcome || !game.synced ? 350 : 2000)) {
    lastHb = t;
    if (netOnline()) sendBoard({op:S.op,g:S.g,kind:S.kind,game},t);
  }
  if (force || t >= (S.paintAt ?? 0)) {
    S.paintAt = t+100;
    S.screen.update({...game.view(t),finished:!!game.outcome});
  }
}
function receiveBoard(data,t) {
  const game = S.boardGame, before = game.position;
  if (S.settling && t-S.settling > RECOVERY) return disconnect();
  if (!game.receive(data,t)) return;
  S.seen = t;
  if (S.kind === 'equation') return boardTick(t,before !== game.position);
  if (S.kind === 'baseball') {
    if (game.dirty) S.rank = null;
    if (game.confirmed) return settleBaseball(S, t);
    return boardTick(t, true);
  }
  if (!game.confirmed) return boardTick(t,before !== game.position);
  boardReceipt = {op:S.op,g:S.g,kind:S.kind,game,until:t+RECOVERY};
  sendBoard(boardReceipt,t);
  el.confirm.close(); closeBoard();
  const {result:reason,winner} = game.outcome, won = winner === game.side;
  if (S.kind === 'kingdom') {
    if (reason === 'empty') return end(kingdomText(game.position));
    if (reason === 'capture' || reason === 'area') return completed(won,kingdomText(game.position));
  }
  if (reason === 'empty') return end('두 색 모두 돌을 놓기 전이라 승패 없이 마쳤어요.');
  if (reason === 'score') return completed(won,scoreText(game.position));
  if (reason === 'mate') return completed(won,won ? '체크메이트!' : '상대가 체크메이트했어요.');
  if (reason === 'idle') return end('첫 수를 두기 전에 시간이 끝나 승패 없이 마쳤어요.');
  if (reason === 'resign') {
    if (!winner) return end('두 사람이 동시에 기권했어요.');
    return result(won,won ? '상대가 기권했어요.' : '기권했어요.');
  }
  if (winner) return result(won,`${won?'상대가':'내가'} 90초 안에 수를 두지 못했어요.`);
  const draws = {
    stalemate:'체크는 아니지만 둘 수 있는 수가 없어요. 스테일메이트예요.',
    material:'남은 말로는 어느 쪽도 체크메이트할 수 없어요.',
    repetition:'같은 국면이 세 번 나왔어요.',
    fifty:'서로 50수 동안 폰을 움직이거나 말을 잡지 않았어요.',
    time:'90초가 지났지만 상대편이 체크메이트할 수 없는 국면이라 무승부예요.'
  };
  end(draws[reason],'비겼어요!');
}

// ── 종목 시작 ──
function begin() {
  cue('start');
  S.seen = now();
  if (['chess','baduk','kingdom','baseball','equation'].includes(S.kind)) return launchBoard(S);
  if (S.kind === 'gugu') {
    S.myScore = null; S.opScore = null;
    S.myPoints=S.opPoints=S.mySubmit=S.opSubmit=0;
    show(false);
    const s = S;
    guguBattle(S.g, `19단 ${matchLabel()} · ${S.opName || '친구'}`, (v) => {
      if (S !== s || s.phase !== 'play') return;
      S.myScore = v; sendDirect(S.op, { t: 'sc', g: S.g, v });
      render(); judgeGugu();
    },{
      onSubmit(points) {
        s.mySubmit=now()-s.started; s.myPoints=points;
        sendProgress(); judgeGugu();
      },
      onResign:resign
    });
    return;
  }
  if (S.kind === 'omok') S.clock=new OmokGame(now(),15);
  if (S.kind === 'point') {
    const s=S;
    s.point=new PointGame(s.me,now(),()=>pointChanged(s));
  }
  if (S.kind === 'rps') { S.until=now()+HAND_MS; S.round = 1; S.win = 0; S.lose = 0; S.myHand = -1; S.opHand = -1; S.log = []; }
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
  const t = `나 ${a}점 : ${b}점 ${S.opName || '친구'}`;
  if (a===b) end(t, '비겼어요!'); else completed(a>b,t);
}
function hand(h) {
  if (!S || S.kind !== 'rps' || S.phase !== 'play' || S.myHand >= 0) return;
  if (now()>=S.until) return;
  if (S.opHand < 0) cue('select');
  S.myHand = h; sendDirect(S.op, { t: 'rp', g: S.g, r: S.round, h }); judgeRps();
}
function judgeRps(timedOut=false) {
  if (!timedOut && S.myHand < 0) return;
  if (!timedOut && S.opHand < 0) return render();
  if (timedOut) S.rank=null;
  const r=rpsHand(S.myHand,S.opHand);
  // 전송용 번호만 매번 올린다. 둘 다 놓쳐 다시 하는 판은 7판 제한에서 제외한다.
  S.previousHand=S.myHand<0 ? null : {t:'rp',g:S.g,r:S.round,h:S.myHand};
  if (r===null && S.retry) return end('두 판 연속 아무도 내지 않아 승패 없이 마쳤어요.');
  S.retry=r===null;
  if (r==='승') S.win++; else if (r==='패') S.lose++;
  if (r!==null) S.log.push({ round:S.log.length+1, me:S.myHand, op:S.opHand, result:r });
  S.round++; S.myHand = -1; S.opHand = -1; S.until=now()+HAND_MS;
  const won=rpsResult(S.win,S.lose,S.log.length);
  if (won===null) end('7판을 마쳤어요.', '비겼어요!');
  else if (won!==undefined) completed(won);
  else { cue(r==='승' ? 'hit' : r==='패' || r===null ? 'miss' : 'draw'); render(); }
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
    onPass() {
      if (S!==s || !s.rank) return;
      s.rank=null;
      el.tag.textContent=`${matchLabel()} · ${op}`;
    },
    onBothIdle() {
      if (S===s && s.phase==='play') s.memoryLoser=3;
    },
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
  const label=h=>h<0?'미제출':`${art(HANDS[h])}${RPS[h]}`;
  el.extra.innerHTML = score + (last ? `<div class="history">${last.round}판 · 나 ${label(last.me)}
    : 상대 ${label(last.op)} <b>${last.result}</b></div>` : '');
  if (S.phase === 'over' && S.log.length > 1) {
    const rounds = document.createElement('div'); rounds.className = 'rounds';
    for (const r of S.log) {
      const item = document.createElement('span');
      item.textContent = `${r.round}판 ${RPS[r.me]??'미제출'} : ${RPS[r.op]??'미제출'} · ${r.result}`;
      rounds.appendChild(item);
    }
    el.extra.appendChild(rounds);
  }
}
function players(op) {
  const stone = (black) => `<i class="${black ? '' : 'white'}" role="img" aria-label="${black ? '흑돌' : '백돌'}"></i>`;
  el.tag.innerHTML = `<div class="players"><span>${stone(S.me === 1)}나 · ${nickText(NICK.code, P.lamb) || '나'}</span>VS<span>${stone(S.me === 2)}${op}</span></div>`;
}
function render() {
  if (!S) return show(false);
  show(true);
  const op = S.opName || '친구', playing = S.phase === 'play';
  const board = !!S.point || S.kind === 'omok' && (playing || (S.phase === 'over' && S.clock?.stones.length > 0));
  const hadBoardFocus = document.activeElement === el.c;
  el.time.hidden=true; el.card.inert=playing && !!S.resigning;
  el.card.dataset.mode = playing ? S.kind : S.phase;
  el.card.classList.toggle('board', board);
  el.card.classList.toggle('point', !!S.point);
  el.tag.classList.toggle('match', board && playing);
  if (!board || table?.session!==S) closeTable();
  el.wrap.classList.toggle('table-open',board);
  el.card.classList.toggle('bidding',!!(playing && S.point?.bidding));
  el.card.classList.toggle('finished',board && !playing);
  if (board && !table) {
    const s=S,{looks,lambs}=duelPlayers(s);
    const allowed=()=>S===s && s.phase==='play' && !s.resigning && !el.confirm.open && !P.help;
    table=openTable(el,s,looks,place,allowed,button,lambs);
  }
  el.b.replaceChildren(); el.extra.replaceChildren();
  el.inbox.hidden = S.phase !== 'pick' || S.op !== undefined;
  el.sound.hidden = el.inbox.hidden;
  if (!el.sound.hidden) el.sound.setAttribute('aria-checked', String(soundOn()));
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
    const recruit = button(KINDS.carrot, () => pick('carrot'), 'recruit');
    recruit.dataset.kind = 'carrot';
    recruit.setAttribute('aria-label', KINDS.carrot);
    recruit.innerHTML = `${carrotBadge}<span>${KINDS.carrot}</span><small>3~8인 모집</small><em></em>`;
    const solos = document.createElement('div'); solos.className = 'solos'; el.b.append(solos);
    const bellBadge = `<svg viewBox="0 0 100 100" aria-hidden="true" stroke="#64352a" stroke-width="5" stroke-linejoin="round">
      <path fill="#e69539" d="M50 37V19m-9 0h18" stroke-linecap="round"/><path fill="#ffbe3e" d="M12 68a38 38 0 0 1 76 0Z"/>
      <path d="M27 54Q32 43 43 42" fill="none" stroke="#fffbd7" stroke-width="8" stroke-linecap="round"/>
      <rect x="6" y="67" width="88" height="16" rx="8" fill="#a45b49"/></svg>`;
    const bellURL = location.protocol === 'file:' ? 'https://arthong1.github.io/rabbit-heaven/halli-galli/' : './halli-galli/';
    const openBell = () => location.assign(bellURL+(P.lamb?'?lamb=1':''));
    const onlineBell = button('할리갈리', () => pick('bell'), 'recruit bell-online');
    onlineBell.dataset.kind = 'bell';
    onlineBell.setAttribute('aria-label','할리갈리 온라인 대결');
    onlineBell.innerHTML = `${bellBadge}<span>할리갈리</span><small>2~4인 모집</small><em></em>`;
    solos.before(onlineBell);
    updateCounts(now());
    for (const [title, icon, style, launch] of [['할리갈리',bellBadge,'bell',openBell],['수식 신호등',equationBadge(),'equation',()=>practiceBoard('equation')],['숫자 야구',baseballBadge(),'baseball',()=>practiceBoard('baseball')],['19단',art('gugu'),'mint',el.solo],['동물 메모리',memoryBadge,'memory',el.memory],['체스 연습',chessBadge(),'chess',()=>practiceBoard('chess')],['바둑 연습',badukBadge(),'baduk',()=>practiceBoard('baduk')]]) {
      const b = button(title, () => { cancelSearch(); close(); launch(); }, style, solos);
      b.innerHTML = `${icon}<span><small>혼자 하기</small> ${title}</span>`;
    }
    const local = button('그레이트 킹덤 · 한 기기 2인', () => {
      cancelSearch(); close();
      location.assign((location.protocol === 'file:' ? 'https://arthong1.github.io/rabbit-heaven/great-kingdom/' : './great-kingdom/')+(P.lamb?'?lamb=1':''));
    }, 'local-play');
    local.setAttribute('aria-label','그레이트 킹덤 한 기기 2인');
    button('게임 도감', null).dataset.guide = '';
    button('닫기', close);
  } else if (S.phase === 'count') {
    el.h.textContent = '친구를 찾았어요!';
    el.p.textContent = `${withPlayer(op)} 함께 해요.`;
    el.extra.innerHTML = iconFor(S.kind) + stakes + '<div class="timer"><i aria-hidden="true"></i><span></span></div>';
    el.timer = el.extra.querySelector('.timer');
    button('취소',close,'mint');
  } else if (playing && S.kind === 'memory') {
    memoryPanel(op);
  } else if (playing && S.point) {
    pointPanel(el,S,button,confirmPoint,askResign,table.highlight,op);
  } else if (playing && S.kind === 'gugu') {
    el.tag.textContent = '19단 대결';
    el.h.textContent = `내 점수 ${S.myScore}점`;
    el.p.textContent = `${subject(op)} 끝내길 기다리고 있어요.`;
    button('기권',askResign);
    el.extra.innerHTML = art('gugu');
  } else if (playing && S.kind === 'rps') {
    el.tag.textContent = `${S.log.length+1}/7판 · 2선승`;
    el.h.textContent = '가위바위보';
    el.p.textContent = S.myHand >= 0 ? `${RPS[S.myHand]} 선택! 상대를 기다리고 있어요.` : S.retry ? '둘 다 놓쳤어요. 이번엔 꼭 내요!' : '낼 손을 골라 주세요!';
    rpsScore(op); choices(true);
    button('기권',askResign);
    button('규칙', null).dataset.guide = '';
  } else if (playing) {
    players(op);
    el.h.textContent = `${turn()===S.me?'내':'상대'} 차례 · ${turn()===1?'흑돌':'백돌'}`;
    if (S.clock.missed[S.me]) el.p.textContent = turn()===S.me ? '이번에도 놓치면 져요. 돌을 놓아 주세요!' : '친구 차례로 넘어갔어요. 다음 내 차례에는 꼭 놓아요!';
    else if (S.clock.passed) el.p.textContent = '친구가 시간을 다 써서 내 차례가 됐어요.';
    else el.p.textContent = turn() === S.me ? '빈 교차점을 눌러 돌을 놓으세요.' : '돌 다섯 개를 먼저 이으면 승리!';
    button('규칙', null).dataset.guide = '';
    button('기권',askResign);
  } else {
    el.tag.textContent = S.practice ? '수식 신호등 · 혼자 하기' : `${KINDS[S.kind]} ${matchLabel()} · ${op}`;
    el.h.textContent = S.title;
    el.p.textContent = S.msg;
    if (S.log) rpsScore(op);
    else if (!board) el.extra.innerHTML = iconFor(S.won ? 'cup' : S.kind);
    if (S.practice) button('다시 연습하기', () => { close(false); practiceBoard('equation'); }, 'mint');
    else if (!S.eliminated) button('한 번 더 찾기', () => pick(S.kind), 'mint');
    button('닫기', close, 'y');
  }
  if (playing) el.tag.prepend(matchLabel() + (S.kind === 'omok' ? '' : ' · '));
  if (board) {
    table.sync();
    table.draw();
  }
  if (!(hadBoardFocus && board && playing)) el.h.focus({ preventScroll: true });
}

function clockText(left, text, hint) {
  el.time.hidden=false;
  const urgent=left<=10;
  const value=left<=0?'시간 종료 · 확인 중':text+(urgent && hint?' · '+hint:'');
  if (el.time.textContent!==value) {
    el.time.textContent=value;
    el.time.classList.toggle('urgent',urgent);
  }
}
function playTick(t) {
  if (S.point && !S.resigning && pointRecovery(t)) return;
  if (t-S.seen>RECOVERY) return disconnect();
  if (S.boardGame) return boardTick(t);
  if (S.resigning) {
    if (t-S.resigning>GRACE) return result(false,'기권했어요.');
    if (t-lastHb>250) { lastHb=t; sendDirect(S.op,{t:'resign',g:S.g}); }
    return;
  }
  if (t-lastHb>2500) {
    lastHb=t;
    if (S.memory && !S.memoryLoser) S.memory.sync();
    else if (S.point) sendPoint();
    else if (S.clock) sendMove();
    else if (S.kind==='gugu') sendProgress();
    else if (S.kind==='rps' && S.myHand>=0) sendDirect(S.op,{t:'rp',g:S.g,r:S.round,h:S.myHand});
    else sendDirect(S.op,{t:'hb',g:S.g});
  }
  if (S.clock) {
    const c=S.clock, mine=turn()===S.me, left=seconds(c.deadline-t);
    if (c.loser) return timeout(c.loser);
    const hint=c.missed[S.me]?'이번엔 꼭 놓아요!':'곧 친구 차례예요!';
    clockText(left,`${mine?'내 차례':'상대 차례'} ${left}초`,mine && hint);
    if (t>=c.deadline+(mine?0:GRACE) && netOnline() && t-S.seen<=5500 && c.pass(t)) {
      sendMove(); after();
    }
  } else if (S.point) {
    const game=S.point;
    const changed=game.autoConfirm(t);
    if (game.dirty) S.rank=null;
    if (changed) { sendPoint(); render(); }
    pointClock(el,game,t);
    if (t>game.deadline+RECOVERY) return disconnect();
  } else if (S.kind==='rps') {
    const left=seconds(S.until-t);
    clockText(left,`${S.myHand<0?'선택':'상대 대기'} ${left}초`,S.myHand<0 && '낼 손을 골라요!');
    if (t>=S.until+GRACE && netOnline() && t-S.seen<=5500) judgeRps(true);
  } else if (S.kind==='gugu') {
    // 풀이 속도는 상대를 막지 않는다. 전체 경기 종료 후 결과 동기화만 제한한다.
    if (t>S.started+150000+RECOVERY) return disconnect();
  } else if (S.memoryLoser) timeout(S.memoryLoser);
}
export function omokUpdate(t) {
  if (CUR.W.NAME==='exile') exileSince ??= t;
  else exileSince=null;
  if (bell?.active) return bell.tick(t);
  if (carrot?.active) {
    carrot.tick(t);
    if (pending()) return inviteTick(t);
    if (t-lastNear >= 250) { lastNear = t; promptInvite(t); }
    return;
  }
  if (pending()) return inviteTick(t);
  if (search) updateSearch(t);
  if (S) {
    if (S.rank && (!netOnline() || (S.phase === 'play' && t-S.seen > RECOVERY))) S.rank = null;
    if (S.phase === 'count') return countdown(t);
    if (S.phase === 'play') playTick(now());
  }
  if (t - lastNear < 250) return; lastNear = t;
  if (S?.phase === 'pick') updateCounts(t);
  promptInvite(t);
  for (const [id,until] of cooldown) if (t >= until) cooldown.delete(id);
}
export function initOmok(solo, memory) {
  ui(); bell = initBell(el,show); carrot = initCarrot(el,show,openGames); el.solo = solo; el.memory = memory;
  addEventListener('keydown', (e) => {
    if (e.code === 'KeyE' && !e.repeat && !e.metaKey && !e.altKey && !e.ctrlKey) openGames();
    if (e.code === 'Escape' && !e.defaultPrevented && !e.repeat && !el.confirm.open) {
      if (S?.screen) { e.preventDefault(); e.stopImmediatePropagation(); }
      escapeDuel();
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && (S?.phase === 'count' || pending())) close();
    if (search) updateSearch(now());
  });
  addEventListener('pagehide', () => {
    if (pending() || S?.phase === 'practice') close();
    if (bell.active) bell.stop();
    if (carrot.active) carrot.stop();
    cancelSearch();
    if (!S || S.phase === 'pick' || S.phase === 'over') return;
    S.rank = null;
    sendDirect(S.op, { t: S.point ? 'leavePoint' : 'quit', g: S.g });
    end('대결이 취소됐어요.');
  });
  return openGames;
}
