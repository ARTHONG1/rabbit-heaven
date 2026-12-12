// 오목 배틀: 가까운 토끼에게 신청(E) → 상대가 수락해야 시작, 거절·시간 초과·취소면 끝
// 메시지는 개인 수신함으로 짧은 JSON. 수마다 전체 수 목록을 보내고 3초마다 다시 보내 유실을 복구
import { P } from './player.js';
import { REMOTE, MAXR, NET, sendDirect, onDirect, netOnline } from './net.js';
import { NICK, nickText } from './names.js';
import { fate } from './fate.js';
import { guguBattle } from './gugu.js';
// 대결 종목: 오목(턴제), 19단(같은 문제·점수 비교), 가위바위보(3판 2선승)
const KINDS = { omok: '⚫ 오목', gugu: '🧮 19단', rps: '✊ 가위바위보', kkt: '🔤 쿵쿵따' };
// 쿵쿵따: 세 글자 끝말잇기, 차례마다 15초. 못 이으면 패배
const KK_SEC = 15, KK_START = ['토끼풀', '도토리', '무지개', '바나나', '개나리', '구구단', '눈썰매', '고구마', '자전거', '호랑이'];
const kkMine = () => ((S.words.length - 1) % 2 === 0) === (S.me === 1);
const kkOk = (w, b) => /^[가-힣]{3}$/.test(w) && w[0] === b[b.length - 1].slice(-1) && !b.includes(w);
const RPS = ['✊', '✌️', '🖐'];

const N = 15, NEAR = 4.5, ASK_SEC = 20, GONE_SEC = 15;
let S = null;          // 진행 중인 상태 {g, op, opNick, me(1흑/2백), phase:'asking'|'asked'|'play'|'over', moves[], t0, seen}
let nearR = null, el = {}, lastHb = 0, lastNear = 0;
const now = () => performance.now();
const name = (n) => nickText(n) || '친구 토끼';

const CSS = `#ok-near{position:fixed;left:50%;bottom:16px;transform:translateX(-50%);background:#14121acc;padding:7px 14px;border-radius:999px;font-size:13px;backdrop-filter:blur(6px);display:none;cursor:pointer}
#ok-near b{color:#ffd98a}
#ok{position:fixed;inset:0;display:none;place-items:center;background:#0006;z-index:9}
#ok .card{background:#1b1822f2;border-radius:14px;padding:16px 18px;box-shadow:0 10px 40px #0008;text-align:center;max-width:94vw}
#ok h3{margin:0 0 8px;font-size:16px;font-weight:600}
#ok p{margin:6px 0 10px;opacity:.85}
#ok button{border:0;border-radius:999px;padding:7px 16px;margin:0 4px;font:inherit;cursor:pointer;background:#ffffff22;color:inherit}
#ok button.y{background:#f6c560;color:#2a1d05;font-weight:600}
#ok canvas{display:block;margin:6px auto;border-radius:8px;cursor:pointer;touch-action:none}`;

function ui() {
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  el.near = document.createElement('div'); el.near.id = 'ok-near'; document.body.appendChild(el.near);
  el.wrap = document.createElement('div'); el.wrap.id = 'ok';
  el.wrap.innerHTML = '<div class="card"><h3 id="ok-h"></h3><p id="ok-p"></p><canvas id="ok-c"></canvas><div id="ok-b"></div></div>';
  document.body.appendChild(el.wrap);
  el.h = el.wrap.querySelector('#ok-h'); el.p = el.wrap.querySelector('#ok-p'); el.c = el.wrap.querySelector('#ok-c'); el.b = el.wrap.querySelector('#ok-b');
  el.near.onclick = () => ask();
  el.c.onclick = (e) => {
    const r = el.c.getBoundingClientRect(), cell = r.width / N;
    place(Math.floor((e.clientY - r.top) / cell) * N + Math.floor((e.clientX - r.left) / cell));
  };
}
function buttons(list) {
  el.b.innerHTML = '';
  for (const [t, fn, y] of list) { const b = document.createElement('button'); b.textContent = t; if (y) b.className = 'y'; b.onclick = (e) => { e.currentTarget.blur(); fn(); }; el.b.appendChild(b); }
}
function show(on) { el.wrap.style.display = on ? 'grid' : 'none'; P.lock = !!on; }

