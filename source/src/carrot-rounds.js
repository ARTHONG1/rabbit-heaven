import {newGame,autoMove,validMove,resolveRound,departures} from './carrot-game.js';

const lengthOK = (n,max) => Number.isInteger(n) && n>=0 && n<=max;
const seats = (list,ids) => Array.isArray(list) && list.length<=ids.length &&
  new Set(list).size===list.length && list.every(id=>ids.includes(id));
export const PICK_SECONDS = 25;
const duration = {pick:PICK_SECONDS*1000,open:3000,show:4200};
const GRACE=1000, DISCONNECT=8000;

// 공개 기록만 다시 계산한다. 네트워크에서 체력·순위·승패를 받지 않는다.
function play(state,[gone,moves,quits]) {
  if (!seats(gone,state.players.map(p=>p.id)) || !seats(quits,gone)) throw Error('Invalid seats');
  const current=departures(state,gone,quits);
  for (const m of moves) if (m.auto) {
    const auto=autoMove(current,m.id);
    if (!auto || m.basket!==auto.basket || m.card!==auto.card) throw Error('Invalid auto move');
  }
  return resolveRound(current,moves);
}
export class Rounds {
  constructor(ids,me,t,send) {
    this.ids=ids; this.me=me; this.send=send; this.state=newGame(ids);
    this.history=[]; this.gone=new Set(); this.quits=new Set(); this.peer=new Map();
    for (const id of ids) this.peer.set(id,{seen:t,ack:0});
    this.dirty=false; this.done=false; this.abort=false;
    this.start('pick',t);
  }
  get leader() { return this.ids.find(id=>!this.gone.has(id)); }
  get own() { return this.leader===this.me; }
  get turn() { return this.history.length; }
  get active() { return this.state.players.filter(p=>p.hp && !this.gone.has(p.id)); }
  get mine() { return this.state.players.find(p=>p.id===this.me); }
  start(phase,t) {
    this.phase=phase; this.due=t+duration[phase]; this.next=0;
    if (phase==='pick') { this.ready=new Set(); this.moves=new Map(); this.choice=null; this.count=0; }
  }
  submit({basket,card},t) {
    const move={id:this.me,basket,card};
    if (this.abort || this.done || this.choice || this.phase!=='pick' || t>=this.due || !validMove(this.state,move)) return false;
    this.choice=move; this.pickedAt=t-(this.due-duration.pick); this.next=0;
    if (this.own) this.ready.add(this.me);
    return true;
  }
  // 일반 종료(새로고침·관전 종료 포함)와 확인한 기권을 구분한다.
  leave(forfeit=false,t=this.due) {
    if (this.abort || this.done || (forfeit && this.state.result)) return false;
    const quit=forfeit && !!this.mine.hp;
    // 승계 직전 마지막 공개 기록을 한 번 더 보낸다.
    if (this.own && this.phase==='show') this.broadcast(t);
    for (const id of this.ids) if (id!==this.me && !this.gone.has(id)) this.send(id,{type:'exit',quit,turn:this.turn});
    this.abort=true;
    return quit;
  }
  drop(id,t,quit=false) {
    const leader=this.leader;
    this.gone.add(id); this.ready.delete(id); this.dirty=true; this.next=0;
    if (quit && !this.state.result && this.state.players.some(p=>p.id===id && p.hp)) this.quits.add(id);
    if (id===leader) {
      for (const p of this.peer.values()) p.seen=t;
      if (this.own && this.choice && this.phase!=='show') this.ready.add(this.me);
    }
    // 단순 단절로 혼자가 된 경우 자력 승리는 없다. 이미 확정된 판정은 유지한다.
    if (!this.state.result && this.ids.length-this.gone.size===1 && this.mine.hp && !this.quits.has(id) &&
        (this.state.players.some(p=>p.id===id && p.hp) || !this.state.players.some(p=>p.hp && this.quits.has(p.id)))) this.abort=true;
  }
  conflict() {
    this.abort=true;
    for (const id of this.ids) if (id!==this.me && !this.gone.has(id)) this.send(id,{type:'invalid'});
  }
  receive(m,t) {
    const id=m.from,p=this.peer.get(id);
    if (this.abort || this.done || id===this.me || !p || this.gone.has(id)) return;
    if (m.type==='invalid') { this.abort=true; return; }
    if (m.type==='exit') return this.drop(id,t,m.quit===true);
    if (this.own && m.type==='pulse' && lengthOK(m.turn,this.turn)) {
      if (m.turn<p.ack) return;
      p.seen=t; p.ack=m.turn; this.dirty ||= m.dirty===true;
      if (m.turn!==this.turn) return;
      if (this.state.result && m.result!==JSON.stringify(this.state.result)) return this.conflict();
      if (this.phase==='pick' && t<=this.due+GRACE && m.ready===true &&
          Number.isFinite(m.at) && m.at>=0 && m.at<duration.pick &&
          this.state.players.find(a=>a.id===id).hp && !this.ready.has(id)) {
        this.ready.add(id); this.next=0;
      }
      if (this.phase==='open' && this.ready.has(id) && !this.moves.has(id)) {
        const move={id,card:m.card,basket:m.basket};
        if (validMove(this.state,move)) this.moves.set(id,move);
      }
      return;
    }
    if (id!==this.leader || m.type!=='frame' || !Object.hasOwn(duration,m.phase) ||
        !Number.isFinite(m.left) || m.left<0 || m.left>duration[m.phase] || !lengthOK(m.count,8) ||
        !seats(m.gone,this.ids) || m.gone.includes(id) || !seats(m.quits,m.gone) || !seats(m.ready,this.ids) ||
        !lengthOK(m.base,this.turn) || !Array.isArray(m.log) || m.base+m.log.length>12) return;
    const end=m.base+m.log.length;
    if (end<this.turn || (end===this.turn && (this.phase==='open' && m.phase==='pick' || this.phase!=='show' && m.phase==='show'))) return;
    if (m.gone.includes(this.me)) { this.abort=true; return; }
    let state=this.state;
    const records=m.log.slice(this.turn-m.base);
    try {
      for (const record of records) {
        if (record[0].includes(this.me) || !seats(record[0],m.gone) || !seats(record[2],m.quits)) return;
        state=play(state,record);
      }
    } catch { return; }
    if (state.result && m.phase!=='show' || m.phase==='show' && !state.last) return;
    if (records.length && this.choice) {
      const own=records[0][1].find(a=>a.id===this.me);
      if (own && (own.auto || own.card!==this.choice.card || own.basket!==this.choice.basket)) return this.conflict();
    }
    p.seen=t; this.dirty ||= m.dirty===true;
    if (records.length) {
      this.history.push(...records); this.state=state;
      this.start('pick',t);
    }
    for (const i of m.gone) if (!this.gone.has(i)) this.drop(i,t,m.quits.includes(i));
    if (this.phase!==m.phase) this.start(m.phase,t);
    this.due=Math.min(this.due,t+m.left); this.count=m.count;
    for (const i of m.ready) if (!this.gone.has(i)) this.ready.add(i);
    if (records.some(([out,moves])=>out.length || moves.some(a=>a.auto))) this.dirty=true;
    if (state.result && m.done===true) this.done=true;
  }
  pulse(t) {
    const msg={type:'pulse',turn:this.turn,dirty:this.dirty,ready:!!this.choice};
    if (this.choice) msg.at=this.pickedAt;
    if (this.state.result) msg.result=JSON.stringify(this.state.result);
    // 확정 신호만 먼저 전송. 진행자도 선택을 닫기 전엔 남의 카드를 받지 않는다.
    if (this.phase==='open' && this.choice) Object.assign(msg,this.choice);
    this.send(this.leader,msg); this.next=t+1400;
  }
  frame(t) {
    return {type:'frame',phase:this.phase,left:Math.max(0,this.due-t),count:this.count,
      gone:[...this.gone],quits:[...this.quits],dirty:this.dirty,done:this.done,ready:[...this.ready]};
  }
  broadcast(t) {
    const msg=this.frame(t);
    for (const [id,p] of this.peer) if (id!==this.me && !this.gone.has(id)) {
      this.send(id,{...msg,base:p.ack,log:this.history.slice(p.ack)});
    }
    this.next=t+(this.phase==='open'?550:1400);
  }
  resolve(t,moves) {
    const record=[[...this.gone],moves,[...this.quits]];
    this.dirty ||= moves.some(m=>m.auto);
    this.state=play(this.state,record); this.history.push(record);
    this.choice=null; this.start('show',t);
  }
  tick(t) {
    if (this.abort || this.done) return;
    if (!this.own && t-this.peer.get(this.leader).seen>DISCONNECT+1000) this.drop(this.leader,t);
    if (!this.own) {
      if (t-this.due>DISCONNECT+1500) this.abort=true;
      else if (t>=this.next) this.pulse(t);
      return;
    }
    for (const [id,p] of this.peer) {
      if (id!==this.me && !this.gone.has(id) && t-p.seen>DISCONNECT) this.drop(id,t);
    }
    if (this.abort) return;
    const active=this.active;
    if (!this.state.result && active.length<=1) this.resolve(t,[]);
    if (this.phase==='pick') {
      this.count=this.ready.size;
      // 이미 확정된 신호의 전송 지연만 허용한다. 제한 시간이 끝나면 새 입력은 받지 않는다.
      const ready=active.every(p=>this.ready.has(p.id));
      const silent=active.some(p=>p.id!==this.me && !this.ready.has(p.id) && this.peer.get(p.id).seen<this.due-2000);
      if (ready || (t>=this.due+GRACE && !silent)) this.start('open',t);
    }
    if (this.phase==='open') {
      if (this.choice) this.moves.set(this.me,this.choice);
      // 공개 실패는 미제출이 아니다. 재전송 또는 연결 이탈 판정까지 기다린다.
      const missing=active.filter(p=>this.ready.has(p.id) && !this.moves.has(p.id));
      if (!missing.length) {
        this.resolve(t,active.map(p=>this.moves.get(p.id)||autoMove(this.state,p.id)));
      } else if (t>=this.due && missing.some(p=>this.peer.get(p.id).seen>=this.due)) {
        return this.conflict();
      }
    }
    if (this.phase==='show' && t>=this.due) {
      if (!this.state.result) this.start('pick',t);
      else if (this.ids.every(i=>i===this.me || this.gone.has(i) || this.peer.get(i).ack===this.turn)) {
        this.done=true; this.next=0;
      } else if (t-this.due>8500) return this.conflict();
    }
    if (t>=this.next) this.broadcast(t);
  }
}
