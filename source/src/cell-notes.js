// 화면 하나에만 존재한다. 입력 배열·대결 상태·통신 데이터와 공유하지 않는다.
const marks = { sure: ['✓', '확정'], maybe: ['?', '의심'], out: ['×', '제외'] };
export class CellNotes {
  constructor(pool) { this.reset(pool); }
  reset(pool = this.pool) {
    this.pool = pool.map(String);
    this.rows = new Map();
  }
  read(i) { return this.rows.get(i) ?? { mark: '', value: '', candidates: [] }; }
  setMark(i, mark, value) {
    if (mark && !Object.hasOwn(marks, mark)) return;
    const row = this.read(i);
    // 입력을 바꿔도 지난 차례에 어느 값에 표시했는지 남긴다. 0은 빈칸이 아니다.
    this.rows.set(i, { ...row, mark, value: mark ? String(value) : '' });
  }
  toggle(i, key) {
    const k = String(key);
    if (!this.pool.includes(k)) return;
    const row = this.read(i), set = new Set(row.candidates);
    if (!set.delete(k)) set.add(k);
    this.rows.set(i, { ...row, candidates: this.pool.filter(x => set.has(x)) });
  }
  clearCandidates(i) { this.rows.set(i, { ...this.read(i), candidates: [] }); }
  describe(i) {
    const {mark,value,candidates} = this.read(i);
    return [mark && `${value} ${marks[mark][1]}`.trim(), candidates.length ? `후보 ${candidates.join(', ')}` : ''].filter(Boolean).join(' · ');
  }
}

