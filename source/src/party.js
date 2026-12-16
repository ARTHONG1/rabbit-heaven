import { groups, queued, earlier, ticket } from './match.js';

const capacity = n => Number.isInteger(n) && n >= 3 && n <= 8;
const uint = i => Number.isInteger(i) && i >= 0 && i <= 0xffffffff;
const validGroup = m => capacity(m.cap) && Array.isArray(m.list) && m.list.length <= m.cap &&
  m.list.every(p => p && uint(p.id) && uint(p.nick) && p.nick < 1e7 && uint(p.school)) &&
  new Set(m.list.map(p => p.id)).size === m.list.length && m.list[0]?.id === m.from &&
  Number.isSafeInteger(m.rev) && m.rev > 0 && typeof m.key === 'string' && /^[a-f0-9-]{36}$/.test(m.key);

// 방장이 참가 순서와 정원을 관리한다. 같은 방의 대기표만 신뢰한다.
export class Party {
  constructor(self, cap, t, send, invite = null) {
    this.invite = invite && {host:invite.host,key:invite.key,until:t+7500};
    this.me = self.id; this.send = send; this.startedAt = t; this.until = t + 300000;
    this.cap = cap; this.list = cap ? [self] : [];
    this.key = cap ? crypto.randomUUID() : null;
    this.rev = 1; this.seen = new Map(); this.ready = new Set();
    this.due = this.next = 0; this.last = t;
  }
  get host() { return this.list[0]?.id; }
  get own() { return this.host === this.me; }
  get wait() { return this.key ? `${this.own?'host':'member'}:${this.list.length}:${this.cap}` : 'carrot'; }
  get full() { return !!this.key && this.list.length === this.cap; }
  resize(n) {
    if (!this.own || !capacity(n) || n < this.list.length || this.started) return false;
    if (this.cap !== n) { this.cap = n; this.change(); }
    return true;
  }
  change() {
    this.rev++; this.due = this.next = 0; this.ready.clear();
  }
  tell(id, type, data) { this.send(id, {type, key:this.key, rev:this.rev, ...data}); }
  leave() {
    for (const p of this.list) if (p.id !== this.me) this.tell(p.id,'bye');
    this.closed = true;
  }
  remove(id,t) {
    const leader = id === this.host;
    this.list = this.list.filter(p => p.id !== id);
    this.seen.delete(id); this.change();
    if (leader) {
      this.last = t;
      for (const p of this.list) this.seen.set(p.id,t);
    }
  }
  receive(m,t,remotes) {
    if (this.closed || this.started || !uint(m.from) || m.from === this.me || t >= this.until) return;
    if (m.type === 'join' && this.own && !this.full) {
      if (m.key != null && m.key !== this.key) return;
      const r = remotes.find(r => r.id === m.from && queued(r,'carrot',t));
      if (!r || r.ticket.nonce !== m.guest || m.host !== this.ticket?.nonce || this.list.some(p => p.id === m.from)) return;
      this.list.push({id:r.id,nick:r.nick,school:r.school});
      this.seen.set(r.id,t); this.change(); return;
    }
    if (m.type === 'list' && !this.own && validGroup(m)) {
      if (this.key ? m.from !== this.host || m.key !== this.key || m.rev < this.rev
        : m.from !== this.target || !this.asked) return;
      if (this.invite && (m.key !== this.invite.key || m.from !== this.invite.host || t >= this.invite.until)) return;
      if (!m.list.some(p => p.id === this.me)) return;
      this.invite = null;
      this.list = m.list.map(({id,nick,school}) => ({id,nick,school}));
      this.key = m.key; this.cap = m.cap; this.rev = m.rev; this.last = t;
      this.due = this.full && Number.isFinite(m.left) && m.left >= 0 ? t + Math.min(3000,m.left) : 0;
      this.tell(this.host,'ack'); return;
    }
    if (!this.key || m.key !== this.key || !this.list.some(p => p.id === m.from)) return;
    if (m.type === 'expired' && m.from === this.host) { this.closed = this.expired = true; return; }
    if (m.type === 'bye' && (this.own || m.from === this.host)) this.remove(m.from,t);
    if (m.type === 'removed' && m.from === this.host && m.rev >= this.rev) this.closed = true;
    if (m.type === 'ack' && this.own && m.rev === this.rev) {
      this.ready.add(m.from); this.seen.set(m.from,t);
    }
    if (m.type === 'go' && this.full && m.from === this.host && m.rev === this.rev) this.started = true;
  }
  tick(t, remotes) {
    if (this.started || this.closed) return;
    if (t >= this.until) {
      if (!this.own) return this.leave();
      for (const p of this.list.slice(1)) this.tell(p.id,'expired');
      this.closed = this.expired = true; return;
    }
    this.ticket ??= ticket(remotes,t);
    if (!this.key) {
      // 초대는 모집 중인 다른 팀으로 넘어가지 않는다. 명단 수신 후에는 평소처럼 방장 승계 가능.
      // 위치와 대기표는 따로 도착한다. 대기표가 늦어도 초대 기한까지 같은 방장을 기다린다.
      if (this.invite && t >= this.invite.until) return this.leave();
      // 마지막 자리가 찼다는 위치 정보가 참가 명단보다 먼저 도착할 수도 있다.
      if (this.asked && t<this.next+900 && remotes.some(r=>r.id===this.target && r.alive && !groups.get(r.wait)?.open)) return;
      let best;
      for (const r of remotes) {
        if (this.invite && r.id !== this.invite.host) continue;
        if (!groups.get(r.wait)?.open || !queued(r,r.wait,t)) continue;
        if (!best || earlier(r,best)) best = r;
      }
      if (this.target !== best?.id || this.hostTicket !== best?.ticket.nonce) {
        this.target = best?.id; this.hostTicket = best?.ticket.nonce; this.next = t+1000; this.asked = false;
      }
      if (best && t >= this.next) {
        this.asked = true; this.next = t+800; this.tell(best.id,'join',{key:this.invite?.key ?? null,host:this.hostTicket,guest:this.ticket.nonce});
      }
      return;
    }
    if (!this.own) {
      if (t-this.last < 7500) return;
      this.remove(this.host,t);
      if (!this.own) return;
    }
    for (const {id} of this.list.slice(1)) {
      if (t-this.seen.get(id) >= 6500) {
        this.remove(id,t); this.tell(id,'removed');
      }
    }
    const ready = this.full && this.list.slice(1).every(p => this.ready.has(p.id) && t-this.seen.get(p.id)<1800);
    if (!ready) this.due = 0;
    else if (!this.due) { this.due = t+3000; this.next = 0; }
    if (this.due && t >= this.due) {
      this.started = true;
      for (const p of this.list.slice(1)) this.tell(p.id,'go');
    } else if (t >= this.next) {
      this.next = t + (this.full ? 550 : 1800);
      for (const p of this.list.slice(1)) this.tell(p.id,'list',{cap:this.cap,list:this.list,left:this.due ? this.due-t : -1});
    }
  }
}