// ── 신청·수락 ──
function ask() {
  if (S || P.lock2 || !nearR || !netOnline()) return;
  S = { g: (Math.random() * 1e9) | 0, op: nearR.id, opNick: nearR.nick, me: 1, phase: 'pick', moves: [], t0: now(), seen: now() };
  render();
}
function pick(kind) {
  if (!S || S.phase !== 'pick') return;
  S.kind = kind; S.phase = 'asking'; S.t0 = now();
  sendDirect(S.op, { t: 'ask', g: S.g, nick: NICK.code, kind });
  render();
}
function answer(ok) {
  if (!S || S.phase !== 'asked') return;
  sendDirect(S.op, { t: 'ans', g: S.g, ok });
  if (ok) { S.phase = 'play'; S.seen = now(); begin(); } else end('거절했어요. 배틀이 취소됐어요.');
}
function end(msg) {
  if (!S) return;
  S.phase = 'over'; S.msg = msg; render();
}
function close() {
  if (S && S.phase !== 'over') sendDirect(S.op, { t: 'quit', g: S.g });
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
  if (!S || S.phase !== 'play' || turn() !== S.me || i < 0 || i >= N * N || S.moves.includes(i)) return;
  S.moves.push(i); sendDirect(S.op, { t: 'mv', g: S.g, m: S.moves }); after();
}
function after() {
  const w = winner(S.moves);
  if (w === 3) end('비겼어요!');
  else if (w) result(w === S.me);
  else render();
}

onDirect((m) => {
  if (m.t === 'ask') {
    if ((S && S.phase !== 'over') || P.lock2) { sendDirect(m.from, { t: 'ans', g: m.g, ok: false, busy: true }); return; } // 대국 중·19단 게임 중이면 자동 사양
    S = { g: m.g, op: m.from, opNick: m.nick, me: 2, phase: 'asked', kind: KINDS[m.kind] ? m.kind : 'omok', moves: [], t0: now(), seen: now() };
    render(); return;
  }
  if (!S || m.g !== S.g || m.from !== S.op) return;
  S.seen = now();
  if (m.t === 'ans' && S.phase === 'asking') {
    if (m.ok) { S.phase = 'play'; begin(); } else end(m.busy ? `${name(S.opNick)}는 지금 다른 배틀 중이에요.` : `${name(S.opNick)}가 거절했어요. 배틀이 취소됐어요.`);
  } else if (m.t === 'quit' && S.phase !== 'over') {
    end(S.phase === 'play' ? `${name(S.opNick)}가 나갔어요.` : '상대가 신청을 취소했어요.');
  } else if (m.t === 'sc' && S.kind === 'gugu') { S.opScore = m.v; S.opAt = now(); judgeGugu();
  } else if (m.t === 'rp' && S.kind === 'rps' && S.phase === 'play') { if (m.r === S.round) { S.opHand = m.h; judgeRps(); }
  } else if (S.kind === 'kkt' && S.phase === 'play') {
    if (m.t === 'kt') result(true, `<br>${name(S.opNick)}가 ${KK_SEC}초 안에 못 이었어요.`);
    else if (m.t === 'kw' && Array.isArray(m.w)) { const a = m.w, b = S.words; if (!kkMine() && a.length === b.length + 1 && b.every((v, k) => v === a[k]) && kkOk(a[a.length - 1], b)) { S.words = a.slice(); S.tt = now(); S.err = ''; render(); } }
  } else if (S.kind === 'omok' && (m.t === 'mv' || m.t === 'hb') && S.phase === 'play' && Array.isArray(m.m)) {
    // 상대 목록이 내 목록을 이어 가고 한 수 더 많을 때만 반영
    const a = m.m, b = S.moves;
    if (a.length === b.length + 1 && b.every((v, k) => v === a[k]) && a[a.length - 1] >= 0 && a[a.length - 1] < N * N && !b.includes(a[a.length - 1])) { S.moves = a.slice(); after(); }
  }
});


