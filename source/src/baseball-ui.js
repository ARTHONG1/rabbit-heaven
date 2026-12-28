import { createCellNotes } from './cell-notes.js';
import { CellEntry } from './cell-entry.js';
// 정원 통합 숫자 야구 화면: 온라인 2인 대결 + 혼자 연습 (외형 꾸미기 없음, 매칭 즉시 진행)
import { withPlayer, subject } from './names.js';
import {
  STD, getPreset, validDigits, evaluate, formatScore, scoreKind,
  randomSecret, allCandidates, filterCandidates, chooseAiGuess,
} from './baseball-rules.js';
import { createStadiumStage } from './baseball-stadium.js';
import { cue, sound } from './game-sound.js';

const CSS = `
#baseball{position:fixed;inset:0;z-index:5000;height:100vh;height:100dvh;display:grid;grid-template-rows:auto minmax(0,1fr);
  padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);
  background:#101428;color:#fff9ec;font:700 14px system-ui,sans-serif;word-break:keep-all}
#baseball *{box-sizing:border-box}
#baseball [hidden]{display:none!important}
#baseball header{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 12px;
  background:linear-gradient(180deg,#1b173d,#13122b);border-bottom:1px solid #8a80d038}
#baseball .title{display:flex;align-items:center;gap:8px;min-width:0}
#baseball h1{margin:0;font-size:clamp(15px,2vw,19px);font-weight:950;white-space:nowrap}
#baseball .sub{font-size:11px;color:#80f4d1;white-space:nowrap}
#baseball .sb{display:flex;align-items:center;gap:6px;background:#0c1024;border:1.5px solid #48589a88;border-radius:13px;padding:3px 9px}
#baseball .sb-cell{display:grid;gap:1px;text-align:center;padding:0 6px;border-right:1px solid #ffffff1a}
#baseball .sb-cell:last-child{border-right:0}
#baseball .sb-cell span{font-size:10px;color:#9ea8da}
#baseball .sb-cell b{font-size:14px;font-weight:900;color:#ffda75;font-variant-numeric:tabular-nums}
#baseball .sb-cell.urgent b{color:#ff8093}
#baseball .lights{display:flex;gap:4px;justify-content:center;font-size:16px;font-weight:950;white-space:nowrap}
#baseball .lights em{font-style:normal;border-radius:6px;padding:0 5px;background:#232844;color:#cbc9eb}
#baseball .lights .s{color:#ffda75}#baseball .lights .b{color:#80f4d1}#baseball .lights .o{color:#ffadbb}
#baseball .sb-cell .v-time{font-size:18px;white-space:nowrap}
#baseball nav{display:flex;align-items:center;gap:5px;flex:none}
#baseball .chip{border:1px solid #8c82d855;background:#25204c;color:#fff9ec;border-radius:999px;padding:6px 10px;font:800 12.5px system-ui,sans-serif;cursor:pointer;white-space:nowrap}
#baseball .chip:hover:enabled{background:#322c64}
#baseball .chip.active{background:#ffda75;color:#241905;border-color:#fff3c4}
#baseball .chip.danger{background:#49233c;border-color:#ff809366}
#baseball .chip:disabled{opacity:.42;cursor:default}

#baseball .main{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(305px,420px);min-height:0;height:100%}
#baseball .stage{position:relative;overflow:hidden;min-height:0;background:#0d1630}
#baseball .sky{position:absolute;inset:0;pointer-events:none;background:
  radial-gradient(circle at 22% 14%,#fff2c666 0%,transparent 24%),
  radial-gradient(circle at 78% 14%,#fff2c655 0%,transparent 22%),
  radial-gradient(ellipse at 50% 44%,#f49b6c55 0%,#5e447944 35%,transparent 66%),
  linear-gradient(180deg,#0d183b 0%,#1d295c 32%,#4a3f75 56%,#183d2e 72%,#102b22 100%)}
#baseball canvas{position:relative;display:block;width:100%;height:100%;z-index:1}
#baseball .top-tags{position:absolute;top:9px;left:10px;right:10px;z-index:3;display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;pointer-events:none}
#baseball .vs{display:inline-flex;align-items:center;gap:6px;background:#12102bd0;border:1px solid #ffffff2b;border-radius:999px;padding:4px 11px;font-size:12.5px}
#baseball .vs .p{color:#ffd4dc}#baseball .vs .b{color:#80f4d1}#baseball .vs .x{color:#ffda75;font-size:11px}
#baseball .secret-pill{background:#1a153ae0;border:1.5px solid #ffda75;border-radius:999px;padding:4px 11px;font-size:12.5px;color:#cfc8f0}
#baseball .secret-pill b{color:#ffda75;letter-spacing:.12em;margin-left:3px}
#baseball .solo-bar{position:absolute;top:44px;left:10px;z-index:3;display:flex;gap:5px;flex-wrap:wrap}
#baseball .callout{position:absolute;left:50%;top:42%;transform:translate(-50%,-50%);z-index:4;text-align:center;
  padding:12px 22px;border-radius:20px;background:#151034eb;border:2.5px solid #ffda75;box-shadow:0 12px 36px #0009;pointer-events:none}
#baseball .callout.ball{border-color:#80f4d1}#baseball .callout.out{border-color:#ff8093}
#baseball .callout .cg{font-size:16px;letter-spacing:.22em;color:#dcd6ff}
#baseball .callout .cr{font-size:clamp(24px,4vw,38px);font-weight:950;color:#ffda75;line-height:1.12}
#baseball .callout.ball .cr{color:#80f4d1}#baseball .callout.out .cr{color:#ff8093}
#baseball .callout .cd{margin-top:3px;font-size:13px;color:#f1ecff}
#baseball .banner{position:absolute;left:50%;bottom:10px;transform:translateX(-50%);z-index:4;
  background:#1a143ae8;border:1.5px solid #80f4d1;border-radius:999px;padding:6px 14px;font-size:12.5px;max-width:92%;text-align:center}
#baseball .banner.warn{border-color:#ff8093;color:#ffd9df}

#baseball .setup{position:absolute;inset:0;z-index:5;display:grid;place-items:center;padding:12px;overflow:auto;background:#0d0a22b8;backdrop-filter:blur(2px)}
#baseball .setup-card{width:min(440px,100%);background:linear-gradient(165deg,#272052f5,#181438f5);border:2px solid #a99ce866;
  border-radius:22px;padding:16px 18px;text-align:center;display:grid;gap:10px;box-shadow:0 18px 46px #060417cc}
#baseball .setup-card h2{margin:0;font-size:20px;font-weight:950}
#baseball .setup-card p{margin:0;font-size:13px;color:#cfc8f0;line-height:1.45}
#baseball .setup-card p b{color:#ffda75}
#baseball .setup-actions{display:flex;gap:8px;justify-content:center}
#baseball .setup-actions button{flex:1;min-height:42px;border-radius:999px;font:900 14px system-ui,sans-serif;cursor:pointer;border:1.5px solid #9c91df77;background:#2b2458;color:#fff9ec}
#baseball .setup-actions .go{background:linear-gradient(180deg,#91f9dc,#5cd8bf);color:#1b1734;border-color:#d5fff3;box-shadow:0 4px #2e8b87}
#baseball .setup-actions button:disabled{opacity:.42;cursor:default;box-shadow:none}

#baseball .panel{display:grid;min-width:0;overflow-y:auto;grid-template-rows:minmax(180px,1fr) auto auto;gap:7px;padding:9px 10px 10px;
  background:linear-gradient(180deg,#1d1841,#14112e);border-left:1.5px solid #8a80d038;min-height:0}
#baseball .box{background:#120f2bd9;border:1px solid #8479c938;border-radius:16px;padding:8px 9px}
#baseball .hist-box{display:grid;grid-template-rows:auto minmax(0,1fr);min-height:0;gap:6px}
#baseball .head{display:flex;align-items:center;justify-content:space-between;gap:5px;flex-wrap:wrap}
#baseball .tabs{display:flex;gap:4px}
#baseball .tab{border:1px solid #7f73c744;background:#1d1841;color:#cfc8f0;border-radius:9px;padding:4px 8px;font:850 12px system-ui,sans-serif;cursor:pointer}
#baseball .tab.active{background:#332b6b;color:#fff9ec;border-color:#80f4d1}
#baseball .tab em{font-style:normal;background:#100c24;padding:1px 5px;border-radius:99px;margin-left:3px;color:#ffda75}
#baseball .hint{font-size:11.5px;color:#80f4d1}
#baseball .hint.wait{color:#ffda75}
#baseball .list{overflow-y:auto;display:flex;flex-direction:column;gap:5px}
#baseball .empty{margin:auto;text-align:center;font-size:12.5px;color:#9e96c7;padding:12px 6px;line-height:1.5}
#baseball .row{display:grid;flex:none;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:6px;background:#1c173d;border:1px solid #756ac24d;border-radius:12px;padding:6px 8px}
#baseball .row:first-child{border-color:#9587e0;background:#292255;padding:8px;grid-template-columns:auto 1fr}
#baseball .row.homerun{border-color:#ffda75}#baseball .row.out{border-color:#ff809377}
#baseball .row .inn{font-size:13px;color:#d6d0ff;white-space:nowrap}
#baseball .digs{display:flex;gap:3px;justify-content:center}
#baseball .digs span{width:28px;height:30px;border-radius:7px;display:grid;place-items:center;background:#0f0d24;font-size:18px;font-weight:900}
#baseball .row:first-child .digs{justify-content:flex-end}
#baseball .row:first-child .digs span{width:36px;height:34px;font-size:22px}
#baseball .score{display:flex;gap:5px;font-size:19px;font-weight:950;white-space:nowrap}
#baseball .score>span{display:flex;align-items:center;justify-content:center;gap:7px;padding:3px 7px;border-radius:8px}
#baseball .score .s{background:#46321a;color:#ffdc79}
#baseball .score .b{background:#103d3c;color:#82f9d4}
#baseball .score .o{background:#502136;color:#ffb4c1}
#baseball .row:first-child .score{grid-column:1/-1}
#baseball .row:first-child .score>span{flex:1;font-size:23px;min-height:50px;padding:4px}
#baseball .row:first-child .score .s{background:#ffda75;color:#352405}
#baseball .row:first-child .score .b{background:#80f4d1;color:#0b332b}
#baseball .row:first-child .score .o{background:#ffafbb;color:#4a0f23}
#baseball .score strong{font-size:32px;line-height:1}
#baseball .score b{font-size:15px;line-height:1.2}
#baseball .score small{display:block;font-size:12px;font-weight:750;margin-top:2px}

#baseball .memo-box{display:grid;gap:5px}
#baseball .memo-tools{display:flex;gap:4px}
#baseball .mini{border:1px solid #8a7fd455;background:#231d4c;color:#fff9ec;border-radius:8px;padding:3px 7px;font:850 11px system-ui,sans-serif;cursor:pointer}
#baseball .mini:disabled{opacity:.38;cursor:default}
#baseball .mini.glow{border-color:#ff8093;background:#5a223a;color:#ffe5e9}
#baseball .memo-grid{display:grid;grid-template-columns:repeat(10,minmax(0,1fr));gap:3px}
#baseball .mchip{border:1.5px solid #6d63b555;background:#1d1840;color:#fff9ec;border-radius:9px;padding:4px 0 3px;display:grid;justify-items:center;font:900 13px/1.1 system-ui,sans-serif;cursor:pointer}
#baseball .mchip small{font-size:9.5px;height:11px;line-height:11px}
#baseball .mchip[data-st=out]{background:#261627;border-color:#ff809366;color:#8c7a96;text-decoration:line-through}
#baseball .mchip[data-st=maybe]{background:#3d321c;border-color:#ffda75;color:#ffda75}
#baseball .mchip[data-st=sure]{background:#15403d;border-color:#80f4d1;color:#80f4d1}

#baseball .in-box{display:grid;gap:7px}
#baseball .in-row{display:flex;align-items:center;gap:7px}
#baseball .slots{flex:1;display:flex;justify-content:center;gap:6px}
#baseball .slot{width:44px;height:46px;border-radius:12px;border:2px solid #8a7ed466;background:#1c173f;display:grid;place-items:center;font-size:23px;font-weight:950;color:#ffda75}
#baseball .slot{padding:0;touch-action:manipulation;font-family:inherit;position:relative}
#baseball .slot:enabled{cursor:pointer}
#baseball .slot:focus-visible{outline:2px solid white;outline-offset:3px}
#baseball .slot.filled{border-color:#ffda75;background:#292158}
#baseball .slot.active{border-color:#80f4d1;background:#163d4c;color:#fff;box-shadow:0 0 0 2px #80f4d144}
#baseball .slot.active:after{content:'';position:absolute;bottom:2px;width:45%;height:3px;border-radius:4px;background:#80f4d1}
#baseball .swing{border:2px solid #fff3c9;background:linear-gradient(180deg,#ffe285,#f5ae4a);color:#2c1904;border-radius:14px;padding:0 16px;height:46px;font:950 15px system-ui,sans-serif;cursor:pointer;box-shadow:0 4px #b86c25;white-space:nowrap}
#baseball .swing:disabled{opacity:.4;cursor:default;box-shadow:none}
#baseball .pad{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:5px}
#baseball .kbtn{border:1.5px solid #9b90e044;background:linear-gradient(180deg,#2d2660,#201a49);color:#fff;border-radius:11px;height:41px;font:900 18px system-ui,sans-serif;cursor:pointer;box-shadow:0 3px #120e2b}
#baseball .kbtn:disabled{opacity:.28;cursor:default;box-shadow:none}
#baseball .kbtn.memo-out{opacity:.45;border-style:dashed;border-color:#ff809377}
#baseball .kbtn.memo-sure{border-color:#80f4d1;color:#80f4d1}
#baseball .kbtn.memo-maybe{border-color:#ffda75;color:#ffda75}
#baseball .kbtn.act{font-size:13px;background:#36285c;color:#ffe0e6}

@media(max-width:880px){
  #baseball header{flex-wrap:wrap;padding:5px 8px;gap:5px}
  #baseball .sub{display:none}
  #baseball .sb{order:3;width:100%;justify-content:space-between}
  #baseball .main{grid-template-columns:1fr;grid-template-rows:clamp(140px,100dvh - 535px,36dvh) minmax(0,1fr)}
  #baseball .setup{position:fixed;top:86px}
  #baseball .panel{border-left:0;border-top:1.5px solid #8a80d038;padding:6px 8px 8px;gap:5px}
  #baseball .box{padding:6px 7px;border-radius:13px}
  #baseball .slot{width:38px;height:39px;font-size:19px}
  #baseball .swing{height:39px;padding:0 13px;font-size:14px}
  #baseball .kbtn{height:36px;font-size:16px}
  #baseball .banner{bottom:5px;padding:4px 10px;font-size:11.5px}
  #baseball .vs,#baseball .secret-pill{padding:3px 9px;font-size:11.5px}
}
@media(max-width:370px){
  #baseball .chip{padding:5px 7px;font-size:12px}
  #baseball .sb,#baseball .sb-cell{padding:2px;gap:2px}
  #baseball .digs span{width:23px}
  #baseball .score>span{padding:3px 4px}
  #baseball .score b{font-size:14px}
}
@media(max-width:519px) and (max-height:680px){
  #baseball .panel{padding:3px 6px 6px;gap:3px;grid-template-rows:minmax(158px,1fr) auto auto}
  #baseball .memo-box .head small{display:none}
  #baseball .box{padding:4px 6px}
  #baseball .hint{font-size:11px}
}
@media(max-height:500px) and (min-width:520px){
  #baseball header{flex-wrap:nowrap;padding:3px 6px}
  #baseball .sb{order:0;width:auto;gap:3px;padding:2px 4px}
  #baseball .sb-cell{padding:0 3px}
  #baseball .sub,#baseball .memo-box .head small{display:none}
  #baseball .panel{grid-template-rows:minmax(145px,1fr) auto auto;padding:3px 6px 6px;gap:3px}
  #baseball .box{padding:3px 6px;gap:3px}
  #baseball .row:first-child{padding:4px;gap:3px}
  #baseball .row:first-child .digs span{height:28px;font-size:19px}
  #baseball .row:first-child .score>span{min-height:44px}
  #baseball .mchip{padding:1px 0}
  #baseball .setup{position:absolute;top:0;padding:4px;align-items:safe center}
  #baseball .setup-card{padding:6px;gap:4px}
  #baseball .main{grid-template-columns:minmax(0,1.1fr) minmax(300px,1fr);grid-template-rows:1fr}
  #baseball .kbtn{height:31px;font-size:14px}#baseball .slot{width:34px;height:34px;font-size:17px}#baseball .swing{height:34px;font-size:13px}
}
`;

