import { initialPosition, playMove, status, canMate } from './chess-rules.js';
import { BoardDuel, hashText } from './board-duel.js';
export { RECOVERY } from './board-duel.js';

const other = side => side === 'w' ? 'b' : 'w';
const square = i => Number.isInteger(i) && i >= 0 && i < 64;
function cleanMove(m) {
  if (!square(m?.from) || !square(m.to)) return null;
  const {from,to,promotion} = m;
  if (promotion === undefined) return {from,to};
  return ['Q','R','B','N'].includes(promotion) ? {from,to,promotion} : null;
}

// 통신 오류 대조용. 이전 수까지 포함해 반복 국면 이력과 각 수의 소요 시간이 같은지 확인한다.
function checksum(hash, p, spent, move) {
  const text = [p.ply,p.turn,p.castling,p.ep,p.halfmove,p.board.join(','),
    spent,move?.from,move?.to,move?.promotion].join('|');
  return hashText(hash,text);
}

const rules = {initialPosition,cleanMove,playMove,checksum,status,other,canWin:canMate,
  idle:p=>p.ply<2, same:(a,b)=>a.from===b.from && a.to===b.to && a.promotion===b.promotion};
export class ChessGame extends BoardDuel {
  constructor(side,t) { super(side,t,rules); }
}
