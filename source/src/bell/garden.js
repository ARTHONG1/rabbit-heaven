import {NET,REMOTE,netOnline,sendDirect} from '../net.js';
import {NICK,playerName} from '../names.js';
import {P,CAM,LOOK,clearInput} from '../player.js';
import {ticket} from '../match.js';
import {notify} from '../game-ui.js';
import {Table} from './online.mjs';
import {mountBell} from './bell.js';

export function initBell(el,show){
  const exit=el.near.querySelector('button:last-child');
  let table,modal,view,offline=0;
  function begin(){
    if(table)return;
    exit.setAttribute('aria-label','할리갈리 모집 취소');
    el.invite.style.display='none';
    // 최초 정원 입장 직후에 눌러도 같은 방의 대기표가 준비되면 바로 모집한다.
    offline=performance.now();
    tick(offline);
  }
  function send(id,message){
    if(!netOnline()||NET.channel!==message.channel)return false;
    sendDirect(id,message);return true;
  }
  function receive(m){
    if(table&&netOnline()&&NET.channel===m.channel)table.receive(m,performance.now(),REMOTE);
  }
  function stop(){
    table?.finish('quit');table=null;offline=0;
    NET.wait='';NET.ticket=null;
    el.near.style.display='none';el.status.className='';
    exit.setAttribute('aria-label','친구 찾기 취소');
    if(view){
      view.close();view=null;modal.close();modal.remove();modal=null;
      clearInput();show(false);
    }
  }
  function display(kind,data){
    // 첫 카드가 도착하기 전에 참가가 종료되면 대기 표시도 함께 정리한다.
    if(kind==='end'&&!view&&data!=='quit'){
      stop();notify('할리갈리 대결에 참여하지 못했어요. 다시 모집해 주세요.');return;
    }
    if(kind==='state'&&!view){
      document.querySelector('#guide[open] [data-go=close]')?.click();
      NET.wait='';NET.ticket=null;clearInput();show(true);
      // 정원 렌더링만 멈추고, 키보드 초점은 게임 선택창이 아닌 실제 대결판에 둔다.
      el.wrap.style.display='none';el.wrap.classList.add('table-open');
      modal=document.createElement('dialog');
      modal.setAttribute('aria-label','할리갈리 온라인 대결');
      modal.style.cssText='width:100%;height:100%;max-width:none;max-height:none;margin:0;border:0;padding:0;background:#221a40';
      const host=document.createElement('div');
      const root=host.attachShadow({mode:'open'});
      root.append(document.getElementById('bell-template').content.cloneNode(true));
      modal.oncancel=e=>{e.preventDefault();root.querySelector('#pause').click();};
      modal.append(host);document.body.append(modal);modal.showModal();
      view=mountBell(root,table,again=>{stop();if(again)begin();}, p=>{
        const id=parseInt(p.id.slice(0,8),16);
        // 구버전 방장이 변신 정보를 보내지 않으면 정원의 마지막 모습을 쓴다.
        const lamb=p.lamb ?? (p.id===table.id ? P.lamb : !!REMOTE.find(r=>r.alive && r.id===id)?.lamb);
        return {lamb,title:playerName({nick:p.nick,lamb})};
      });
      const main=root.querySelector('main');main.tabIndex=-1;main.style.outline='none';main.focus();
    }
    view?.display(kind,data);
  }
  function waiting(t){
    const n=table?.count??1;
    const seconds=n>1?Math.max(1,Math.ceil((table.until-t)/1000)):0;
    const info=offline&&table?'다시 연결 중…':seconds?`${seconds}초 뒤 시작`:'두 명부터 1분 뒤 시작';
    const text=`${table?.leader?'👑 ':''}🔔 할리갈리 ${n}/4\n${'●'.repeat(n)}${'○'.repeat(4-n)} ${info}`;
    if(el.status.textContent!==text){
      el.status.className='gather'+(seconds?' gold':'');el.status.textContent=text;
    }
    el.near.style.display='flex';
  }
  function tick(t){
    if(P.out||P.travel||P.lock2||CAM.free)return stop();
    if(table?.phase==='done')return;
    if(!netOnline()){
      offline ||= t;NET.wait='';NET.ticket=null;
      if(table?.online)table.status(false,t);
      if(t-offline>8000){stop();notify('정원 연결이 끊겨 할리갈리를 마쳤어요.');return;}
      if(!view)waiting(t);
      return;
    }
    offline=0;
    if(!table){
      const local={id:NET.id,channel:NET.channel,ticket:ticket(REMOTE,t),nick:NICK.code||1+NET.id%9999999,look:LOOK,lamb:P.lamb};
      table=new Table(local,send,display);
    }
    if(NET.channel!==table.local.channel)return stop();
    if(!table.online)table.status(true,t);
    table.tick(t,REMOTE,P.lamb);
    if(table.phase==='wait'){
      NET.wait=table.wait;NET.ticket=table.local.ticket;
      waiting(t);
    }
  }
  return {begin,receive,tick,stop,get active(){return !!table||!!offline;},get playing(){return !!view;}};
}
