import {byId} from './schools.js';
import {reportWin,prepareRank,school} from './ranking.js';

// 한 경기당 한 쌍만, 두 기기가 독립적으로 계산한 1등이 같을 때 기존 확인권으로 1승.
export function rankPair(list,winner,dirty) {
  if (dirty || winner==null) return null;
  const first=list.find(p=>p.id===winner);
  if (!first || !byId.has(first.school)) return null;
  const witness=list.find(p=>byId.has(p.school) && p.school!==first.school);
  return witness ? [first,witness] : null;
}
export function carrotRank(party,game,send) {
  const winner=game.state.result.winner;
  const pair=rankPair(party.list,winner,game.dirty);
  const self=pair?.find(p=>p.id===game.me);
  if (!self || !school.public || school.id!==self.school) return null;
  const other=pair.find(p=>p!==self);
  let uid,op,next=0,sent=false;
  prepareRank().then(id=>{uid=id;});
  return {
    receive(m) {
      if (m.from===other.id && m.winner===winner && typeof m.uid==='string' && /^[a-zA-Z0-9]{20,40}$/.test(m.uid)) op=m.uid;
    },
    tick(t) {
      if (!uid || t<next || game.dirty) return;
      next=t+800;
      send(other.id,{type:'school',key:party.key,rev:party.rev,winner,uid});
    },
    submit() {
      if (sent || !game.done || game.dirty || !uid || !op) return;
      sent=true;
      return reportWin({kind:'carrot',match:party.key,mySchool:self.school,opSchool:other.school,
        me:uid,op,win:self.id===winner});
    }
  };
}
