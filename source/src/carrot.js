import {cue,stopSounds} from './game-sound.js';
import {CUR} from './realm.js';
import {fate} from './fate.js';
import {carrotRank} from './carrot-rank.js';
import {P, CAM, clearInput} from './player.js';
import {NET, REMOTE, netOnline, sendDirect} from './net.js';
import {NICK, playerName} from './names.js';
import {school} from './ranking.js';
import {notify} from './game-ui.js';
import {elapsed} from './match.js';
import {Party} from './party.js';
import {Rounds, PICK_SECONDS} from './carrot-rounds.js';
import {carrotBadge} from './carrot-art.js';
import {createCarrotUI} from './carrot-ui.js';

const css=`
#ok .card[data-mode=carrot]>:not(#harvest){display:none!important}
#ok .card:not([data-mode=carrot])>#harvest{display:none}
#ok .card[data-mode=carrot]{gap:0;width:min(94vw,540px);padding:clamp(14px,3vmin,28px)}
#ok .patch{display:grid;gap:clamp(12px,2.3vh,20px);font-size:clamp(15px,2.3vmin,19px);line-height:1.45}
#ok .patch h2{margin:0;font-size:1.65em;font-weight:950;color:var(--gold);outline:none}
#ok .patch p{margin:0;color:#eeeaff}
#ok .patch svg{vertical-align:middle;width:clamp(52px,9vmin,85px);margin-right:10px}
#ok .patch .caps{display:grid;grid-template-columns:repeat(3,1fr);gap:12px 9px}
#ok .card .patch button{min-width:0;padding:9px 7px;min-height:44px;font-size:1em}
#ok .patch .caps button{border-radius:15px;background:#514279;color:white;border:2px solid #9284bd;box-shadow:0 4px #1d1438;font-size:1.15em}
#ok .patch .caps button[aria-pressed=true]{background:#ffdc78;border-color:#ffeec0;color:#422a32;box-shadow:0 4px #bd652f}
#ok .patch .caps button:disabled{opacity:.38;cursor:default}
#ok .patch footer{display:flex;justify-content:center;gap:1em}
#ok .patch footer button{background:none;color:#fff;border:none;box-shadow:none;font-size:.92em;text-decoration:underline;text-underline-offset:4px}
#ok .patch .rank-row{display:grid;grid-template-columns:3.5em 1fr 5em;padding:.28em .4em;border-radius:10px;background:#1e173c90;margin:4px 0}
#ok .patch .rank-row.me{color:#ffe184;outline:2px solid #ffda75}
#ok .patch .rank-row i{color:#ff94a8;font-style:normal}
#ok-near .gather{white-space:pre-line;font-size:clamp(12px,1.8vmin,16px);line-height:1.3;text-align:center}
#ok-near .gather.gold{color:#ffe078}
@media(max-height:490px){#ok .patch{gap:10px;font-size:14px}#ok .patch .caps{grid-template-columns:repeat(6,1fr)}#ok .patch svg{width:38px}}
`;
const now=()=>performance.now();
const me=NET.id, RULES=4;
export function initCarrot(el,show,back) {
  const style=document.createElement('style'); style.textContent=css; document.head.append(style);
  const root=document.createElement('div'); root.id='harvest'; el.card.append(root);
  const [edit,exit]=el.near.querySelectorAll('button');
  let lastPhase,lastHp;
  let party,game,playerNames,view,channel,rank,receipt,mode='',offline=0,selected=5;
  const send=(id,m)=>sendDirect(id,{...m,t:'garden',channel,rules:RULES});
  function panel(content) {
    clearInput(); el.card.dataset.mode='carrot'; show(true);
    el.wrap.removeAttribute('aria-describedby'); el.wrap.setAttribute('aria-label','무거운 13');
    root.innerHTML=content?`<div class="patch">${content}</div>`:'';
    root.querySelector('h2')?.focus();
  }
  function hide() {
    mode=''; view?.destroy(); view=null; root.replaceChildren();
    el.wrap.setAttribute('aria-describedby','ok-h ok-p'); el.wrap.setAttribute('aria-label','게임하기');
    show(false);
  }
  function stop() {
    if (game) stopSounds();
    if (game && !game.done) game.leave(false,now());
    else if (party && !party.started && !party.closed) party.leave();
    if (mode) hide();
    rank=party=game=null; channel=''; offline=0; NET.wait=''; NET.ticket=null;
    el.near.style.display='none'; el.status.className=''; edit.textContent='변경'; edit.hidden=false;
    exit.setAttribute('aria-label','친구 찾기 취소');
  }
  function begin(n,invite) {
    if (!netOnline()) return notify('온라인 연결을 기다려 주세요.');
    hide(); channel=NET.channel;
    party=new Party({id:me,nick:NICK.code,school:school.public?school.id:0},n,now(),send,invite);
    exit.setAttribute('aria-label','모집에서 나가기');
    tick(now());
  }
  function caps() {
    for (const b of root.querySelectorAll('[data-cap]')) {
      b.disabled=Number(b.dataset.cap)<(party?.list.length||0);
      b.setAttribute('aria-pressed',String(Number(b.dataset.cap)===selected));
    }
  }
  function setup() {
    const changing=party?.own;
    selected=changing?party.cap:5; mode='setup';
    panel(`<h2 tabindex="-1">${carrotBadge}무거운 13</h2>
      <p>바구니에 당근을 담아요. <b>13개까지 안전, 14개부터 펑!</b><br>한 라운드 ${PICK_SECONDS}초 · 최대 12라운드<br>첫 미제출은 자동 선택, 2회 연속이면 기권패예요.<br>나를 포함해 몇 명이서 할까요?</p>
      <div class="caps">${[3,4,5,6,7,8].map(n=>`<button data-cap="${n}">${n}명</button>`).join('')}</div>
      <button class="y" data-recruit>${changing?'정원 변경하기':'모집 시작하기'}</button>
      ${changing?'':`<button class="mint" data-find>모집 중인 게임 찾기</button>`}
      <footer><button data-guide>그림으로 배우기</button><button data-back>돌아가기</button></footer>`);
    caps();
    for (const b of root.querySelectorAll('[data-cap]')) b.onclick=()=>{selected=Number(b.dataset.cap); caps();};
    root.querySelector('[data-back]').onclick=()=>{hide(); if (!changing) back();};
    root.querySelector('[data-recruit]').onclick=()=>{
      if (!changing) begin(selected);
      else if (party.resize(selected)) { hide(); tick(now()); }
      else notify('지금 모인 인원 이상으로 골라 주세요.');
    };
    if (!changing) root.querySelector('[data-find]').onclick=()=>begin(0);
  }
  function waiting(t) {
    const {own,key,due,cap,list}=party, n=list.length;
    const one=n+1===cap;
    const left=due ? Math.max(1,Math.ceil((due-t)/1000)) : 0;
    const time=elapsed(t-party.startedAt);
    const text=offline?'다시 연결 중…':!key && party.invite?'🥕 초대받은 모임에 참여 중…':!key?`🥕 무거운 13 모임을 찾는 중… ${time}`:
      `${own?'👑 ':''}🥕 무거운 13 ${n}/${cap}\n`+(left?`다 모였어요! ${left}초 뒤 시작\n매번 ${PICK_SECONDS}초 · 2회 연속 미제출은 기권패`:
        `${'●'.repeat(n)}${'○'.repeat(cap-n)} ${one?'한 명만 더!':n===cap?'준비 중…':'모집 중'} ${time}`);
    if (el.status.textContent!==text) {
      el.status.className='gather'+(one||left?' gold':''); el.status.textContent=text;
      edit.textContent=own?'정원':'변경';
    }
    el.near.style.display=mode?'none':'flex';
  }
  function start(t) {
    if (document.querySelector('#guide[open]')) document.querySelector('#guide [data-go=close]')?.click();
    NET.wait=''; NET.ticket=null; mode='game'; rank=undefined; panel('');
    game=new Rounds(party.list.map(p=>p.id),me,t,(id,m)=>send(id,{...m,key:party.key,rev:party.rev}));
    // 경기 시작 때의 표시 이름을 결과 화면까지 유지한다. 통신용 명단은 바꾸지 않는다.
    const players=party.list.map(p=>({...p, name:playerName({nick:p.nick,
      lamb:p.id===me ? P.lamb : REMOTE.find(r=>r.alive && r.id===p.id)?.lamb})}));
    playerNames=new Map(players.map(p=>[p.id,p.name]));
    view=createCarrotUI({root,me,players,exile:CUR.W.NAME==='exile',
      submit(move) {
        if (!netOnline() || !game.submit(move,now())) return false;
        cue('select'); return true;
      },leave});
    lastPhase=game.phase; lastHp=game.mine.hp;
    cue('start');
    root.querySelector('.cg-tip').focus();
  }
  function leave() {
    if (mode!=='game' || game.state.result || game.abort || game.mine.forfeit) return;
    if (!game.mine.hp) return stop();
    if (game.leave(true,now())) loss(false);
  }
  function loss(timeout) {
    if (mode!=='game') return;
    if (timeout) game.leave(false,now());
    mode='over'; view.destroy(); view=null; rank=null;
    cue('lose');
    const outcome=fate(false);
    panel(`<h2 tabindex="-1">${timeout?'2회 연속 미제출로 기권패예요':'기권해서 졌어요'}</h2>
      <p>${outcome}</p><small>학교 순위에는 반영하지 않아요.</small>
      <button data-close class="mint">돌아가기</button>`);
    root.querySelector('[data-close]').onclick=stop;
  }
  function finish() {
    const {winner,loser,ranks}=game.state.result;
    const draw=winner===null, win=winner===me, lost=loser===me;
    cue(win?'win':lost?'lose':'draw');
    const title=draw?'무승부예요!':win?'👑 내가 1등이에요!':`${ranks.find(r=>r.id===me).place}등으로 마쳤어요`;
    const outcome=draw?'공동 1등이라 남은 친구들은 이 세계에 남아요.':win||lost?fate(win):'이 세계에서 계속 놀아요!';
    const rows=ranks.map(({id,place})=>{
      const p=game.state.players.find(p=>p.id===id);
      const name=playerNames.get(id);
      return `<div class="rank-row${id===me?' me':''}"><b>${id===winner?'👑 ':''}${place}등</b><span>${id===me?'나 · ':''}${name}</span><i>${p.hp?'♥'.repeat(p.hp):p.forfeit?'기권패':p.disconnected?'연결 종료':p.out+'R 탈락'}</i></div>`;
    }).join('');
    // 마지막 결과가 유실되면 창을 닫은 뒤에도 짧게 재전송한다.
    if (game.own) receipt={game,key:party.key,rev:party.rev,channel,until:now()+12000};
    const saved=rank?.submit();
    view.destroy(); view=null; mode='over';
    panel(`<h2 tabindex="-1">${title}</h2><p>${outcome}</p><div>${rows}</div>
      <small role="status">${game.dirty?'시간 초과·기권·중도 이탈이 있는 판은 학교 순위에 반영하지 않아요.':saved?'학교 기록 확인 중…':'내 학교 기록은 그대로예요.'}</small>
      <button data-close class="mint">돌아가기</button>`);
    const status=root.querySelector('small');
    saved?.then(ok=>{status.textContent=ok?(win?'우리 학교 1승!':'우승 학교 기록을 확인했어요.'):'학교 기록을 반영하지 못했어요.';});
    root.querySelector('[data-close]').onclick=stop;
  }
  function receive(m) {
    if (receipt && m.type==='pulse' && m.key===receipt.key && m.rev===receipt.rev && m.channel===receipt.channel && now()<receipt.until) {
      const {game:g,key,rev,channel:room}=receipt;
      if (g.ids.includes(m.from) && m.turn===g.turn) sendDirect(m.from,{...g.frame(now()),base:g.turn,log:[],t:'garden',channel:room,key,rev,rules:RULES});
      return;
    }
    if (!party || m.channel!==channel || !Number.isInteger(m.from) || mode==='over') return;
    const t=now();
    // 명단/응답 단계부터 검사해 구버전끼리 다르게 판정하는 경기를 막는다.
    if (m.rules!==RULES && m.type==='join' && party.own && !game && !party.full) {
      if (REMOTE.some(r=>r.id===m.from && r.alive && r.wait==='carrot')) {
        notify('참가하려는 친구의 규칙이 달라요. 새로고침 후 다시 참여해 주세요.');
      }
      return;
    }
    if (m.rules!==RULES || m.type==='refresh') {
      const host=m.from===party.host && m.key===party.key;
      const member=party.own && party.list.some(p=>p.id===m.from) && m.key===party.key;
      const joining=!party.key && party.asked && party.target===m.from;
      if ((m.type==='list' && (host || joining)) || (member && m.type==='ack') ||
          ((host || member) && m.rev===party.rev && ['go','frame','pulse','refresh'].includes(m.type))) {
        if (m.type!=='refresh') for (const p of party.list) if (p.id!==me) send(p.id,{type:'refresh',key:party.key,rev:party.rev});
        stop(); notify('무거운 13 규칙이 달라요. 모두 새로고침한 뒤 다시 모여 주세요.');
      }
      return;
    }
    if (game) {
      if (m.key===party.key && m.rev===party.rev) {
        if (m.type==='school') rank?.receive(m);
        else game.receive(m,t);
      }
      return;
    }
    if (m.type==='frame' && m.rev===party.rev && m.key===party.key && party.full && m.from===party.host) {
      party.started=true; start(t); game.receive(m,t); return;
    }
    const count=party.list.length;
    party.receive(m,t,REMOTE);
    if (mode==='setup' && party.list.length!==count) caps();
    if (party.started) start(t);
  }
  function tick(t) {
    if (!party || mode==='over') return;
    if (!netOnline()) {
      offline ||= t; NET.wait=''; NET.ticket=null;
      if (game) game.dirty=true;
      else waiting(t);
      if (t-offline>8000) { stop(); notify('연결이 끊겨 무거운 13을 마쳤어요.'); }
      return;
    }
    offline=0;
    if (P.out || P.travel || P.lock2 || CAM.free || NET.channel!==channel) return stop();
    if (!game) {
      party.tick(t,REMOTE);
      if (party.closed) { const expired=party.expired||t>=party.until; stop(); notify(expired?'5분이 지나 모집을 마쳤어요.':'모임에서 벗어났어요.'); return; }
      if (!party.started) {
        NET.wait=party.wait; NET.ticket=party.ticket;
        if (mode==='setup' && party.due) hide();
        waiting(t); return;
      }
      start(t);
    }
    game.tick(t);
    if (game.abort) { stop(); notify('친구와 연결이 끊겨 대결을 마쳤어요.'); return; }
    if (game.mine.forfeit==='timeout') return loss(true);
    if (game.state.result && rank===undefined) rank=carrotRank(party,game,send);
    rank?.tick(t);
    if (game.done) return finish();
    if (game.phase!==lastPhase) {
      if (game.phase==='show' && lastHp) cue(game.mine.hp<lastHp?'miss':'move');
      if (game.phase==='pick' && game.mine.hp) cue('turn');
      lastPhase=game.phase; lastHp=game.mine.hp;
    }
    view.update({phase:game.phase,state:game.state,seconds:(game.due-t)/1000,locked:!!game.choice || (game.phase==='pick' && t>=game.due),
      count:game.count,gone:game.gone,quits:game.quits});
  }
  return {setup,tick,receive,stop,
    get recruiting(){return !mode && party?.own && !party.full && !party.closed && !party.started ? party : null;},
    join(host,key){ if (!mode && !party) begin(0,{host,key}); },
    get active(){return !!(party||mode);},get guide(){return mode==='over'?'busy':'carrot';},
    escape(){ if (mode==='setup') hide(); else if (mode==='over') stop(); else view?.escape(); },
    edit(){ if (mode) return; if (party?.own) setup(); else {stop(); back();} }};
}
