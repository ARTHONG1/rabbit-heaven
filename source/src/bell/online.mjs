import {Match, duration, goal} from './game.mjs';
import {deal} from './deck.mjs';

const int=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
const key=v=>typeof v==='string' && /^[0-9a-f]{16}$/.test(v);
const profile=p=>p && key(p.id) && int(p.nick,1,9999999) && int(p.look,0,191);
const pair=p=>Array.isArray(p)&&p.length===2&&p[0]!==p[1]&&p.every(i=>int(i,0,3));
const card=c=>c && typeof c.op==='string' && [c.a,c.b,c.value].every(v=>int(v,1,81)) &&
  ({'+':c.a+c.b,'−':c.a-c.b,'×':c.a*c.b,'÷':c.a/c.b})[c.op]===c.value;
export const RECRUIT_MS=60000;
const grace=10000, reveal=450;
export const token=()=>Array.from(crypto.getRandomValues(new Uint8Array(8)),v=>v.toString(16).padStart(2,'0')).join('');

// 한 명만 카드를 만들고 판정한다. 방장도 같은 중계 수신함을 거친 순서로 참가한다.
export class Referee {
  constructor(players,now){
    this.players=players;
    this.game=new Match(Math.random,false);
    this.game.opening=false;this.game.cards=deal();
    this.open=now+1000;this.game.until=this.open+duration;
    this.ack=players.map(()=>0);this.gone=players.map(()=>false);
    this.serial=0;
  }
  receive(i,m,t){
    if(!int(i,0,this.players.length-1)||this.gone[i]||t<this.open||!pair(m.pair)||
      m.version!==this.game.version||!int(m.seq,this.ack[i]+1,1e8))return;
    this.ack[i]=m.seq;
    return this.game.ring(i,m.pair,t,m.version);
  }
  tick(t){
    const event=this.game.tick(t);
    if(event?.type==='deal'){
      this.open=t+reveal;this.game.until=this.open+duration;
    }
    return event;
  }
  snapshot(t){
    const {cards,version,answer,scores,unlock,until}=this.game;
    return {kind:'state',serial:++this.serial,players:this.players,at:t,open:this.open,until,version,cards,answer,
      scores:scores.slice(0,this.players.length),unlock:unlock.slice(0,this.players.length),ack:[...this.ack],gone:[...this.gone]};
  }
}
function validState(s,host,me){
  const p=s.players,a=s.answer;
  if(!Array.isArray(p)||!int(p.length,2,4)||!p.every(profile)||p[0].id!==host||!p.some(x=>x.id===me)||new Set(p.map(x=>x.id)).size!==p.length)return false;
  const list=(l,check)=>Array.isArray(l)&&l.length===p.length&&l.every(check);
  return int(s.serial,1,1e9)&&int(s.version,0,1e8)&&[s.at,s.until,s.open].every(Number.isFinite)&&
    Array.isArray(s.cards)&&s.cards.length===4&&s.cards.every(card)&&list(s.scores,x=>int(x,0,goal))&&
    list(s.unlock,Number.isFinite)&&list(s.ack,x=>int(x,0,1e8))&&list(s.gone,x=>typeof x==='boolean')&&
    (a===null||(a?.type==='hit'&&int(a.player,0,p.length-1)&&pair(a.pair)&&a.final===(s.scores[a.player]===goal)));
}