function playPitchSound() {
  sound(300, 0.08, 0, 0.04);
  sound(210, 0.1, 0.05, 0.035);
}
function playResultSound(kind) {
  if (kind === 'homerun') cue('win');
  else if (kind === 'strike') cue('hit');
  else if (kind === 'ball') cue('turn');
  else cue('miss');
}

export function openBaseball({ solo = false, onExit, looks = [65, 19], lambs = [], opName = lambs[1] ? '상대 양' : '상대 토끼', onSecret, onGuess }) {
  const root = document.createElement('div');
  root.id = 'baseball';
  root.innerHTML = `<style>${CSS}</style>
    <header>
      <div class="title"><h1>달토끼 숫자야구</h1><span class="sub">${solo ? '혼자 연습' : `${withPlayer(opName)} 대결`}</span></div>
      <div class="sb">
        <div class="sb-cell"><span>이닝</span><b class="v-inn">1회초</b></div>
        <div class="sb-cell"><span>역할</span><b class="v-role">비밀 설정</b></div>
        <div class="sb-cell"><span class="last-title">최근 판정</span><div class="lights" role="status">—</div></div>
        <div class="sb-cell v-tcell"><span>남은 시간</span><b class="v-time">25초</b></div>
      </div>
      <nav>
        <button type="button" class="chip v-view">중계 뷰</button>
        <button type="button" class="chip" data-guide="">규칙</button>
        <button type="button" class="chip danger v-exit">${solo ? '정원으로' : '기권'}</button>
      </nav>
    </header>
    <div class="main">
      <section class="stage" aria-label="3D 달토끼 야구장">
        <div class="sky"></div>
        <canvas aria-hidden="true"></canvas>
        <div class="top-tags">
          <div class="vs"><span class="p"></span><span class="x">VS</span><span class="b"></span></div>
          <div class="secret-pill" hidden>내 비밀 숫자 <b class="v-secret"></b></div>
        </div>
        <div class="solo-bar" ${solo ? '' : 'hidden'}>
          <button type="button" class="chip active" data-smode="solo">9이닝 혼자</button>
          <button type="button" class="chip" data-smode="ai">AI 토끼 대결</button>
          <button type="button" class="chip" data-spreset="intro2">2자리</button>
          <button type="button" class="chip" data-spreset="easy6">1~6</button>
          <button type="button" class="chip" data-spreset="std3">3자리</button>
          <button type="button" class="chip" data-spreset="hard4">4자리</button>
          <button type="button" class="chip v-restart">새 판</button>
        </div>
        <div class="callout" hidden><div class="cg"></div><div class="cr"></div><div class="cd"></div></div>
        <div class="banner" hidden></div>
        <div class="setup" hidden>
          <div class="setup-card">
            <h2>내 비밀 숫자를 정해요!</h2>
            <p class="setup-msg">상대가 맞힐 서로 다른 숫자 <b>${STD.digits}개</b>를 고르세요. 같은 칸을 두 번 누르면 메모해요.</p>
            <div class="slots setup-slots" role="group" aria-label="비밀 숫자 칸 선택"></div>
            <div class="pad setup-pad"></div>
            <div class="setup-actions">
              <button type="button" class="v-rand">랜덤 추천</button>
              <button type="button" class="go v-ok" disabled>이 숫자로 시작!</button>
            </div>
          </div>
        </div>
      </section>
      <aside class="panel" aria-label="추리 노트와 숫자 입력">
        <div class="box hist-box">
          <div class="head">
            <div class="tabs">
              <button type="button" class="tab active" data-tab="me">내 공격 <em class="c-me">0</em></button>
              <button type="button" class="tab v-tab-op" data-tab="op" ${solo ? 'hidden' : ''}>상대 공격 <em class="c-op">0</em></button>
            </div>
            <span class="hint v-hint"></span>
          </div>
          <div class="list v-list"></div>
        </div>
        <div class="box memo-box">
          <div class="head">
            <span>숫자 메모판 <small style="color:#aba3d6">(눌러서 ❌/🟡/🟢)</small></span>
            <div class="memo-tools">
              <button type="button" class="mini v-out" disabled>OUT 지우기</button>
              <button type="button" class="mini v-mclr">초기화</button>
            </div>
          </div>
          <div class="memo-grid"></div>
        </div>
        <div class="box in-box">
          <div class="in-row">
            <div class="slots play-slots" role="group" aria-label="공격 숫자 칸 선택"></div>
            <button type="button" class="swing v-swing" disabled>치기!</button>
          </div>
          <div class="pad play-pad"></div>
        </div>
      </aside>
    </div>`;
  document.body.append(root);

  const q = s => root.querySelector(s);
  const stage = createStadiumStage(q('canvas'), { lambs });
  const el = {
    inn: q('.v-inn'), role: q('.v-role'), tcell: q('.v-tcell'), time: q('.v-time'),
    lights: q('.lights'), lastTitle: q('.last-title'),
    vsP: q('.vs .p'), vsB: q('.vs .b'), secretPill: q('.secret-pill'), secretVal: q('.v-secret'),
    callout: q('.callout'), cg: q('.cg'), cr: q('.cr'), cd: q('.cd'), banner: q('.banner'),
    setup: q('.setup'), setupMsg: q('.setup-msg'), setupSlots: q('.setup-slots'), setupPad: q('.setup-pad'),
    btnRand: q('.v-rand'), btnOk: q('.v-ok'),
    tabOp: q('.v-tab-op'), cMe: q('.c-me'), cOp: q('.c-op'), hint: q('.v-hint'), list: q('.v-list'),
    memoGrid: q('.memo-grid'), btnOut: q('.v-out'), btnMclr: q('.v-mclr'),
    playSlots: q('.play-slots'), playPad: q('.play-pad'), btnSwing: q('.v-swing'),
  };

  let input = new CellEntry(STD.digits), setupInput = new CellEntry(STD.digits);
  let histTab = 'me', busy = false, lastPly = 0, lastTickSec = -1;
  let calloutTimer = 0, bannerTimer = 0, aiTimer = 0;
  const memo = new Map(), outDigits = new Set();

  // 온라인 최신 뷰 상태
  let onlineView = null;
  // 혼자 연습 로컬 상태
  const practice = {
    mode: 'solo', // solo | ai
    presetId: STD.id,
    secret: [],
    mySecret: null,
    aiCandidates: [],
    myHist: [],
    opHist: [],
    inning: 1,
    half: 'top',
    topSolved: false,
    over: false,
    msg: '',
  };

  const curPreset = () => (solo ? getPreset(practice.presetId) : STD);
  const notes = createCellNotes(root, curPreset().pool, () => canSetup() ? drawSetupPad() : drawPlayPad());

  function setBanner(text = '', warn = false, ms = 0) {
    clearTimeout(bannerTimer);
    if (!text) { el.banner.hidden = true; return; }
    el.banner.textContent = text;
    el.banner.classList.toggle('warn', warn);
    el.banner.hidden = false;
    if (ms > 0) bannerTimer = setTimeout(() => { el.banner.hidden = true; }, ms);
  }
  function showCallout(guessArr, resText, desc, kind) {
    clearTimeout(calloutTimer);
    el.callout.className = `callout ${kind}`;
    el.cg.textContent = guessArr ? guessArr.join(' ') : 'TIME OUT';
    el.cr.textContent = resText;
    el.cd.textContent = desc;
    el.callout.hidden = false;
    calloutTimer = setTimeout(() => { el.callout.hidden = true; }, kind === 'homerun' ? 2000 : 1400);
  }
  function setLights(entry, mine = true) {
    el.lastTitle.textContent = !entry ? '최근 판정' : mine ? '최근 내 공격' : '최근 상대 공격';
    if (!entry) { el.lights.textContent = '—'; return; }
    const { strikes, balls, out, homerun } = entry.result;
    el.lights.innerHTML = out ? `<em class="o">${entry.timeout ? '시간 초과' : '아웃'}</em>`
      : homerun ? `<em class="s">${strikes}S 홈런</em>`
      : `<em class="s">${strikes}S</em><em class="b">${balls}B</em>`;
  }
  function syncPlayers(batterIsPlayer) {
    const enemy = solo ? '연습 토끼' : opName;
    stage.setPlayers({
      batterLook: batterIsPlayer ? looks[0] : looks[1],
      pitcherLook: batterIsPlayer ? looks[1] : looks[0],
      batterIsPlayer,
    });
    el.vsP.textContent = `투수 · ${batterIsPlayer ? enemy : '나'}`;
    el.vsB.textContent = `타자 · ${batterIsPlayer ? '나' : enemy}`;
  }
  let padPresetId = '', lastHistKey = '';
  let memoBtns = [], playBtns = [], playDel = null, playClr = null;
  let setupBtns = [], setupDel = null;

  function ensureControls() {
    const preset = curPreset();
    if (padPresetId === preset.id) return;
    padPresetId = preset.id;

    el.memoGrid.innerHTML = '';
    memoBtns = preset.pool.map(d => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'mchip';
      b.innerHTML = `<span>${d}</span><small>·</small>`;
      b.onclick = () => {
        cue('select');
        const st = memo.get(d) || '';
        const next = st === '' ? 'out' : st === 'out' ? 'maybe' : st === 'maybe' ? 'sure' : '';
        if (next) memo.set(d, next); else memo.delete(d);
        drawMemo(); drawPlayPad();
      };
      el.memoGrid.append(b);
      return { d, b, mark: b.querySelector('small') };
    });

    el.playPad.innerHTML = '';
    playBtns = preset.pool.map(d => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'kbtn'; b.textContent = String(d);
      b.onclick = () => edit(input, d);
      el.playPad.append(b);
      return { d, b };
    });
    playDel = document.createElement('button');
    playDel.type = 'button'; playDel.className = 'kbtn act'; playDel.textContent = '지움';
    playDel.onclick = () => edit(input, 'Backspace');
    playClr = document.createElement('button');
    playClr.type = 'button'; playClr.className = 'kbtn act'; playClr.textContent = '초기화';
    playClr.onclick = () => edit(input, 'clear');
    el.playPad.append(playDel, playClr);

    el.setupPad.innerHTML = '';
    setupBtns = preset.pool.map(d => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'kbtn'; b.textContent = String(d);
      b.onclick = () => edit(setupInput, d);
      el.setupPad.append(b);
      return { d, b };
    });
    setupDel = document.createElement('button');
    setupDel.type = 'button'; setupDel.className = 'kbtn act'; setupDel.textContent = '지움';
    setupDel.onclick = () => edit(setupInput, 'Backspace');
    el.setupPad.append(setupDel);
  }

  function canSetup() {
    return !el.setup.hidden && (solo || (!onlineView?.mySecret && !onlineView?.finished));
  }
  function edit(entry, action) {
    const setup = entry === setupInput;
    if (!(setup ? canSetup() : canType())) return;
    if (action === 'clear') entry.reset();
    else if (action === 'ArrowLeft' || action === 'ArrowRight') entry.move(action === 'ArrowLeft' ? -1 : 1);
    else if (action === 'Backspace' || action === 'Delete') {
      if (!entry.erase(action === 'Backspace')) return;
    } else if (!curPreset().pool.includes(action) || entry.cells.includes(action) || !entry.put(action)) return;
    cue('select');
    if (setup) drawSetupPad(); else drawPlayPad();
  }
  function drawSlots(container, entry, enabled) {
    const len = entry.cells.length;
    if (container.children.length !== len) {
      container.replaceChildren();
      for (let i = 0; i < len; i++) {
        const d = document.createElement('button');
        d.type = 'button';
        d.onclick = () => {
          const setup = container === el.setupSlots;
          if (!(setup ? canSetup() : canType())) return;
          const target = setup ? setupInput : input;
          const repeat = target.tap(i);
          if (setup) drawSetupPad(); else drawPlayPad();
          if (repeat) notes.open(i, target.cells[i]);
        };
        container.append(d);
      }
    }
    entry.cells.forEach((value, i) => {
      const d = container.children[i], active = enabled && !entry.finished && i === entry.cursor;
      const cls = `slot${value !== '' ? ' filled' : ''}${active ? ' active' : ''}`;
      const txt = String(value);
      if (d.className !== cls || d.textContent !== txt || d.disabled !== !enabled) {
        d.className = cls; d.textContent = txt; d.disabled = !enabled;
        d.setAttribute('aria-pressed', String(!!active));
      }
      if (container === el.setupSlots || el.setup.hidden) {
        notes.decorate(d, i, `${i+1}번 칸 ${txt || '빈칸'}`);
      }
    });
  }
  function canType() {
    if (busy) return false;
    if (solo) return !practice.over && (practice.mode === 'solo' || (practice.mySecret && practice.half === 'top'));
    return !!onlineView?.mine;
  }
  function drawMemo() {
    ensureControls();
    for (const { d, b, mark } of memoBtns) {
      const st = memo.get(d) || '';
      if (b.dataset.st !== st) b.dataset.st = st;
      const sym = st === 'out' ? '❌' : st === 'maybe' ? '🟡' : st === 'sure' ? '🟢' : '·';
      if (mark.textContent !== sym) mark.textContent = sym;
    }
    const unmarked = [...outDigits].some(d => memo.get(d) !== 'out');
    el.btnOut.disabled = !unmarked;
    el.btnOut.classList.toggle('glow', unmarked);
  }
  function drawPlayPad() {
    ensureControls();
    const preset = curPreset(), ok = canType();
    if (!ok && el.setup.hidden) notes.close();
    drawSlots(el.playSlots, input, ok);
    for (const { d, b } of playBtns) {
      const m = memo.get(d) || '';
      const cls = `kbtn${m ? ` memo-${m}` : ''}`;
      if (b.className !== cls) b.className = cls;
      b.disabled = !ok || input.cells.includes(d) || input.finished;
    }
    playDel.disabled = !ok || input.empty;
    playClr.disabled = !ok || input.empty;
    el.btnSwing.disabled = !ok || !validDigits(input.cells, preset);
  }
  function drawSetupPad() {
    ensureControls();
    const preset = curPreset();
    const locked = !canSetup();
    if (locked) notes.close();
    drawSlots(el.setupSlots, setupInput, !locked);
    for (const { d, b } of setupBtns) {
      b.disabled = locked || setupInput.cells.includes(d) || setupInput.finished;
    }
    setupDel.disabled = locked || setupInput.empty;
    el.btnRand.disabled = locked;
    el.btnOk.disabled = locked || !validDigits(setupInput.cells, preset);
  }
  function scoreMarkup(entry, latest) {
    const { strikes, balls, out, homerun } = entry.result;
    if (entry.timeout) return '<span class="o">시간 초과</span>';
    if (out) return `<span class="o">아웃${latest ? '<small>일치하는 숫자 없음</small>' : ''}</span>`;
    if (homerun) return `<span class="s">${strikes}S 홈런!</span>`;
    if (!latest) return `<span class="s">${strikes}S</span><span class="b">${balls}B</span>`;
    return `<span class="s"><strong>${strikes}</strong><b>스트라이크<small>자리까지 일치</small></b></span>
            <span class="b"><strong>${balls}</strong><b>볼<small>숫자만 일치</small></b></span>`;
  }
  function drawHistory(myList, opList, isDuel) {
    el.tabOp.hidden = !isDuel;
    el.cMe.textContent = String(myList.length);
    el.cOp.textContent = String(opList.length);
    root.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === histTab));
    const key = `${isDuel ? 1 : 0}:${histTab}:${myList.length}:${opList.length}`;
    if (key === lastHistKey) return;
    lastHistKey = key;
    const list = (isDuel && histTab === 'op') ? opList : myList;
    if (!list.length) {
      el.list.innerHTML = `<div class="empty">${histTab==='op' ? '상대가 아직 공격하지 않았어요.' : '서로 다른 숫자를 고르고 치기!를 눌러 보세요.'}</div>`;
      return;
    }
    el.list.innerHTML = '';
    el.list.scrollTop = 0;
    for (let i = list.length - 1; i >= 0; i--) {
      const it = list[i];
      const row = document.createElement('div');
      row.className = `row ${it.kind}`;
      const inn = isDuel ? `${it.inning}회${it.half==='top'?'초':'말'}` : `${it.inning}회`;
      const latest = i === list.length - 1;
      const digs = (it.guess ?? Array(curPreset().digits).fill('–')).map(d => `<span>${d}</span>`).join('');
      row.innerHTML = `<span class="inn">${latest ? '최근 · ' : ''}${inn}</span><div class="digs">${digs}</div>
        <div class="score">${scoreMarkup(it, latest)}</div>`;
      el.list.append(row);
    }
  }

  // === 혼자 연습 로직 ===
  function resetPractice() {
    clearTimeout(aiTimer);
    const preset = getPreset(practice.presetId);
    notes.reset(preset.pool);
    practice.secret = randomSecret(preset);
    practice.mySecret = null;
    practice.aiCandidates = allCandidates(preset);
    practice.myHist = []; practice.opHist = [];
    practice.inning = 1; practice.half = 'top'; practice.topSolved = false;
    practice.over = false; practice.msg = '';
    input = new CellEntry(preset.digits); setupInput = new CellEntry(preset.digits); memo.clear(); outDigits.clear(); histTab = 'me'; busy = false; lastHistKey = '';
    el.callout.hidden = true; setLights(null);
    el.tcell.hidden = true;

    root.querySelectorAll('[data-smode]').forEach(b => b.classList.toggle('active', b.dataset.smode === practice.mode));
    root.querySelectorAll('[data-spreset]').forEach(b => b.classList.toggle('active', b.dataset.spreset === practice.presetId));

    if (practice.mode === 'ai') {
      el.setup.hidden = false;
      el.setupMsg.innerHTML = `연습 토끼가 맞힐 서로 다른 숫자 <b>${preset.digits}개</b>를 고르세요. 같은 칸을 두 번 누르면 메모해요.`;
      el.secretPill.hidden = true;
      drawSetupPad();
      setBanner('내 비밀 숫자를 정하면 바로 1회초 공격이 시작돼요.');
    } else {
      el.setup.hidden = true;
      el.secretPill.hidden = true;
      setBanner(`${preset.label} 비밀 숫자를 ${preset.maxInnings}이닝 안에 맞혀 홈런을 쳐요!`, false, 3200);
    }
    refreshPractice();
  }
  function refreshPractice() {
    const preset = getPreset(practice.presetId);
    const isAi = practice.mode === 'ai';
    el.inn.textContent = isAi ? `${practice.inning}회${practice.half==='top'?'초':'말'}` : `${Math.min(preset.maxInnings, practice.myHist.length+(practice.over?0:1))}/${preset.maxInnings}회`;
    el.role.textContent = practice.over ? '종료' : isAi && !practice.mySecret ? '비밀 설정' : (!isAi || practice.half==='top') ? '내 공격' : '상대 공격';
    el.hint.textContent = practice.over ? practice.msg : isAi && !practice.mySecret ? '비밀 숫자를 정해 주세요' : canType() ? '칸을 두 번 누르면 메모' : '연습 토끼가 추리 중…';
    el.hint.className = `hint${!canType() && !practice.over ? ' wait' : ''}`;
    syncPlayers(!isAi || !practice.mySecret || practice.half === 'top');
    drawHistory(practice.myHist, practice.opHist, isAi);
    drawMemo();
    drawPlayPad();
  }
  function submitPractice() {
    const preset = getPreset(practice.presetId);
    if (!canType() || !validDigits(input.cells, preset)) return;
    busy = true;
    const guess = input.cells.slice(); input.reset();
    const res = evaluate(practice.secret, guess);
    const entry = {
      inning: practice.mode === 'ai' ? practice.inning : practice.myHist.length + 1,
      half: 'top', guess, result: res, text: formatScore(res), kind: scoreKind(res),
    };
    practice.myHist.push(entry);
    if (res.out) guess.forEach(d => outDigits.add(d));
    drawPlayPad();
    playPitchSound();
    stage.playPitch(entry.kind, {
      onImpact: () => {
        playResultSound(entry.kind);
        setLights(entry);
        showCallout(guess, entry.text, res.homerun ? '담장을 넘기는 완벽한 홈런!' : res.out ? 'OUT! 메모판에서 ❌로 지워 보세요.' : '좋은 추리예요!', entry.kind);
        histTab = 'me';
        refreshPractice();
      },
      onDone: () => {
        busy = false;
        if (practice.mode === 'solo') {
          if (res.homerun) {
            practice.over = true; practice.msg = `${practice.myHist.length}이닝 만에 홈런!`;
            setBanner(`⚾ ${practice.myHist.length}이닝 만에 홈런! 새 판으로 다시 도전해 보세요.`);
          } else if (practice.myHist.length >= preset.maxInnings) {
            practice.over = true; practice.msg = `정답: ${practice.secret.join(' ')}`;
            setBanner(`9이닝 종료! 비밀 숫자는 ${practice.secret.join(' ')}였어요.`, true);
          }
          refreshPractice();
          return;
        }
        // AI 토끼 대결: 초공격 → 말공격(반격 기회)
        practice.topSolved = res.homerun;
        practice.half = 'bottom';
        refreshPractice();
        setBanner(res.homerun ? '내 홈런! 연습 토끼의 마지막 말공격 수비!' : `${practice.inning}회말 수비 차례!`);
        aiTimer = setTimeout(stepPracticeAi, 850);
      },
    });
  }
  function stepPracticeAi() {
    if (practice.over || practice.mode !== 'ai') return;
    busy = true;
    const preset = getPreset(practice.presetId);
    const guess = chooseAiGuess(practice.aiCandidates, practice.opHist, preset, 'smart');
    const res = evaluate(practice.mySecret, guess);
    practice.aiCandidates = filterCandidates(practice.aiCandidates, guess, res);
    const entry = { inning: practice.inning, half: 'bottom', guess, result: res, text: formatScore(res), kind: scoreKind(res) };
    practice.opHist.push(entry);
    playPitchSound();
    stage.playPitch(entry.kind, {
      onImpact: () => {
        playResultSound(entry.kind);
        setLights(entry, false);
        showCallout(guess, entry.text, '연습 토끼의 공격 결과', entry.kind);
        histTab = 'op';
        refreshPractice();
      },
      onDone: () => {
        busy = false;
        if (practice.topSolved && res.homerun) {
          practice.over = true; practice.msg = '둘 다 홈런! 무승부';
          setBanner(`🤝 ${practice.inning}회 동시 홈런 무승부! 상대 숫자 ${practice.secret.join(' ')}`);
        } else if (practice.topSolved) {
          practice.over = true; practice.msg = '내가 이겼어요!';
          setBanner(`🏆 ${practice.inning}회 홈런 승리! 상대 숫자 ${practice.secret.join(' ')}`);
        } else if (res.homerun) {
          practice.over = true; practice.msg = '연습 토끼 승리!';
          setBanner(`연습 토끼의 끝내기 홈런! 상대 숫자 ${practice.secret.join(' ')}`, true);
        } else if (practice.inning >= preset.maxInnings) {
          practice.over = true; practice.msg = '9이닝 무승부!';
          setBanner(`9이닝 종료 무승부! 상대 숫자 ${practice.secret.join(' ')}`);
        } else {
          practice.inning++; practice.half = 'top'; practice.topSolved = false;
          histTab = 'me';
          setBanner(`${practice.inning}회초 내 공격 차례!`, false, 2400);
        }
        refreshPractice();
      },
    });
  }

  // === 공통 버튼/키보드 이벤트 ===
  q('.v-view').onclick = () => {
    cue('select');
    q('.v-view').textContent = stage.toggleView() === 'broadcast' ? '중계 뷰' : '구장 뷰';
  };
  q('.v-exit').onclick = onExit;
  el.btnOut.onclick = () => {
    cue('select');
    for (const d of outDigits) memo.set(d, 'out');
    drawMemo(); drawPlayPad();
  };
  el.btnMclr.onclick = () => { cue('select'); memo.clear(); drawMemo(); drawPlayPad(); };
  root.querySelectorAll('.tab').forEach(t => {
    t.onclick = () => {
      cue('select'); histTab = t.dataset.tab;
      if (solo) drawHistory(practice.myHist, practice.opHist, practice.mode === 'ai');
      else if (onlineView) drawHistory(onlineView.myHistory, onlineView.peerHistory, true);
    };
  });
  el.btnRand.onclick = () => {
    cue('select');
    if (!canSetup()) return;
    setupInput.reset(randomSecret(curPreset()), curPreset().digits - 1);
    drawSetupPad();
  };
  el.btnOk.onclick = () => {
    const preset = curPreset();
    if (!canSetup() || !validDigits(setupInput.cells, preset)) return;
    cue('move');
    if (solo) {
      notes.reset();
      practice.mySecret = setupInput.cells.slice();
      el.setup.hidden = true;
      el.secretPill.hidden = false;
      el.secretVal.textContent = practice.mySecret.join(' ');
      setBanner('1회초 내 공격! 숫자를 골라 치세요.', false, 2600);
      refreshPractice();
    } else {
      onSecret?.(setupInput.cells.slice());
      drawSetupPad();
    }
  };
  el.btnSwing.onclick = () => {
    if (solo) return submitPractice();
    if (!canType() || !validDigits(input.cells, STD)) return;
    const digits = input.cells.slice(); input.reset();
    cue('move');
    drawPlayPad();
    onGuess?.(digits);
  };

  if (solo) {
    root.querySelectorAll('[data-smode]').forEach(b => {
      b.onclick = () => { cue('select'); practice.mode = b.dataset.smode; resetPractice(); };
    });
    root.querySelectorAll('[data-spreset]').forEach(b => {
      b.onclick = () => { cue('select'); practice.presetId = b.dataset.spreset; resetPractice(); };
    });
    q('.v-restart').onclick = () => { cue('start'); resetPractice(); };
    resetPractice();
  } else {
    el.setup.hidden = false;
    drawSetupPad();
    drawMemo();
    drawPlayPad();
    drawHistory([], [], true);
    syncPlayers(true);
  }

  const onKeyDown = e => {
    if (document.querySelector('dialog[open]')) return;
    if (e.code === 'KeyR') return; // 정원 도감 단축키 허용
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onExit(); return; }
    if (e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return;
    const setup = canSetup();
    if (!setup && !canType()) return;
    const key = e.key;
    if (key === 'Enter') {
      const submit = setup ? el.btnOk : el.btnSwing;
      if (!submit.disabled) { e.preventDefault(); if (!e.repeat) submit.click(); }
      return;
    }
    const digit = /^[0-9]$/.test(key);
    if (!digit && !['Backspace','Delete','ArrowLeft','ArrowRight'].includes(key)) return;
    e.preventDefault();
    if (!digit || !e.repeat) edit(setup ? setupInput : input, digit ? Number(key) : key);
  };
  window.addEventListener('keydown', onKeyDown);

  return {
    update(view) {
      if (solo) return;
      const prev = onlineView;
      onlineView = view;
      if (prev?.phase === 'setup' && view.phase !== 'setup') notes.reset();

      // 새 확정 공격이 들어왔으면 투구·타격 3D 애니메이션 재생!
      if (view.ply > lastPly) {
        const entry = view.entries[view.entries.length - 1];
        lastPly = view.ply;
        if (entry) {
          const isMe = entry.attacker === view.side;
          if (isMe) input.reset();
          if (isMe && entry.result.out && entry.guess) entry.guess.forEach(d => outDigits.add(d));
          // 연출하는 순간의 투수/타자 역할 고정
          syncPlayers(isMe);
          busy = true;
          drawPlayPad();
          playPitchSound();
          stage.playPitch(entry.kind, {
            onImpact: () => {
              playResultSound(entry.kind);
              setLights(entry, isMe);
              const desc = entry.timeout
                ? (isMe ? '시간이 지나 아웃! 다음 차례엔 꼭 입력해요.' : '상대가 시간 초과로 아웃됐어요.')
                : entry.result.homerun ? '담장을 넘기는 완벽한 홈런!' : isMe ? '내 공격 결과' : `${opName}의 공격 결과`;
              showCallout(entry.guess, entry.text, desc, entry.kind);
              histTab = isMe ? 'me' : 'op';
              drawHistory(view.myHistory, view.peerHistory, true);
              drawMemo();
            },
            onDone: () => {
              busy = false;
              if (onlineView) {
                syncPlayers(onlineView.attacker === onlineView.side);
                if (onlineView.mine) histTab = 'me';
                drawHistory(onlineView.myHistory, onlineView.peerHistory, true);
                drawPlayPad();
              }
            },
          });
        }
      }

      const sec = Math.ceil(view.remaining / 1000);
      el.tcell.hidden = false;
      el.time.textContent = view.finished ? '종료' : `${sec}초`;
      const urgent = !view.finished && sec <= 10 && (view.phase === 'setup' ? !view.myReady : view.mine);
      el.tcell.classList.toggle('urgent', urgent);
      if (urgent && sec !== lastTickSec) {
        lastTickSec = sec;
        sound(820, 0.05, 0, 0.035);
      }

      el.inn.textContent = view.inningLabel;
      if (view.phase === 'setup') {
        el.role.textContent = view.myReady ? '상대 대기' : '비밀 설정';
        el.setup.hidden = false;
        el.setupMsg.innerHTML = view.myReady
          ? `내 비밀 숫자 <b>${view.mySecret.join(' ')}</b> 확정! ${subject(opName)} 정할 때까지 기다려요.`
          : `상대가 맞힐 서로 다른 숫자 <b>${STD.digits}개</b>를 고르세요. 같은 칸을 두 번 누르면 메모해요. (${sec}초)`;
        if (view.mySecret && !prev?.mySecret) setupInput.reset(view.mySecret);
        drawSetupPad();
        el.hint.textContent = view.myReady ? '상대 준비 대기 중…' : `비밀 숫자 ${STD.digits}개를 정해 주세요`;
        el.hint.className = 'hint wait';
      } else {
        el.setup.hidden = true;
        if (view.mySecret) {
          el.secretPill.hidden = false;
          el.secretVal.textContent = view.mySecret.join(' ');
        }
        const myTurn = view.attacker === view.side;
        el.role.textContent = view.finished ? '확인 중' : myTurn ? '내 공격' : '상대 공격';
        if (!busy) syncPlayers(myTurn);
        if (view.finished) {
          el.hint.textContent = '결과와 비밀 숫자를 확인하고 있어요…';
          el.hint.className = 'hint wait';
          setBanner('비밀 숫자와 경기 결과를 확인하고 있어요…');
        } else if (view.pending) {
          el.hint.textContent = '판정 결과를 받고 있어요…';
          el.hint.className = 'hint wait';
        } else if (myTurn) {
          el.hint.textContent = view.topSolved && view.half === 'bottom' ? '말공격 마지막 반격 기회!' : '칸을 두 번 누르면 메모';
          el.hint.className = 'hint';
          if (prev?.phase === 'setup' || (prev && prev.attacker !== view.side)) {
            if (view.topSolved && view.half === 'bottom') setBanner('상대가 홈런! 이번 말공격에 맞히면 무승부예요!', true);
            else if (view.missed[view.side]) setBanner('이번에도 놓치면 져요! 숫자를 입력해 주세요.', true);
            else setBanner(`${view.inningLabel} 내 공격! ${view.limit / 1000}초 안에 숫자를 쳐 보세요.`, false, 2600);
            if (!busy) { histTab = 'me'; drawHistory(view.myHistory, view.peerHistory, true); }
          }
        } else {
          el.hint.textContent = `${subject(opName)} 공격 숫자를 고르는 중…`;
          el.hint.className = 'hint wait';
          if (prev?.phase === 'setup' || (prev && prev.attacker === view.side)) {
            setBanner(view.topSolved && view.half === 'bottom' ? `내 홈런! ${opName}의 마지막 말공격 수비!` : `${view.inningLabel} 수비 차례!`, false, 2600);
          }
        }
      }

      if (!busy) {
        drawHistory(view.myHistory, view.peerHistory, true);
        drawMemo();
        drawPlayPad();
      }
      q('.v-exit').disabled = view.finished;
    },
    close() {
      notes.close();
      window.removeEventListener('keydown', onKeyDown);
      clearTimeout(calloutTimer); clearTimeout(bannerTimer); clearTimeout(aiTimer);
      stage.destroy();
      root.remove();
    },
  };
}