// ── 승패 → 세계 이동 ──
function result(win, extra = '') {
  end((win ? '🎉 이겼어요!' : '아쉽게 졌어요.') + extra + '<br><small>' + fate(win) + '</small>');
}
// ── 종목 시작 ──
function begin() {
  S.seen = now();
  if (S.kind === 'gugu') {
    S.myScore = null; S.opScore = null; show(false);
    guguBattle(S.g, `🧮 19단 대결 vs ${name(S.opNick)}`, (v) => {
      if (!S) return;
      S.myScore = v; sendDirect(S.op, { t: 'sc', g: S.g, v });
      if (v < 0) { S.phase = 'play'; end('기권했어요.<br><small>' + fate(false) + '</small>'); return; }
      render(); judgeGugu();
    });
    return;
  }
  if (S.kind === 'kkt') { S.words = [KK_START[Math.abs(S.g) % KK_START.length]]; S.tt = now(); S.err = ''; }
  if (S.kind === 'rps') { S.round = 1; S.win = 0; S.lose = 0; S.myHand = -1; S.opHand = -1; S.log = ''; }
  render();
}
function judgeGugu() {
  if (!S || S.kind !== 'gugu' || S.phase === 'over') return;
  if (S.opScore !== null && S.opScore < 0) { if (S.myScore === null) return; result(true, `<br>${name(S.opNick)}가 기권했어요.`); return; }
  if (S.myScore === null || S.opScore === null) return;
  const t = `<br>나 ${S.myScore}점 : ${S.opScore}점 ${name(S.opNick)}`;
  if (S.myScore === S.opScore) end('비겼어요!' + t); else result(S.myScore > S.opScore, t);
}
function hand(h) {
  if (!S || S.kind !== 'rps' || S.phase !== 'play' || S.myHand >= 0) return;
  S.myHand = h; sendDirect(S.op, { t: 'rp', g: S.g, r: S.round, h }); judgeRps(); render();
}
function judgeRps() {
  if (S.myHand < 0 || S.opHand < 0) return render();
  const d = (S.myHand - S.opHand + 3) % 3; // 0 무, 1 짐(✊<🖐…), 2 이김
  const r = d === 0 ? '무' : d === 2 ? '승' : '패';
  if (d === 2) S.win++; else if (d === 1) S.lose++;
  S.log += `${S.round}판 ${RPS[S.myHand]} vs ${RPS[S.opHand]} → ${r}<br>`;
  S.round++; S.myHand = -1; S.opHand = -1;
  if (S.win >= 2 || S.lose >= 2) result(S.win > S.lose, `<br>${S.win} : ${S.lose}`); else render();
}

