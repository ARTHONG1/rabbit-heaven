// 0은 빈 점, 1은 흑, 2는 백. 이전 판은 건드리지 않아 연습에서 그대로 되돌릴 수 있다.
export const KOMI = 6.5;
export function newBoard(size=9) {
  if (![9,13,19].includes(size)) throw new RangeError('판 크기');
  const board=Array(size*size).fill(0);
  return {size,board,turn:1,ply:0,stones:0,played:0,last:-1,captures:[0,0,0],
    passes:0,dead:new Set(),approved:false,history:{key:board.join('')},result:null};
}
function neighbors(i,n) {
  const a=[];
  if (i>=n) a.push(i-n);
  if (i<n*n-n) a.push(i+n);
  if (i%n) a.push(i-1);
  if (i%n<n-1) a.push(i+1);
  return a;
}
// 같은 색 덩어리 또는 하나로 이어진 빈 공간과 그 가장자리의 색을 함께 찾는다.
function region(board,n,i) {
  const points=new Set([i]), edge=new Set();
  for (const p of points) for (const q of neighbors(p,n)) {
    if (board[q]===board[i]) points.add(q); else edge.add(board[q]);
  }
  return {points,edge};
}
export function score({board,size,dead}) {
  const live=board.map((v,i)=>dead.has(i)?0:v), owners=Array(board.length).fill(0);
  const totals=[0,0,KOMI], seen=new Set();
  for (const [i,v] of live.entries()) {
    if (v) totals[v]++;
    else if (!seen.has(i)) {
      const {points,edge}=region(live,size,i);
      const owner=edge.size===1 ? [...edge][0] : 0;
      for (const j of points) { owners[j]=owner; seen.add(j); }
      totals[owner]+=points.size;
    }
  }
  const [,black,white]=totals;
  return {black,white,owners,winner:black>white?1:2,margin:Math.abs(white-black)};
}
export function scoreText(p) {
  const {black,white,winner,margin}=score(p);
  return `흑 ${black}점 · 백 ${white}점 (덤 포함) · ${winner===1?'흑':'백'} ${margin}점 승`;
}
export function cleanMove(m) {
  const type=m?.type;
  if (['pass','accept','resume'].includes(type)) return {type};
  if (['place','mark'].includes(type) && Number.isInteger(m.at) && m.at>=0 && m.at<361) return {type,at:m.at};
  return null;
}
// 계가 제안도 한 차례다. 양쪽이 같은 표시를 연속해서 승인해야 끝난다.
export function attempt(p,input) {
  const move=cleanMove(input), {size,turn}=p;
  if (!move || p.result || move.at>=size*size) return {error:'지금은 둘 수 없어요.'};
  const {type,at}=move, next={...p,turn:3-turn,ply:p.ply+1,approved:false};
  if (p.passes===2) {
    if (type==='mark' && p.board[at]) {
      next.dead=new Set(p.dead);
      for (const i of region(p.board,size,at).points) {
        if (p.dead.has(at)) next.dead.delete(i); else next.dead.add(i);
      }
    } else if (type==='resume') {
      next.passes=0; next.dead=new Set();
    } else if (type==='accept') {
      next.approved=true;
      if (p.approved) { next.result='score'; next.winner=score(p).winner; }
    } else return {error:'죽은 돌을 선택하거나 점수를 확인해요.'};
  } else if (type==='pass') {
    next.passes++;
    if (next.passes===2 && p.played!==3) { next.result='empty'; next.winner=null; }
  } else if (type==='place') {
    if (p.board[at]) return {error:'이미 돌이 있는 자리예요.'};
    const board=p.board.slice(); board[at]=turn;
    let taken=0;
    for (const q of neighbors(at,size)) {
      if (board[q]!==next.turn) continue;
      const {points,edge}=region(board,size,q);
      if (!edge.has(0)) for (const i of points) { board[i]=0; taken++; }
    }
    if (!region(board,size,at).edge.has(0)) return {error:'자충수예요. 내 돌이 숨 쉴 곳이 없어요.'};
    const key=board.join('');
    for (let h=p.history;h;h=h.prev) if (h.key===key) return {error:'패 규칙으로 이전과 같은 판을 만들 수 없어요.'};
    next.history={key,prev:p.history};
    next.board=board; next.last=at; next.passes=0; next.stones++; next.played|=turn;
    next.captures=p.captures.slice(); next.captures[turn]+=taken;
  } else return {error:'착수하거나 한 수 쉬어 주세요.'};
  return {position:next};
}
