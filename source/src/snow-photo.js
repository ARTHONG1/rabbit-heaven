// 게임 화면은 읽기만 한다. GPU의 표시 버퍼가 반환되기 전에 한 프레임만 인화한다.
import { CAM,P } from './player.js';
import { rng } from './math.js';

const W = 1440, H = 960, inset = 24, w = W - 2 * inset, h = 836;
const font = '"Apple SD Gothic Neo", system-ui, sans-serif';
let active;

// 세로 화면도 가로 엽서의 중앙 크롭을 쓴다. 잘리는 만큼 뒤로 물러나고,
// 눈사람 어깨와 금색 첫 숫자가 겹치지 않도록 오른쪽에서 약간 비껴 본다.
function compose(aspect, wide, pair, span, size) {
  const k = Math.min(1, aspect * h / w);
  const half = Math.tan(.95 / 2) * k;
  // Keep the camera in the clear central aisle even on a tall phone or at 6.6×.
  const angle = (wide ? .035 : pair ? .42 : .13)*k/(size*size);
  const cx = wide ? span*.3 : pair ? Math.min(4,span*.58+1) : 1.5;
  // 전경은 광장 진입로를 따라 높은 곳에서 내려다봐 나무와 집을 피한다.
  const d = wide ? Math.max(28.5/k-8,4.6*size/k) : (4.6*size+2.4)/k;
  const lift = wide ? Math.max(2.6, (d-15)*.28) : Math.max(2.05,d*.23);
  const pitch = Math.atan(.69 * half) - Math.atan(lift / d);
  const y = 1.6 + lift;
  Object.assign(CAM, { free:true, fov:.95, x:cx + d * Math.sin(angle), y, z:10 + d * Math.cos(angle),
    tx:cx, ty:y + d * Math.tan(pitch), tz:10 });
}

function dot(c, x, y, r, color) {
  c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
}

function sprig(c, x, y, side) {
  c.save(); c.translate(x,y); c.scale(side,1); c.lineCap = 'round';
  for (const a of [-.14,.32,1.02,1.54]) {
    c.save(); c.rotate(a);
    for (let i=0; i<10; i++) {
      const u = 7*i;
      c.strokeStyle = ['#135855','#347863','#689879'][i%3]; c.lineWidth = 5;
      c.beginPath(); c.moveTo(u+20, -17+i); c.lineTo(u,0); c.lineTo(u+20,17-i); c.stroke();
    }
    c.restore();
  }
  for (const [u,v] of [[1,0],[21,4],[8,20]]) {
    dot(c,u,v,11,'#ae2843'); dot(c,u,v-2,9,'#ed4c51'); dot(c,u-3,v-6,2.6,'#ffe8ba');
  }
  c.restore();
}

function caption(c, show) {
  c.fillStyle = '#fff9e9'; c.fillRect(0,860,W,100);
  c.textAlign = 'center';
  if (show) {
    c.fillStyle = '#174c54'; c.font = `800 37px ${font}`;
    c.fillText('천국도의 겨울',W/2,926);
    c.fillStyle = '#b57931'; c.font = 'italic bold 42px Georgia, serif';
    c.fillText('2027', W/2-192,927);
    c.font = `bold 30px ${font}`; c.fillText('✦',W/2+155,922);
  }
  for (const side of [-1,1]) {
    c.save(); c.translate(W/2,910); c.scale(side,1);
    c.fillStyle = '#c89b54'; c.fillRect(show ? 275 : 32,0,show ? 355 : 598,2);
    for (const x of [648,670]) { c.save(); c.translate(x,1); c.rotate(Math.PI/4); c.fillRect(-5,-5,10,10); c.restore(); }
    c.restore();
  }
}

function printCard(c, canvas, show) {
  const sw = Math.min(canvas.width, canvas.height * w/h), sh = sw*h/w;
  c.fillStyle = '#fff9e9'; c.fillRect(0,0,W,H);
  c.drawImage(canvas, (canvas.width-sw)/2, (canvas.height-sh)/2, sw,sh, inset,inset,w,h);
  const shade = c.createRadialGradient(720,500,340,720,500,870);
  shade.addColorStop(0,'#102a5100'); shade.addColorStop(1,'#0e234d78');
  c.fillStyle = shade; c.fillRect(inset,inset,w,h);
  const r = rng(202712);
  for (let i=0; i<170; i++) {
    const x=36+r()*1368, y=36+r()*812;
    if (x>250 && x<1300 && y>420 && y<750) continue;
    const size = 1+5*r()**4;
    if (size>4) dot(c,x,y,size*2,'#e7fcff26');
    dot(c,x,y,size,i%8 ? '#ffffffba' : '#ffebaa');
  }
  c.strokeStyle='#ffe6a8d9'; c.lineWidth=2; c.strokeRect(40,40,W-80,h-32);
  sprig(c,45,45,1); sprig(c,W-45,45,-1);
  caption(c,show);
}

