import { seal, validSet, colors } from './point-compare.js';

export const SIZE=19;
const PHASE=90_000, axes=[[1,0],[0,1],[1,1],[1,-1]];
export const free=(board,i)=>Number.isInteger(i) && board[i]===0;
export const total=bids=>bids[0]+bids[1]+bids[2];
export const nextBudget=left=>10+Math.floor(left/2);
export const validBid=(bids,budget)=>Array.isArray(bids) && bids.length===3 &&
  Array.from(bids).every(n=>Number.isInteger(n) && n>=1) && total(bids)<=budget;

// Index all 1,224 segments once. Every partial selection must still have a legal completion.
const segments=[], through=Array.from({length:SIZE*SIZE},()=>[]);
for(let i=0;i<through.length;i++) for(const [dx,dy] of axes) {
  const x=i%SIZE+2*dx, y=Math.floor(i/SIZE)+2*dy;
  if(x>=SIZE || y<0 || y>=SIZE) continue;
  const d=dy*SIZE+dx, triple=[i,i+d,i+2*d];
  segments.push(triple);
  for(const cell of triple) through[cell].push(triple);
}
export function choices(board,draft=[]) {
  return (draft.length ? through[draft[0]] ?? [] : segments).filter(t=>
    draft.every(i=>t.includes(i)) && t.every(i=>free(board,i)));
}
const validCells=(board,c)=>Array.isArray(c) && c.length===3 && new Set(c).size===3 &&
  Array.from(c).every(i=>free(board,i)) && choices(board,c).length===1;

export function lines(board) {
  const size=Math.sqrt(board.length), found=[];
  for(let i=0;i<board.length;i++) {
    const color=board[i], x=i%size, y=Math.floor(i/size);
    if(!color) continue;
    const same=(a,b)=>a>=0 && b>=0 && a<size && b<size && board[b*size+a]===color;
    for(const [dx,dy] of axes) {
      if(same(x-dx,y-dy)) continue;
      let n=1;
      while(same(x+n*dx,y+n*dy)) n++;
      if(size===SIZE ? n===5 : n>=5) found.push({color,start:i,end:i+(n-1)*(dy*size+dx)});
    }
  }
  return found;
}
export function judge(board) {
  const wins=lines(board), counts=[0,0,0];
  for(const line of wins) counts[line.color]++;
  const outcome=counts[1]>counts[2] ? 1 : counts[1]<counts[2] ? 2 :
    wins.length || !segments.some(t=>t.every(i=>free(board,i))) ? 3 : 0;
  return {lines:wins,counts,outcome};
}