function kkSend(w) {
  if (!S || S.kind !== 'kkt' || S.phase !== 'play' || !kkMine()) return;
  if (!kkOk(w, S.words)) { S.err = S.words.includes(w) ? '이미 나온 낱말이에요!' : `‘${S.words[S.words.length - 1].slice(-1)}’(으)로 시작하는 세 글자 낱말을 써요.`; render(); return; }
  S.words.push(w); S.tt = now(); S.err = ''; sendDirect(S.op, { t: 'kw', g: S.g, w: S.words }); render();
}
function kkRender(op) {
  const mine = kkMine(), last = S.words[S.words.length - 1];
  el.h.textContent = `🔤 쿵쿵따 · ${mine ? '내 차례!' : op + ' 차례'}`;
  el.p.innerHTML = `${S.words.slice(-6).map((w) => `<b>${w}</b>`).join(' 쿵쿵따 → ')}<br><b id="kk-t" style="color:#ffd98a;font-size:18px"></b><br>` +
    (mine ? `‘<b>${last.slice(-1)}</b>’(으)로 시작하는 세 글자 낱말! ${KK_SEC}초 안에 못 이으면 져요.` : '상대가 잇는 중…') + (S.err ? `<br><span style="color:#ff8a7a">${S.err}</span>` : '');
  buttons([['기권', () => { sendDirect(S.op, { t: 'kt', g: S.g }); result(false, '<br>기권했어요.'); }]]);
  if (!mine) return;
  const f = document.createElement('div'); f.style.margin = '0 0 10px';
  f.innerHTML = '<input id="kk-in" maxlength="3" autocomplete="off" style="font:600 20px system-ui;width:7em;text-align:center;padding:6px;border-radius:10px;border:0"> <button class="y">쿵쿵따!</button>';
  const inp = f.firstChild, go = () => kkSend(inp.value.trim());
  inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter' && !e.isComposing) go(); });
  f.lastChild.onclick = go; el.b.prepend(f); inp.focus();
}
// ── 그리기 ──
function render() {
  if (!S) return show(false);
  show(true);
  const op = name(S.opNick), board = S.phase === 'play' || (S.phase === 'over' && S.moves.length);
  el.c.style.display = board && S.kind === 'omok' ? 'block' : 'none';
  const K = KINDS[S.kind] || '';
  if (S.phase === 'pick') { el.h.textContent = '어떤 게임으로 대결할까요?'; el.p.textContent = `${op}에게 신청할 게임을 고르세요. 이기면 ☁️천국, 지면 🔥지옥!`; buttons([...Object.entries(KINDS).map(([k, t]) => [t, () => pick(k), 1]), ['취소', () => { S = null; show(false); }]]); }
  else if (S.phase === 'asking') { el.h.textContent = K + ' 대결 신청'; el.p.textContent = `${op}에게 신청했어요. 수락을 기다리는 중… (${ASK_SEC}초)`; buttons([['취소', close]]); }
  else if (S.phase === 'asked') { el.h.textContent = K + ' 대결 신청이 왔어요!'; el.p.textContent = `${op}가 ${K} 대결을 하고 싶대요. 이기면 ☁️천국, 지면 🔥지옥! 할까요?`; buttons([['수락', () => answer(true), 1], ['거절', () => answer(false)]]); }
  else if (S.phase === 'play' && S.kind === 'gugu') { el.h.textContent = '🧮 19단 대결'; el.p.textContent = `나 ${S.myScore}점. ${name(S.opNick)}가 끝내길 기다리는 중…`; buttons([]); }
  else if (S.phase === 'play' && S.kind === 'kkt') kkRender(op);
  else if (S.phase === 'play' && S.kind === 'rps') {
    el.h.textContent = `✊ 가위바위보 ${S.round}판 (3판 2선승) · ${S.win} : ${S.lose}`;
    el.p.innerHTML = (S.log || '') + (S.myHand >= 0 ? `나는 ${RPS[S.myHand]}! ${op}를 기다리는 중…` : '하나를 고르세요!');
    buttons(S.myHand >= 0 ? [] : RPS.map((t, k) => [t, () => hand(k), 1]));
  }
  else if (S.phase === 'play') {
    el.h.textContent = `${name(NICK.code)} ${S.me === 1 ? '●' : '○'}  vs  ${S.me === 1 ? '○' : '●'} ${op}`;
    el.p.textContent = turn() === S.me ? '내 차례예요. 빈 칸을 눌러 돌을 놓으세요.' : `${op}의 차례… (다섯 개를 먼저 이으면 승리)`;
    buttons([['기권', () => { sendDirect(S.op, { t: 'quit', g: S.g }); end('기권했어요.'); }]]);
  } else { el.h.textContent = K + ' 대결 끝'; el.p.innerHTML = S.msg; buttons([['닫기', close, 1]]); }
  if (board) draw();
}
function draw() {
  const px = Math.min(420, innerWidth * 0.86, innerHeight * 0.62) | 0, dpr = Math.min(2, devicePixelRatio);
  el.c.style.width = el.c.style.height = px + 'px';
  if (el.c.width !== px * dpr) { el.c.width = el.c.height = px * dpr; }
  const g = el.c.getContext('2d'), s = el.c.width / N;
  g.fillStyle = '#e3b871'; g.fillRect(0, 0, el.c.width, el.c.height);
  g.strokeStyle = '#6b4a1e'; g.lineWidth = Math.max(1, dpr);
  g.beginPath();
  for (let k = 0; k < N; k++) { const o = s * (k + 0.5); g.moveTo(s / 2, o); g.lineTo(el.c.width - s / 2, o); g.moveTo(o, s / 2); g.lineTo(o, el.c.height - s / 2); }
  g.stroke();
  for (const [x, y] of [[3, 3], [11, 3], [7, 7], [3, 11], [11, 11]]) { g.fillStyle = '#6b4a1e'; g.beginPath(); g.arc(s * (x + 0.5), s * (y + 0.5), s * 0.1, 0, 7); g.fill(); }
  S.moves.forEach((i, k) => {
    const cx = s * ((i % N) + 0.5), cy = s * (((i / N) | 0) + 0.5);
    g.fillStyle = k % 2 ? '#f7f4ee' : '#1d1b20'; g.beginPath(); g.arc(cx, cy, s * 0.43, 0, 7); g.fill();
    if (k === S.moves.length - 1) { g.strokeStyle = '#e8443a'; g.lineWidth = 2 * dpr; g.beginPath(); g.arc(cx, cy, s * 0.2, 0, 7); g.stroke(); g.lineWidth = Math.max(1, dpr); g.strokeStyle = '#6b4a1e'; }
  });
}