const css = `
.snow-photo{box-sizing:border-box;width:min(96vw,1080px);max-width:100%;max-height:96dvh;padding:clamp(10px,2vmin,22px);border:2px solid #bbebff80;border-radius:26px;color:#fffaed;background:linear-gradient(150deg,#275483,#17264f 72%);box-shadow:0 16px 65px #080e3577;text-align:center;font:750 clamp(14px,2vmin,18px)/1.3 ${font}}
.snow-photo::backdrop{background:#080f2cbd}
.snow-photo header,.snow-photo footer{display:flex;align-items:center;justify-content:center;gap:10px;flex-wrap:wrap}
.snow-photo header{justify-content:space-between;color:#ffe391}
.snow-photo strong{font-size:1.25em}
.snow-photo canvas{display:block;width:min(100%,max(220px,calc(144dvh - 250px)));height:auto;margin:12px auto 16px;box-shadow:0 5px 15px #060e2d70;border-radius:4px}
.snow-photo button,.snow-photo label{display:inline-flex;align-items:center;gap:5px;min-height:40px;cursor:pointer;white-space:nowrap}
.snow-photo button{color:white;border:1px solid #a1d7ff80;border-radius:22px;background:#ffffff15;box-shadow:0 3px #0e173d;padding:6px 15px}
.snow-photo button[aria-pressed=true]{background:#9bf1de;color:#17264f}
.snow-photo input{width:18px;height:18px;accent-color:#65ecda}
.snow-photo .save{color:#39243a;background:linear-gradient(#fff1a5,#ffbf45);border:2px solid #fff2b5;box-shadow:0 3px #bb6733;font-weight:900}
.snow-photo button:disabled{opacity:.55}
.snow-photo output{display:block;color:#ffd69a;margin-top:10px}
.snow-photo output:empty{display:none}
@media(max-width:540px),(max-height:470px){.snow-photo button{padding:5px 11px}.snow-photo footer{gap:8px}.snow-photo canvas{margin:8px auto 12px}}
`;

export function openPhoto({ close, style, span=2, size=1 }) {
  const dialog = document.createElement('dialog');
  dialog.className = 'snow-photo'; dialog.setAttribute('aria-label','겨울 엽서');
  dialog.innerHTML = `<style>${css}</style><header><strong>❄ 겨울 엽서</strong><button class="back">닫기 ×</button></header>
    <canvas width="${W}" height="${H}" role="img" aria-label="광장 트리 앞의 ${P.lamb?'붉은 양':'토끼'}${style ? (P.lamb?'과':'와')+' 내 눈사람' : ''}"></canvas>
    <footer><label><input type="checkbox" checked>연도와 문구</label>
    <button class="wide" aria-pressed="false">트리 전체</button><button class="again">다시 찍기</button>
    <button class="save" disabled>PNG 저장</button></footer><output></output>`;
  const get = s => dialog.querySelector(s);
  const card = get('canvas'), c = card.getContext('2d'), save = get('.save'), note = get('output');
  const label = get('input'), wide = get('.wide');
  const before = {...CAM};
  let aspect, pending, closed = false;
  function shoot(ratio) {
    aspect = ratio; pending = 2; save.disabled = true; note.textContent = '';
    compose(aspect, wide.getAttribute('aria-pressed') === 'true', !!style, span, size);
  }
  function frame(canvas) {
    if (!canvas.width || !canvas.height) return;
    const ratio = canvas.width / canvas.height;
    // 해상도/화면 방향이 바뀐 첫 프레임은 이전 시점이다.
    if (ratio !== aspect) { shoot(ratio); return; }
    // 첫 프레임은 직전 시점으로 소품이 선별되므로 다음 프레임을 인화한다.
    if (!pending || --pending) return;
    try { printCard(c,canvas,label.checked); save.disabled = false; }
    catch { note.textContent = '사진을 담지 못했어요. 다시 찍어 주세요.'; }
  }
  label.onchange = () => caption(c,label.checked);
  wide.onclick = () => {
    wide.setAttribute('aria-pressed',String(wide.getAttribute('aria-pressed') !== 'true'));
    shoot(aspect);
  };
  get('.again').onclick = () => shoot(aspect);
  save.onclick = () => {
    // 사용자 클릭 안에서 바로 다운로드한다. 인화한 화면과 파일은 같은 캔버스다.
    try {
      const a = document.createElement('a');
      a.download = '천국도-겨울엽서-2027.png'; a.href = card.toDataURL('image/png');
      dialog.append(a); a.click(); a.remove();
    } catch { note.textContent = '저장하지 못했어요. 다시 시도해 주세요.'; }
  };
  get('.back').onclick = () => close();
  dialog.oncancel = e => { e.preventDefault(); close(); };
  dialog.onkeydown = e => e.stopPropagation();
  document.body.append(dialog); dialog.showModal();
  active = frame;
  const game = document.getElementById('c');
  shoot(game?.height ? game.width / game.height : innerWidth / innerHeight);
  return () => {
    if (closed) return;
    closed = true; active = null;
    Object.assign(CAM,before);
    dialog.close(); dialog.remove();
    card.width = card.height = 0;
  };
}

export function afterPhotoFrame(canvas) {
  active?.(canvas);
}
