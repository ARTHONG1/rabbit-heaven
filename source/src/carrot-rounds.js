import {newGame,autoMove,validMove,resolveRound} from './carrot-game.js';

// 공개 기록만 다시 계산한다. 네트워크에서 체력·순위·승패를 받지 않는다.
function play(state, [gone,moves]) {
  if (!Array.isArray(gone) || gone.length > 8 || gone.some(id=>!state.players.some(p=>p.id===id))) throw Error('Invalid seats');
  const players = state.players.map(p=>gone.includes(p.id) && p.hp ? {...p,hp:0,out:state.round} : p);
  return resolveRound({...state,players},moves);
}
const lengthOK = (n,max) => Number.isInteger(n) && n>=0 && n<=max;
const duration = {pick:15000,open:3000,show:4200};
export class Rounds {
  constructor(ids,me,t,send) {
    this.ids=ids; this.me=me; this.send=send; this.state=newGame(ids);
    this.history=[]; this.gone=new Set(); this.peer=new Map();
    for (const id of ids) this.peer.set(id,{seen:t,ack:0});
    this.dirty=false; this.done=false; this.abort=false;
    this.start('pick',t);
  }
  get leader() { return this.ids.find(id=>!this.gone.has(id)); }
  get own() { return this.leader===this.me; }
  get turn() { return this.history.length; }
  get active() { return this.state.players.filter(p=>p.hp && !this.gone.has(p.id)); }
  start(phase,t) {
    this.phase=phase; this.due=t+duration[phase]; this.next=0;
    if (phase==='pick') { this.ready=new Set(); this.moves=new Map(); this.choice=null; this.count=0; }
  }
  submit({basket,card},t) {
    const move={id:this.me,basket,card};
    if (this.choice || this.phase!=='pick' || t>=this.due || !validMove(this.state,move)) return false;
    this.choice=move; this.next=0;
    if (this.own) this.ready.add(this.me);
    return true;
  }
  leave() {
    for (const id of this.ids) if (id!==this.me && !this.gone.has(id)) this.send(id,{type:'exit'});
    this.abort=true;
  }
  drop(id,t) {
    const leader=this.leader;
    this.gone.add(id); this.ready.delete(id); this.dirty=true; this.next=0;
    if (id===leader) {
      for (const p of this.peer.values()) p.seen=t;
      if (this.own && this.phase!=='show') {
        if (this.choice) this.ready.add(this.me);
        this.due=Math.max(this.due,t+2500);
      }
    }
    if (this.ids.length-this.gone.size<2) this.abort=true;
  }
  receive(m,t) {
    const id=m.from,p=this.peer.get(id);
    if (this.abort || this.done || id===this.me || !p || this.gone.has(id)) return;
    if (m.type==='exit') return this.drop(id,t);
    if (this.own && m.type==='pulse' && lengthOK(m.turn,this.turn)) {
      p.seen=t; p.ack=m.turn; this.dirty ||= m.dirty===true;
      if (m.turn!==this.turn) return;
      if (this.phase==='pick' && t<this.due && m.ready===true && this.state.players.find(a=>a.id===id).hp && !this.ready.has(id)) {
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
        !Array.isArray(m.gone) || m.gone.length>8 || m.gone.some(i=>!this.peer.has(i)||i===id) ||
        !lengthOK(m.base,this.turn) || !Array.isArray(m.log) || m.base+m.log.length>12) return;
    if (m.gone.includes(this.me)) { this.abort=true; return; }
    const end=m.base+m.log.length;
    if (end<this.turn || (end===this.turn && (this.phase==='open' && m.phase==='pick' || this.phase!=='show' && m.phase==='show'))) return;
    let state=this.state;
    const records=m.log.slice(this.turn-m.base);
    try { for (const record of records) state=play(state,record); } catch { return; }
    if (state.result && m.phase!=='show' || m.phase==='show' && !state.last) return;
    p.seen=t; this.dirty ||= m.dirty===true;
    for (const i of m.gone) if (!this.gone.has(i)) this.drop(i,t);
    if (records.length) {
      this.history.push(...records); this.state=state; this.choice=null;
      this.start('pick',t);
    }
    if (this.phase!==m.phase) this.start(m.phase,t);
    this.due=t+m.left; this.count=m.count;
    if (m.phase==='open' && Array.isArray(m.ready)) this.ready=new Set(this.ids.filter(i=>m.ready.includes(i)));
    if (records.some(([out])=>out.length)) this.dirty=true;
    if (state.result && m.done===true) this.done=true;
  }
  pulse(t) {
    const msg={type:'pulse',turn:this.turn,dirty:this.dirty,ready:!!this.choice};
    // 확정 신호만 먼저 전송. 진행자도 선택을 닫기 전엔 남의 카드를 받지 않는다.
    if (this.phase==='open' && this.choice) Object.assign(msg,this.choice);
    this.send(this.leader,msg); this.next=t+1400;
  }
  frame(t) {
    return {type:'frame',phase:this.phase,left:Math.max(0,this.due-t),count:this.count,
      gone:[...this.gone],dirty:this.dirty,done:this.done,ready:this.phase==='open'?[...this.ready]:undefined};
  }
  broadcast(t) {
    const msg=this.frame(t);
    for (const [id,p] of this.peer) if (id!==this.me && !this.gone.has(id)) {
      this.send(id,{...msg,base:p.ack,log:this.history.slice(p.ack)});
    }
    this.next=t+(this.phase==='open'?550:1400);
  }
  tick(t) {
    if (this.abort || this.done) return;
    if (!this.own && t-this.peer.get(this.leader).seen>9000) this.drop(this.leader,t);
    if (!this.own) { if (t>=this.next) this.pulse(t); return; }
    for (const [id,p] of this.peer) {
      if (id!==this.me && !this.gone.has(id) && t-p.seen>8000) this.drop(id,t);
    }
    if (this.abort) return;
    if (this.phase==='pick') {
      this.count=this.ready.size;
      if (t>=this.due || this.active.every(p=>this.ready.has(p.id))) this.start('open',t);
    }
    if (this.phase==='open') {
      if (this.choice) this.moves.set(this.me,this.choice);
      if (t>=this.due || this.active.every(p=>!this.ready.has(p.id)||this.moves.has(p.id))) {
        const moves=this.active.map(p=>this.moves.get(p.id)||autoMove(this.state,p.id));
        if (moves.some(m=>m.auto && this.ready.has(m.id))) this.dirty=true;
        const record=[[...this.gone],moves];
        this.state=play(this.state,record); this.history.push(record); this.start('show',t);
      }
    }
    if (this.phase==='show' && t>=this.due) {
      if (!this.state.result) this.start('pick',t);
      else if (this.ids.every(i=>i===this.me || this.gone.has(i) || this.peer.get(i).ack===this.turn)) {
        this.done=true; this.next=0;
      } else if (t-this.due>8500) this.abort=true;
    }
    if (t>=this.next) this.broadcast(t);
  }
}
