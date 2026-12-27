import {cue,sound,soundOn,toggleSound,stopSounds} from '../game-sound.js';
import {actors} from './actors.js';
import {Match,duration,goal} from './game.mjs';

export function mountBell(root,table,exitOnline,seatProfile){
  const online=!!table;
  const $=sel=>root.querySelector(sel), all=sel=>[...root.querySelectorAll(sel)];
  const dialog=$('dialog'), bell=$('#bell'), msg=$('#message');
  const names=['나','모카','구름','봄이'],colors=['#fffef2','#eeaa76','#c5c6e1','#ffe1df'];
  const tones={'+':'#c4533d','−':'#3973b0','×':'#227858','÷':'#8553ac'};
  const text=c=>`${c.a} ${c.op} ${c.b}`;
  for(let j=0;j<115;j++){
    const s=document.createElement('i'); s.style.cssText=`left:${100*Math.random()}%;top:${100*Math.random()}%;width:${1+3*Math.random()}px;aspect-ratio:1;opacity:${.28+.72*Math.random()}`;$('.sky').append(s);
  }
  $('#seats').innerHTML=names.map((name,i)=>`<div class="seat"><div class="place"><svg viewBox="-95 -95 190 190" aria-hidden="true"><use href="#overhead" color="${colors[i]}"/></svg></div><div class="score">${name}<b><span>0</span><small> / ${goal}</small></b></div></div>`).join('');
  let react,pending,view,shown=-1;
  const networkTime=()=>performance.now()+(table?.delta??0);
  const score=all('.score span');
  $('#cards').innerHTML=names.map((_,i)=>`<button class="card" aria-pressed="false"><span class="face"><em aria-hidden="true">${i+1}</em><strong></strong><span class="badge"><svg viewBox="-100 -115 200 182" aria-hidden="true"><use href="#rabbit" color="${colors[i]}"/></svg></span><svg class="mark" viewBox="-13 -13 26 26" aria-hidden="true"><use href="#paw"/></svg></span><svg class="back" viewBox="-105 -75 210 150" aria-hidden="true"><use href="#deckArt"/></svg></button>`).join('');
  const tiles=all('.card');
  function setupActors(lambs,looks){
    const slots=all('.place');
    lambs.forEach((lamb,i)=>{
      if(!lamb)return;
      slots[i].querySelector('use').setAttribute('href','#lamb-overhead');
      tiles[i].querySelector('.badge use').setAttribute('href','#lamb');
      tiles[i].querySelector('.mark use').setAttribute('href','#hoof');
    });
    if(lambs[0])for(const icon of all('h1 use[href="#rabbit"],dialog use[href="#rabbit"]'))icon.setAttribute('href','#lamb');
    react=actors($('canvas'),slots,lambs,looks);
  }
  function soundIcon(){
    $('#sound use').setAttribute('href',soundOn()?'#loud':'#quiet');
    $('#sound').setAttribute('aria-label',soundOn()?'소리 끄기':'소리 켜기');
  }
  soundIcon();
  $('#sound').onclick=()=>{toggleSound();soundIcon();};
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  function celebrate(){
    if(reduced.matches)return;
    $('#sparks').innerHTML=Array.from({length:18},(_,i)=>`<i style="--a:${20*i}deg;--r:-${9+9*Math.random()}cqw;background:${['#ffdd71','#fff','#92ffd4'][i%3]}"></i>`).join('');
  }
  let game, selection=[], offset=0, pausedAt=0, wrongUntil=0, end=false, note='', wrong=[], lockNote='';
  const clock=()=>online?networkTime():performance.now()-offset;
  function paintCards(indices){
    selection=[];wrong=[];wrongUntil=0;
    tiles.forEach((b,i)=>{
      b.className='card';const c=game.cards[i];
      b.querySelector('strong').textContent=text(c);b.style.setProperty('--ink',tones[c.op]);
      b.setAttribute('aria-label',`${i+1}번 카드, ${text(c)}`);
      if(indices.includes(i))b.classList.add('dealing');
    });
  }
  function update(t){
    const locked=Math.max(0,game.unlock[0]-t), won=game.answer;
    const bad=t<wrongUntil;
    const blocked=online&&(!table.active||!!pending||t<game.open||t>=game.until);
    tiles.forEach((b,i)=>{
      b.setAttribute('aria-pressed',String(selection.includes(i)));
      b.classList.toggle('wrong',bad&&wrong.includes(i));b.classList.toggle('correct',!!won?.pair.includes(i));
      b.setAttribute('aria-disabled',String(!!won||blocked));
    });
    score.forEach((s,i)=>s.textContent=game.scores[i]);
    bell.setAttribute('aria-disabled',String(!!won||blocked||locked>0||selection.length!==2));
    $('#bell span').textContent=won?'+1점':pending?'판정 중':locked?`잠금 ${(locked/1000).toFixed(1)}초`:selection.length===2?'종 치기!':`${selection.length} / 2`;
    const message=online&&!table.active?'다시 연결하는 중…':won?note:locked?lockNote:selection.length===2?'짝을 찾았나요? 종을 쳐요!':selection.length?'한 장 더 골라요.':game.opening?'답이 같은 두 장을 골라 종을 쳐요! 첫 판은 천천히.':'답이 같은 두 장을 찾아요. 짝이 없으면 기다려요!';
    if(msg.textContent!==message)msg.textContent=message;
    msg.classList.toggle('bad',!won&&locked>0);
  }
  function renderEvent(ev,t){
    if(!ev)return;
    if(ev.type==='finish'){end=true;show(true);return;}
    if(ev.type==='deal'){paintCards(ev.replace);if(ev.first)cue('start');else sound(275,.08,0,.024);update(t);return;}
    const {player,pair}=ev;
    if(!reduced.matches)react(player,ev.type==='miss'?'miss':'win');
    if(ev.type==='miss'){
      wrong=pair;wrongUntil=t+370;lockNote=`${pair.map(i=>game.cards[i].value).join(' ≠ ')} · ${lockNote} · 종이 잠시 쉬어요!`;
      cue('miss');
    }else{
      wrongUntil=0;
      note=`${names[player]} +1　${pair.map(i=>text(game.cards[i])).join(' = ')} = ${game.cards[pair[0]].value}`;
      if(player){sound(494,.42);sound(740,.32,.035,.025);}
      else {sound(988,.8);sound(1984,.48,0,.022);sound(1480,.72,.045,.023);celebrate();}
    }
    selection=[];bell.classList.remove('ding');void bell.offsetWidth;bell.classList.add('ding');update(t);
  }
  function pick(i){
    if(dialog.open||!game||game.answer||(online&&(!table.active||pending||view.version!==shown||clock()<game.open)))return;
    const t=clock();if(t>=game.until)return;
    if(selection.includes(i))selection=selection.filter(j=>j!==i);
    else selection=[...selection.slice(-1),i];
    wrongUntil=0;sound([370,523,660][selection.length]);update(t);
  }
  function ring(){
    const t=clock();if(dialog.open||!game||selection.length!==2)return;
    if(online){
      if(!table.active||game.answer||pending||view.version!==shown||t<game.open||t>=game.until||t<game.unlock[0])return;
      if(table.ring(selection))pending={pair:[...selection],seq:table.seq,at:t};
      update(t);return;
    }
    if(!game.ready(0,t))return;
    lockNote=game.scores[0]?'−1점':'0점 유지';
    renderEvent(game.ring(0,selection,t,game.version),t);
  }
  function tick(){
    if(online){
      if(!view||end||!table.active)return;
      if(pending&&clock()-pending.at>1700){pending=null;update(clock());}
      if(shown!==view.version){
        if(clock()<view.open)return;
        const old=game?.cards;
        game=view;shown=game.version;pending=null;
        const replace=[0,1,2,3].filter(i=>!old||text(old[i])!==text(game.cards[i]));
        $('main').classList.remove('waiting');
        renderEvent({type:'deal',replace,first:!old},clock());
        if(game.answer)renderEvent(game.answer,clock());
      }
    }else if(dialog.open)return;
    const t=clock();if(!online)renderEvent(game.tick(t),t);
    const left=game.opening||game.answer?1:Math.max(0,(game.until-t)/duration);
    $('#progress').style.strokeDashoffset=1-left;
    const time=game.answer?'✓':game.opening?'∞':String(Math.ceil(left*6));
    if($('#seconds').textContent!==time)$('#seconds').textContent=time;
    if((wrongUntil&&t>=wrongUntil)||$('#bell span').textContent.startsWith('잠금')||(!game.answer&&game.unlock[0]>t)){
      if(t>=wrongUntil)wrongUntil=0;update(t);
    }
  }
  function start(){
    if(game){stopSounds();cue('start');}
    if(dialog.open)dialog.close();end=false;offset=0;game=new Match();paintCards([0,1,2,3]);update(clock());tick();
  }
  function show(done=false){
    if(online)return onlineHelp();
    if(dialog.open)return;
    pausedAt=performance.now();
    $('dialog h2').textContent=done?(game.answer.player?`${names[game.answer.player]} 승리!`:'내가 이겼어요!'):'잠깐 쉬어 가요';
    $('#info').innerHTML=done?names.map((n,i)=>`${n}　${game.scores[i]}점`).join('<br>'):'첫 짝은 혼자 천천히 찾아요. 그다음부터 연습 토끼 세 마리와 겨뤄요.<br><br>같은 답 두 장을 고르고 종을 치면 1점! 틀리면 1점이 줄고 2초 동안 종을 칠 수 없어요.<br>6초 동안 정답이 안 나오면 한 장이 바뀌어요. 먼저 15점을 모으면 승리!';
    $('#back').textContent=done?'한 판 더':'이어서 하기';$('#restart').hidden=done;dialog.showModal();
    if(done)cue(game.answer.player?'lose':'win');else stopSounds();
  }
  function resume(){if(end)return start();offset+=performance.now()-pausedAt;dialog.close();tick();}
  $('#back').onclick=resume;$('#restart').onclick=start;$('#pause').onclick=()=>show();
  dialog.oncancel=e=>{e.preventDefault();if(online){if(table.phase==='play')dialog.close();else exitOnline();}else if(!end)resume();};
  for(const [i,b] of tiles.entries()){
    b.onclick=()=>pick(i);
    b.onanimationend=e=>{if(e.animationName==='flip')b.classList.remove('dealing');};
  }
  bell.onclick=ring;
  root.addEventListener('keydown',e=>{
    if(online)e.stopPropagation();
    if(dialog.open||e.ctrlKey||e.metaKey||e.altKey)return;
    const n=Number(e.key);
    if(n>=1&&n<=4){e.preventDefault();if(!e.repeat)pick(n-1);}
    if(e.code==='Space'&&(selection.length===2||!e.target.closest('.tools'))){e.preventDefault();if(!e.repeat)ring();}
    if(e.key==='Escape'&&!e.repeat){e.preventDefault();show();}
  });
  if(!online)document.addEventListener('visibilitychange',()=>{if(document.hidden&&!game.opening&&!dialog.open)show();});

  function notice(title,info,button,action){
    $('dialog h2').textContent=title;$('#info').textContent=info;
    $('#back').textContent=button;$('#back').onclick=action;
    $('#restart').hidden=true;$('dialog a').hidden=false;
    if(!dialog.open)dialog.showModal();
  }
  function onlineHelp(){
    if(table.phase!=='play'||dialog.open)return;
    notice('온라인 대결','대결은 멈추지 않아요. 같은 답 두 장을 고르고 종을 쳐요! 정답은 +1점, 오답은 −1점과 종 잠금 2초예요. 6초 동안 정답이 없으면 한 장이 바뀌어요. 먼저 15점을 모으면 승리!','이어서 하기',()=>dialog.close());
  }
  function display(kind,data){
    if(kind==='offline'){
      pending=null;if(game)update(clock());return;
    }
    if(kind==='end'){
      end=true;
      if(data==='quit')return;
      const win=data==='win',winner=view?.answer?.player;
      const title=win?(winner===0?'내가 이겼어요!':`${names[winner]} 승리!`):'대결이 종료됐어요';
      const summary=win?view.scores.map((v,i)=>`${names[i]}　${v}점`).join('\n'):data==='left'?'대결 인원이 부족하거나 연결이 끊겼어요.':'방장과 연결이 끊어졌어요. 다시 모여 주세요.';
      notice(title,summary,'다시 모집',()=>exitOnline(true));
      if(win)cue(winner===0?'win':'lose');return;
    }
    const s=data,me=s.players.findIndex(x=>x.id===table.id);
    const order=[me,...s.players.map((_,i)=>i).filter(i=>i!==me)];
    const local=a=>order.map(i=>a[i]);
    if(!view){
      dialog.close();$('main').classList.add('waiting');
      $('#seconds').textContent='…';
      $('.tools span').textContent=`${order.length}인 대결 · 15점 선취`;
      $('#board').setAttribute('aria-label',`온라인 ${order.length}인 대결 · 내려다보기`);
      const players=local(s.players),profiles=players.map(seatProfile);
      all('.seat').forEach((el,i)=>{
        el.hidden=i>=order.length;if(el.hidden)return;
        names[i]=i?`${players[i].nick}번`:'나';el.querySelector('.score').firstChild.textContent=names[i];
        el.title=profiles[i].title;
      });
      setupActors(profiles.map(p=>p.lamb),players.map(p=>p.look));
      react(0,'win');
    }
    const previous=view;
    view={...s,scores:local(s.scores),unlock:local(s.unlock),answer:s.answer?{...s.answer,player:order.indexOf(s.answer.player)}:null};
    order.forEach((index,i)=>{if(s.gone[index])$('.seat:nth-child('+(i+1)+') .score').firstChild.textContent='퇴장';});
    if(shown!==s.version){
      pending=null;selection=[];msg.textContent=shown<0?'곧 시작해요!':'새 카드를 준비해요.';
      bell.setAttribute('aria-disabled','true');return;
    }
    game=view;
    if(game.answer&&!previous.answer){pending=null;renderEvent(game.answer,clock());return;}
    if(pending&&s.ack[me]>=pending.seq){
      const {pair}=pending;pending=null;
      if(game.unlock[0]>clock()){
        lockNote=previous.scores[0]?'−1점':'0점 유지';
        renderEvent({type:'miss',player:0,pair},clock());return;
      }
    }
    if(game.unlock[0]>clock()&&!lockNote)lockNote='종이 잠시 쉬어요!';
    update(clock());
  }
  if(online){
    $('#pause').setAttribute('aria-label','온라인 도움말 및 나가기');
    $('dialog a').onclick=e=>{e.preventDefault();exitOnline();};
  }else{
    const lamb=new URLSearchParams(location.search).get('lamb')==='1';
    if(lamb)$('#board').setAttribute('aria-label','붉은 양과 연습 토끼 세 마리의 대결 · 내려다보기');
    setupActors([lamb,false,false,false]);start();
  }
  const timer=setInterval(tick,40);
  return {display,close(){clearInterval(timer);dialog.close();react?.close?.();stopSounds();}};
}
