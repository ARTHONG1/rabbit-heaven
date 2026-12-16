import {BoardDuel,hashText} from './board-duel.js';
import {N,start,area,move} from './prism-rules.js';

// In online play, both colors must place a castle before passes can decide a win.
const idle=p=>p.stock[1]===40||p.stock[2]===40;
const rules={
  initialPosition:start,other:side=>3-side,idle,canWin:()=>true,status:p=>p,
  cleanMove(m){
    if(m?.type==='pass'&&m.at===undefined)return {type:'pass'};
    if(m?.type==='place'&&Number.isInteger(m.at)&&m.at>=0&&m.at<N*N)return {type:'place',at:m.at};
    return null;
  },
  playMove(p,m){
    const {position:q}=move(p,m.type==='pass'?null:m.at);
    if(q?.result==='area'&&idle(q))return {...q,result:'empty',winner:null};
    return q;
  },
  same:(a,b)=>a.type===b.type&&a.at===b.at,
  checksum(hash,p,spent,m){
    return hashText(hash,[p.ply,p.turn,p.board.join(''),p.stock,p.passes,p.last,p.captured,
      p.result,p.winner,spent,m?.type,m?.at].join('|'));
  }
};
export class KingdomGame extends BoardDuel {
  constructor(side,t){super(side,t,rules);}
}
export function kingdomText(p){
  if(p.result==='empty')return '두 색 모두 성을 놓기 전이라 승패 없이 마쳤어요.';
  const winner=p.winner===1?'파랑':'주황';
  if(p.result==='capture')return `${winner} 공성 성공 · 상대 성 ${p.captured.length}개 파괴`;
  const {total}=area(p);
  return `파랑 ${total[1]}칸 · 주황 ${total[2]}칸 · ${winner} 영토 승리`;
}
