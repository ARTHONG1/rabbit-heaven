// 빈칸은 '' 하나로 표현한다. 숫자 야구의 0도 한 칸을 차지한다.
export class CellEntry {
  constructor(size) {
    this.cells = Array(size).fill('');
    this.select(0);
  }
  get full() { return !this.cells.includes(''); }
  get empty() { return this.cells.every(c => c === ''); }
  get finished() { return this.full && this.typed.length > 0; }
  // 자동으로 이동한 칸은 첫 터치만으로 메모가 열리지 않도록 구분한다.
  tap(i) {
    const repeated = this.selected && this.cursor === i;
    this.select(i);
    this.selected = !repeated;
    return repeated;
  }
  select(i) {
    this.selected = false;
    this.cursor = i;
    this.typed = [];
  }
  move(step) {
    const n = this.cells.length;
    this.select((this.cursor + step + n) % n);
  }
  reset(values = Array(this.cells.length).fill(''), fallback = 0) {
    this.cells.splice(0, this.cells.length, ...values);
    this.select(this.full ? fallback : this.cells.indexOf(''));
  }
  put(value) {
    if (this.finished) return false;
    const i = this.cursor, n = this.cells.length;
    this.selected = false;
    this.cells[i] = value;
    this.typed.push(i);
    for (let j = 1; j < n; j++) {
      const next = (i + j) % n;
      if (this.cells[next] === '') { this.cursor = next; break; }
    }
    return true;
  }
  // 직접 선택한 뒤에는 빈칸이어도 다른 자리를 지우지 않는다.
  // 연속 입력 중 Backspace는 입력 순서를 거슬러 한 칸씩 지운다.
  erase(back = true) {
    this.selected = false;
    const i = back && this.typed.length ? this.typed.pop() : this.cursor;
    if (this.cells[i] === '') return false;
    if (!back) this.typed = [];
    this.cells[i] = '';
    this.cursor = i;
    return true;
  }
}
