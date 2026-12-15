import { BoardDuel, hashText } from './board-duel.js';
import { newBoard, cleanMove, attempt } from './baduk-rules.js';

const rules={
  initialPosition:newBoard, cleanMove, other:side=>3-side,
  playMove:(p,m)=>attempt(p,m).position,
  status:p=>p, idle:p=>p.played!==3, canWin:()=>true,
  same:(a,b)=>a.type===b.type && a.at===b.at,
  checksum(hash,p,spent,m) {
    return hashText(hash,[p.ply,p.turn,p.history.key,p.passes,[...p.dead],p.approved,
      p.captures,p.result,p.winner,spent,m?.type,m?.at].join('|'));
  }
};
export class BadukGame extends BoardDuel {
  constructor(side,t) { super(side,t,rules); }
}