// 값과 후보가 섞이지 않게 작은 표지는 CSS로 그린다. 전체 내용은 접근성 이름에도 포함한다.
export function createCellNotes(root, pool, redraw) {
  const notes = new CellNotes(pool);
  const dialog = document.createElement('dialog');
  dialog.id = 'cell-notes';
  dialog.setAttribute('aria-labelledby', 'cell-notes-title');
  dialog.innerHTML = `<style>${css}</style>
    <div id="cell-notes-title"></div>
    <div class="private">나만 보는 추리 메모 · 정답 판정과 관계없어요</div>
    <div class="marks">${Object.entries(marks).map(([key,[symbol,label]]) =>
      `<button data-mark="${key}">${symbol} ${label}</button>`).join('')}</div>
    <div class="status"><strong role="status"></strong><button data-clear="mark">표시 지우기</button></div>
    <div class="options"><b>후보 · 여러 개 선택</b><button data-clear="candidates">후보 지우기</button></div>
    <div class="choices"></div>
    <button class="done" autofocus>완료</button>`;
  root.append(dialog);
  const find = s => dialog.querySelector(s), choices = find('.choices');
  let index, current;
  function refresh() {
    const {mark, value, candidates} = notes.read(index);
    for (const b of dialog.querySelectorAll('[data-mark]')) b.setAttribute('aria-pressed', String(mark === b.dataset.mark));
    for (const b of choices.children) b.setAttribute('aria-pressed', String(candidates.includes(b.dataset.candidate)));
    find('strong').textContent = mark ? `${value || '이 칸'} · ${marks[mark][1]}` : '표시 없음';
    find('[data-clear=mark]').disabled = !mark;
    find('[data-clear=candidates]').disabled = !candidates.length;
  }
  function open(i, value) {
    if (document.querySelector('dialog[open]')) return;
    index = i; current = String(value);
    find('#cell-notes-title').textContent = `${i+1}번 칸 메모  ·  ${current || '빈칸'}`;
    choices.replaceChildren(...notes.pool.map(k => {
      const b = document.createElement('button');
      b.dataset.candidate = k; b.textContent = k;
      b.setAttribute('aria-label', `후보 ${k}`);
      return b;
    }));
    refresh(); dialog.showModal(); dialog.scrollTop = 0;
  }
  function close() { if (dialog.open) dialog.close(); }
  dialog.onclick = e => {
    e.stopPropagation();
    const b = e.target.closest('button');
    if (!b || b.disabled || !dialog.open) return;
    const {mark, clear, candidate} = b.dataset;
    if (mark) notes.setMark(index, mark, current);
    else if (clear === 'mark') notes.setMark(index, '', '');
    else if (clear === 'candidates') notes.clearCandidates(index);
    else if (candidate) notes.toggle(index, candidate);
    else return close();
    refresh(); redraw();
  };
  dialog.onkeydown = e => {
    e.stopPropagation();
    if (e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
    const k = ({'-':'−','*':'×','/':'÷'})[e.key] || e.key;
    if (notes.pool.includes(k)) {
      e.preventDefault();
      if (!e.repeat) { notes.toggle(index,k); refresh(); redraw(); }
    }
  };
  function decorate(b, i, label) {
    const {mark, value, candidates} = notes.read(i), desc = notes.describe(i);
    const set = (key, val) => {
      if (val) { if (b.getAttribute(key) !== val) b.setAttribute(key,val); }
      else b.removeAttribute(key);
    };
    set('data-badge', mark && marks[mark][0] + value);
    set('data-note', mark);
    set('data-picks', candidates.length > 3 ? `${candidates.length}개` : candidates.join(''));
    set('aria-label', desc ? `${label} · 내 메모: ${desc}` : label);
    set('title', (desc ? desc + '\n' : '') + '같은 칸을 한 번 더 누르면 메모');
  }
  return {open, close, decorate, reset(next) { close(); notes.reset(next); }};
}

const css = `
dialog#cell-notes{width:min(360px,94vw);max-height:94dvh;margin:auto;padding:16px;overflow:auto;overscroll-behavior:contain;
  border:1.5px solid #748bc2;border-radius:22px;background:linear-gradient(140deg,#263b68,#171733);color:#f6f8ff;
  box-shadow:0 14px 48px #080c2b99;text-align:center;font:750 14px/1.3 system-ui,sans-serif}
dialog#cell-notes::backdrop{background:#040923a6;backdrop-filter:blur(2px)}
#cell-notes-title{font-size:19px;color:#8bffdd;font-weight:950}
#cell-notes .private{font-size:12px;margin:5px 0 14px;color:#cad8f4}
#cell-notes .marks,#cell-notes .choices{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}
#cell-notes .choices{grid-template-columns:repeat(5,1fr);margin:4px 0 12px}
#cell-notes .status,#cell-notes .options{display:flex;align-items:center;justify-content:space-between;gap:4px}
#cell-notes .status{border-bottom:1px solid #8495ca55;padding:4px 0;margin-bottom:5px;color:#dae5ff}
#cell-notes button{display:flex;justify-content:center;align-items:center;text-align:center;min-height:41px;border-radius:11px;
  font:850 15px/1 system-ui,sans-serif;cursor:pointer;touch-action:manipulation;color:var(--nc,#f8faff);box-shadow:none;
  border:1px solid #819ed566;margin:0;padding:0 5px;background:#101d3d;translate:none}
#cell-notes [data-mark=sure],[data-note=sure]{--nc:#80f4c9}
#cell-notes [data-mark=maybe],[data-note=maybe]{--nc:#ffda75}
#cell-notes [data-mark=out],[data-note=out]{--nc:#ff98a5}
#cell-notes [data-candidate]{font-size:19px}
#cell-notes [data-clear]{color:#c5d6f6;background:none;border:none;min-height:32px;font-size:13px}
#cell-notes button:disabled{cursor:default;opacity:.45}
#cell-notes .done,#cell-notes [aria-pressed=true]{background:var(--nc,#88f5d6);color:#102035;border-color:transparent}
#cell-notes .done{width:100%;font-size:16px}
#cell-notes button:focus-visible{outline:2px solid #fff;outline-offset:1px}
:is(#eq,#baseball) button[data-badge]::before{content:attr(data-badge);position:absolute;top:-5px;left:-3px;min-width:13px;
  border-radius:6px;padding:0 2px;background:var(--nc);color:#142041;font:950 10px/13px system-ui,sans-serif;box-shadow:0 1px 3px #050d2699}
:is(#eq .cells, #baseball .slots) button[data-picks]::after{content:attr(data-picks);position:absolute;left:50%;transform:translateX(-50%);
  bottom:-3px;width:auto;height:auto;border-radius:5px;padding:0 2px;background:#34477b;color:#e5efff;font:850 10px/12px system-ui,sans-serif;white-space:nowrap}
:is(#eq .cells, #baseball .slots) button[data-picks]:is(.active,.current)::after{background:#80f4d1;color:#142041}
:is(#eq .cells, #baseball .slots) button:is([data-picks],[data-badge]){font-size:clamp(14px,2.25dvh,21px)}
@media(max-height:470px){dialog#cell-notes{padding:9px 14px}#cell-notes .private{margin:2px 0 6px}
  #cell-notes button{min-height:33px}#cell-notes [data-clear]{min-height:26px}#cell-notes .choices{gap:4px;margin:2px 0 7px}}
`;
