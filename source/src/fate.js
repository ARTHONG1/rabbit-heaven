// 승패에 따른 이동: 이기면 한 단계 위로(유배지→지옥도→천국도), 지면 한 단계 아래로(천국도→지옥도→유배지→게임 아웃)
import { CUR } from './realm.js';
import { P } from './player.js';
import { netStop } from './net.js';

const UP = { exile: 'hell', hell: 'heaven', heaven: 'heaven' };
const DOWN = { heaven: 'hell', hell: 'exile', exile: 'out' };
const MSG = { heaven: '☁️ 천국도로 올라가요!', hell: '🔥 지옥도로', exile: '⛓️ 유배지로 끌려가요…' };

export function fate(win) {
  const here = CUR.W.NAME, to = win ? UP[here] : DOWN[here];
  if (to === here) return '☁️ 이미 천국도에 있어요.';
  if (to === 'out') { setTimeout(gameOut, 1800); return '🚫 유배지에서도 졌어요… 게임 아웃!'; }
  setTimeout(() => window.__warp && window.__warp(to), 1800);
  return to === 'hell' ? (win ? '🔥 유배지를 탈출해 지옥도로 올라가요!' : '🔥 지옥도로 떨어져요…') : MSG[to];
}

// 게임 아웃: 화면을 덮고 움직임·통신을 멈춘다. 다시 하려면 새로 접속(새로고침)
export function gameOut() {
  if (document.getElementById('out')) return;
  P.lock = true; P.lock2 = true; P.out = true;
  netStop();
  for (const id of ['ok', 'gg', 'ok-near', 'gg-btn', 'ms', 'ms-near']) { const e = document.getElementById(id); if (e) e.style.display = 'none'; }
  const d = document.createElement('div'); d.id = 'out';
  d.style.cssText = 'position:fixed;inset:0;z-index:20;display:grid;place-items:center;background:radial-gradient(circle,#1a1d22ee 0%,#000000f6 75%);color:#eee;text-align:center;font-family:system-ui,sans-serif';
  d.innerHTML = `<div><div style="font-size:72px;font-weight:900;letter-spacing:6px;color:#ff4a3a;text-shadow:0 0 30px #ff2a1a88">GAME OUT</div>
    <div style="font-size:20px;margin:14px 0 6px">⛓️ 유배지에서도 지고 말았어요.</div>
    <div style="opacity:.75;margin-bottom:22px">이번 판은 여기까지! 다시 하려면 새로 접속해야 해요.</div>
    <button id="out-re" style="border:0;border-radius:999px;padding:10px 26px;font:600 16px system-ui;background:#f6c560;color:#2a1d05;cursor:pointer">다시 접속하기</button></div>`;
  document.body.appendChild(d);
  d.querySelector('#out-re').onclick = () => location.reload();
}