// 매 프레임: 가까운 토끼 찾기(0.25초마다), 신청 시간 초과, 상대 연결 확인
export function omokUpdate(t) {
  if (S) {
    if (S.phase === 'asking' && t - S.t0 > ASK_SEC * 1000) { sendDirect(S.op, { t: 'quit', g: S.g }); end(`${name(S.opNick)}가 대답하지 않았어요. 배틀이 취소됐어요.`); }
    if (S.phase === 'asked' && t - S.t0 > ASK_SEC * 1000) end('시간이 지나 신청이 취소됐어요.');
    if (S.phase === 'play' && S.kind === 'kkt') {
      const left = KK_SEC - (t - S.tt) / 1000, tm = document.getElementById('kk-t');
      if (tm) tm.textContent = `⏱ ${Math.max(0, Math.ceil(left))}초`;
      if (kkMine() && left <= 0) { sendDirect(S.op, { t: 'kt', g: S.g }); result(false, `<br>${KK_SEC}초 안에 못 이었어요.`); }
      else if (!kkMine() && left < -6) result(true, `<br>${name(S.opNick)}가 ${KK_SEC}초 안에 못 이었어요.`);
    }
    if (S.phase === 'play') {
      if (t - lastHb > 3000) {
        lastHb = t;
        sendDirect(S.op, S.kind === 'omok' ? { t: 'hb', g: S.g, m: S.moves } : S.kind === 'gugu' && S.myScore !== null ? { t: 'sc', g: S.g, v: S.myScore } : S.kind === 'rps' && S.myHand >= 0 ? { t: 'rp', g: S.g, r: S.round, h: S.myHand } : S.kind === 'kkt' ? { t: 'kw', g: S.g, w: S.words } : { t: 'hb', g: S.g });
      }
      if (t - S.seen > GONE_SEC * 1000) {
        // 19단 대결 중 연결이 끊기면 내 점수로 이긴 것으로
        if (S.kind === 'gugu' && S.myScore !== null && S.myScore >= 0) result(true, `<br>${name(S.opNick)}와 연결이 끊겼어요.`);
        else if (!(S.kind === 'gugu' && S.myScore === null)) end(`${name(S.opNick)}와 연결이 끊겼어요.`);
      }
    }
  }
  if (t - lastNear < 250) return; lastNear = t;
  nearR = null; let best = NEAR * NEAR;
  if (!S) for (let i = 0; i < MAXR; i++) { const r = REMOTE[i]; if (!r.alive) continue; const d = (r.x - P.x) ** 2 + (r.z - P.z) ** 2; if (d < best) { best = d; nearR = r; } }
  if (nearR) { el.near.innerHTML = `<b>E</b> 또는 클릭: ${name(nearR.nick)}에게 게임 대결 신청`; el.near.style.display = 'block'; }
  else el.near.style.display = 'none';
}
export function initOmok() {
  ui();
  addEventListener('keydown', (e) => {
    if (e.code === 'KeyE' && !e.repeat) ask();
    if (e.code === 'Escape' && S && S.phase !== 'play') { if (S.phase === 'asked') answer(false); else close(); }
  });
  addEventListener('resize', () => { if (S) render(); });
  addEventListener('pagehide', () => { if (S && S.phase !== 'over') sendDirect(S.op, { t: 'quit', g: S.g }); });
}
