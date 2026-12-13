// 승패에 따른 이동: 이기면 한 단계 위로(유배지→지옥도→천국도), 지면 한 단계 아래로(천국도→지옥도→유배지→게임 아웃)
import { applyResult } from './growth.js';
import { icons } from './expression-art.js';
import { CUR } from './realm.js';
import { P } from './player.js';
import { netStop } from './net.js';

const UP = { block: 'heaven', lodge: 'lodge', exile: 'hell', hell: 'heaven', heaven: 'heaven' };
const DOWN = { block: 'exile', lodge: 'hell', heaven: 'hell', hell: 'exile', exile: 'out' };
// 짧은 축하 효과: 한 번만 재생하고 노드 전체를 제거한다.
function celebrate() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const layer=document.createElement('div');
  layer.style.cssText='position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:15';
  document.body.append(layer);
  for(let i=0;i<26;i++) {
    const bit=document.createElement('i');
    bit.style.cssText=`position:absolute;top:-24px;left:${Math.random()*100}%;width:10px;height:16px;border-radius:4px;background:${['#ffe484','#ff8ea7','#81f8ce','#beabff'][i%4]}`;
    layer.append(bit);
    bit.animate([{transform:'translateY(0)'},{transform:`translate(${(Math.random()-.5)*25}vw,108vh) rotate(${450+i*31}deg)`}],{duration:1050+Math.random()*440,delay:Math.random()*260});
  }
  setTimeout(()=>layer.remove(),1800);
}
export function fate(win) {
  applyResult(P,win);
  const here = CUR.W.NAME, to = win ? UP[here] : DOWN[here];
  if (win) celebrate();
  if (to === here) return here === 'lodge' ? '생활동에서 계속 놀 수 있어요!' : '천국도에서 계속 놀 수 있어요!';
  P.travel=true;
  if (to === 'out') { setTimeout(gameOut, 1800); return '이번 모험은 여기까지예요.'; }
  setTimeout(() => window.__warp(to), 1800);
  const dest = { heaven:'천국도', hell:'지옥도', exile:'유배지' }[to];
  return `${dest}로 ${win?'올라가요!':'내려가요.'}`;
}

// 게임 아웃: 화면을 덮고 움직임·통신을 멈춘다. 다시 하려면 새로 접속(새로고침)
export function gameOut() {
  if (document.getElementById('out')) return;
  P.lock = true; P.lock2 = true; P.out = true;
  netStop();
  for (const id of ['ok', 'gg', 'ok-near', 'games-btn', 'ms', 'ms-near']) { const e = document.getElementById(id); if (e) e.style.display = 'none'; }
  const d = document.createElement('div'); d.id = 'out';
  d.setAttribute('role','dialog'); d.setAttribute('aria-label','모험 종료');
  d.style.display='grid';
  d.innerHTML = `<div class="card"><div class="badge">${icons[6]}</div><h2>이번 모험은 여기까지!</h2>
    <p>다시 도전하면 천국도에서 새 모험이 시작돼요.</p>
    <button id="out-re" class="y">다시 도전하기</button></div>`;
  document.body.appendChild(d);
  d.querySelector('button').focus();
  d.querySelector('button').onclick = () => location.reload();
}