export class PointGame {
  constructor(me,time,onChange=()=>{}) {
    this.me=me; this.onChange=onChange;
    this.board=new Uint8Array(SIZE*SIZE);
    this.budget=10; this.round=1; this.dirty=false;
    this.last=[]; this.lines=[]; this.outcome=0;
    this.start(time);
  }
  start(time) {
    this.first=this.round%2 ? 1 : 2;
    this.cells=[]; this.draft=[]; this.bids=[1,1,1];
    this.locked=this.peerReady=this.autoBid=false;
    this.pickMs=undefined; this.started=time;
    this.exchange={};
  }
  get bidding() { return this.cells.length===3 && !this.outcome; }
  get picking() { return !this.outcome && !this.bidding && this.me===this.first; }
  get markers() { return this.bidding ? this.cells : this.draft; }
  get left() { return this.budget-total(this.bids); }
  get deadline() { return this.exchange.syncAt ?? this.started+PHASE; }
  running(p) {
    if(this.outcome) return false;
    return this.bidding ? (p===this.me ? !this.locked : !this.peerReady) : p===this.first;
  }
  due(p) { return this.running(p) ? this.started+PHASE : Infinity; }
  canSelect(i) {
    if(!this.picking || !free(this.board,i)) return false;
    return this.draft.includes(i) || choices(this.board,this.draft.length===3 ? [i] : [i,...this.draft]).length>0;
  }
  select(i,time=performance.now()) {
    if(time>=this.deadline || !this.canSelect(i)) return false;
    if(this.draft.includes(i)) this.draft=this.draft.filter(k=>k!==i);
    else this.draft=this.draft.length===3 ? [i] : [...this.draft,i];
    return true;
  }
  pick(cells,time,spent) {
    this.cells=[...cells]; this.draft=[]; this.started=time; this.pickMs=spent;
    if(spent===PHASE) this.dirty=true;
  }
  confirm(time,auto=false) {
    if(!this.running(this.me) || !Number.isFinite(time) || time<this.started || auto!==(time>=this.deadline)) return false;
    if(this.picking) {
      let cells=this.draft;
      if(!validCells(this.board,cells)) {
        if(!auto) return false;
        const options=choices(this.board,cells);
        const t=options[Math.floor(Math.random()*options.length)];
        if(!t) return false;
        cells=[...cells,...t.filter(i=>!cells.includes(i))];
      }
      this.pick(cells,time,auto ? PHASE : time-this.started);
    } else {
      if(auto) { this.bids=[1,1,1]; this.autoBid=this.dirty=true; }
      if(!validBid(this.bids,this.budget)) return false;
      this.bids=Object.freeze([...this.bids]);
      this.locked=true;
      this.advance(time);
    }
    return true;
  }
  autoConfirm(time) { return time>=this.due(this.me) && this.confirm(time,true); }
  packet() {
    const {local,reply,result}=this.exchange;
    const m={r:this.round};
    if(this.bidding) {
      m.cells=[...this.cells]; m.pickMs=this.pickMs;
      if(local) { m.offer=local.offer; m.dirty=this.dirty; }
      if(reply) m.reply=reply;
      if(result) m.result=result;
    }
    return m;
  }
  receive(m,time) {
    if(this.outcome || m.r!==this.round || !m.cells) return false;
    let changed=false;
    if(!this.bidding) {
      if(this.picking || !validCells(this.board,m.cells) || !Number.isFinite(m.pickMs) || m.pickMs<0 || m.pickMs>PHASE) return false;
      this.pick(m.cells,time,m.pickMs); changed=true;
    }
    if(!Array.isArray(m.cells) || m.cells.length!==3 || this.cells.some((c,k)=>c!==m.cells[k]) || m.pickMs!==this.pickMs) return false;
    const x=this.exchange;
    if(!m.offer || !validSet(m.offer) || typeof m.dirty!=='boolean') return changed;
    if(!x.peer) {
      x.peer=m.offer; this.peerReady=true; this.dirty ||= m.dirty; changed=true;
    } else if(JSON.stringify(x.peer)!==JSON.stringify(m.offer)) return false;
    if(x.local && !x.answer && validSet(m.reply)) { x.answer=m.reply; changed=true; }
    if(x.answer && !x.agreed && Array.isArray(m.result) && m.result.length===3 &&
      Array.from(m.result).every(v=>v===1 || v===2)) { x.agreed=m.result; changed=true; }
    if(changed) this.advance(time);
    return changed;
  }
  // Single-use keys and cached answers: heartbeats never trigger another comparison.
  advance(time) {
    if(!this.locked) return;
    const x=this.exchange;
    if(this.peerReady) x.syncAt ??=time;
    if(x.busy || this.failed) return;
    const run=async()=>{
      if(!x.local) x.local=await seal(this.bids,this.me,this.first);
      if(x.peer && !x.reply) x.reply=await x.local.reply(x.peer);
      if(x.reply && x.answer) x.result=colors(x.reply,x.answer);
    };
    x.busy=run().then(()=>{
      x.busy=null;
      if(x.result && x.agreed) {
        if(x.result.some((c,k)=>c!==x.agreed[k])) this.failed=true;
        else this.settle(time);
      }
      this.onChange();
    }).catch(()=>{ this.failed=true; this.onChange(); });
  }
  settle(time) {
    this.previous=this.packet();
    this.last=[...this.cells];
    this.last.forEach((i,k)=>{ this.board[i]=this.exchange.result[k]; });
    Object.assign(this,judge(this.board));
    if(!this.outcome) {
      this.budget=nextBudget(this.left);
      this.round++; this.start(time);
    }
  }
}