// Lobby beacons contain no board or private selections. Games use per-session inboxes.
export class Table {
  constructor(me,send,display){
    Object.assign(this,{me,send,display});
    this.peers=new Map();this.members=new Map();this.host='';this.phase='wait';
    this.seq=0;this.online=false;this.next=0;this.until=0;this.last=0;this.rtt=Infinity;
  }
  status(up,t){
    this.online=up;this.next=0;this.readyAt=t+950;
    if(!up && this.phase==='play')this.display('offline');
  }
  get leader(){return this.host===this.me.id;}
  get id(){return this.me.id;}
  get active(){return this.phase==='play'&&this.online&&!this.offline;}
  broadcast(m){for(const id of this.members.keys())this.send(m,id);}
  waiting(n,ms){this.display('wait',{n,ms,online:this.online});}
  advertise(t){
    if(!this.host||this.leader)this.send({kind:'find',n:1+this.members.size});
    if(this.leader){
      const ms=Math.max(0,this.until-t), n=1+this.members.size;
      this.broadcast({kind:'lobby',roster:this.roster(),ms});this.waiting(n,ms);
    }else if(this.host){
      this.send({kind:'join',person:this.me,stamp:t},this.host);
    }else this.waiting(1,0);
  }
  roster(){return Array.from(this.members.values(),x=>x.person);}
  // 모집 중 대표가 빠지면 다음 참가자가 남은 시간만 이어받는다.
  changeHost(t){
    this.peers.delete(this.host);this.host='';this.next=0;this.rtt=Infinity;this.delta=undefined;
    const roster=this.standby;this.standby=null;
    if(!roster||roster.length<2){this.until=0;this.waiting(1,0);return;}
    this.host=roster[0].id;this.last=t;
    if(this.leader){
      for(const person of roster.slice(1))this.members.set(person.id,{person,seen:t,confirm:true});
    }
  }
  begin(t){
    this.ref=new Referee([this.me,...this.roster()],t);
    this.phase='play';this.last=t;this.delta=0;this.publish(t);
  }
  publish(t){
    const s=this.ref.snapshot(t);this.broadcast(s);this.apply(s,t);
    this.next=t+(s.answer?.final?260:1100);
  }
  apply(s,t){
    if(this.state && (s.serial<=this.state.serial || s.version<this.state.version ||
      s.players.length!==this.state.players.length || s.players.some((p,i)=>p.id!==this.state.players[i].id)))return;
    this.phase='play';this.last=t;this.offline=false;
    this.state=s;this.delta??=s.at-t;
    if(s.gone[s.players.findIndex(x=>x.id===this.id)])return this.finish('left');
    this.display('state',s);
  }
  ring(indices){
    if(!this.active||!this.state||!pair(indices))return false;
    return this.send({kind:'ring',pair:indices,version:this.state.version,seq:++this.seq},this.host);
  }
  receive(m,from,t){
    if(!this.online||!key(from)||!m||typeof m!=='object'||this.phase==='done')return;
    const member=this.members.get(from);
    if(m.kind==='leave'){
      if(from===this.host&&!this.leader){
        if(this.phase==='play')return this.finish('closed');
        this.changeHost(t);
      }else if(member){this.depart(from,t);}
      return;
    }
    if(m.kind==='ping'||m.kind==='join'){
      if(m.kind==='join'&&this.phase==='wait'&&profile(m.person)&&m.person.id===from&&from!==this.id&&
        (!this.host&&this.id<from||this.leader)&&(member||this.members.size<3&&(!this.until||t<this.until))){
        this.host=this.id;
        this.members.set(from,{person:{id:from,nick:m.person.nick,look:m.person.look},seen:t});
        if(!member){this.until ||= t+RECRUIT_MS;this.next=0;}
      }else if(member)member.seen=t;
      if(this.members.has(from)&&Number.isFinite(m.stamp))this.send({kind:'pong',stamp:m.stamp,at:t},from);
      return;
    }
    if(from===this.host&&!this.leader){
      if(m.kind==='pong'&&Number.isFinite(m.at)&&Number.isFinite(m.stamp)){
        const r=t-m.stamp;
        if(r>=0&&r<Math.min(3000,this.rtt)){this.rtt=r;this.delta=m.at+r/2-t;}
      }
      if(m.kind==='state'&&validState(m,from,this.id))return this.apply(m,t);
      if(m.kind==='lobby'&&this.phase==='wait'&&Array.isArray(m.roster)&&int(m.roster.length,1,3)&&
        m.roster.every(p=>profile(p)&&p.id!==from)&&m.roster.some(p=>p.id===this.id)&&
        new Set(m.roster.map(p=>p.id)).size===m.roster.length&&Number.isFinite(m.ms)&&m.ms>=0&&m.ms<=RECRUIT_MS){
        this.standby=m.roster;this.until=t+m.ms;this.last=t;this.waiting(m.roster.length+1,m.ms);
      }
    }
    if(this.phase==='wait'){
      if(m.kind==='find'&&from!==this.id&&int(m.n,1,4)&&this.peers.size<256){
        this.peers.set(from,{seen:t,n:m.n});
      }
    }else if(this.leader){
      if(m.kind==='ring'){
        const i=this.ref.players.findIndex(x=>x.id===from);
        if(this.ref.receive(i,m,t))this.publish(t);
      }
    }
  }
  depart(id,t){
    this.members.delete(id);
    if(this.phase==='play'){
      if(this.ref.game.answer?.final)return;
      if(!this.members.size)return this.finish('left');
      this.ref.gone[this.ref.players.findIndex(x=>x.id===id)]=true;this.publish(t);
    }else{
      this.next=0;this.peers.delete(id);
      if(!this.members.size){this.host='';this.until=0;}
    }
  }
  tick(t){
    this.now=t;
    if(this.phase==='done')return;
    if(this.state?.answer?.final&&t+this.delta>=this.state.until)return this.finish('win');
    if(this.phase==='play'&&t-this.last>grace)return this.finish('closed');
    if(!this.online){if(this.phase==='wait')this.waiting(1,0);return;}
    if(this.leader){
      for(const [id,p] of this.members)if(t-p.seen>(this.phase==='wait'?3600:grace))this.depart(id,t);
      if(this.phase==='done')return;
    }
    if(this.phase==='wait'){
      if(this.leader&&t>=this.until&&!Array.from(this.members.values()).some(p=>p.confirm))return this.begin(t);
      if(this.host&&!this.leader&&t-this.last>3500)this.changeHost(t);
      if(t<this.next)return;
      this.next=t+620;
      for(const [id,p] of this.peers)if(t-p.seen>2000)this.peers.delete(id);
      if(!this.host&&t>=this.readyAt){
        const options=[...this.peers].filter(([id,p])=>p.n<4&&(p.n>1||id<this.id));
        options.sort(([a,x],[b,y])=>y.n-x.n||a.localeCompare(b));
        if(options.length){this.host=options[0][0];this.last=t;}
      }
      this.advertise(t);
    }else if(this.leader){
      if(this.ref.tick(t)||t>=this.next)this.publish(t);
    }else{
      if(t-this.last>3200&&!this.offline){this.offline=true;this.display('offline');}
      if(t>=this.next){this.next=t+950;this.send({kind:'ping',stamp:t},this.host);}
    }
  }
  finish(reason){
    if(this.phase==='done')return;
    if(reason!=='win'){
      if(this.leader){
        if(this.phase==='wait')this.broadcast({kind:'lobby',roster:this.roster(),ms:Math.max(0,this.until-this.now)});
        this.broadcast({kind:'leave'});
      }
      else if(this.host)this.send({kind:'leave'},this.host);
    }
    this.phase='done';this.display('end',reason);
  }
}
