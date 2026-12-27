import {cue} from './game-sound.js';
import {area,move,start,N} from './prism-rules.js';
import {scene} from './prism-scene.js';
const $=s=>document.querySelector(s);
const dialog=$('dialog'),cells=$('#cells'),angle=$('#angle'),out=$('output');
const names=['빈칸','파랑','주황','중립 성'];
let p=start(),overhead=false;
const history=[];
const buttons=p.board.map((_,i)=>{
  const b=document.createElement('button');
  b.onclick=()=>play(i);
  cells.append(b);return b;
});
// 한 기기 대국에서는 정원에서 입장한 사람이 파랑, 맞은편은 기본 토끼다.
const lamb=new URLSearchParams(location.search).get('lamb')==='1';
let look=65;
try {
  const value=Number(localStorage.getItem('rabbit-heaven-look')??65);
  if(Number.isInteger(value)&&value>=0&&value<192)look=value;
} catch {}
const board=scene($('canvas'),cells,[look,look^37],draw,[lamb,false]);
function draw(){
  board.paint(p,overhead,p.result==='capture'?null:area(p).owners);
  angle.disabled=cells.classList.contains('flat');
}
function popup(title,lines,restart=false){
  $('#title').textContent=title;
  $('#details').replaceChildren(...lines.map(text=>{
    const line=document.createElement('p');line.textContent=text;return line;
  }));
  $('#confirm').hidden=!restart;
  dialog.showModal();
}
function update(message){
  out.textContent=p.result?names[p.winner]+' 승리':names[p.turn]+' 차례';
  out.classList.toggle('orange',(p.winner||p.turn)===2);
  $('#count').textContent=p.ply+'수';
  const {owners,total}=area(p);
  for(const [id,side] of [['blue',1],['orange',2]]){
    $('#'+id).textContent=p.result==='capture'?'—':total[side]+'칸';
  }
  $('#message').textContent=message||(!p.ply?'빈칸에 성을 놓으세요. 상대 성 하나만 포위해도 승리해요.':
    `남은 성 · 파랑 ${p.stock[1]}개 / 주황 ${p.stock[2]}개`);
  $('#undo').disabled=!history.length;$('#pass').disabled=!!p.result;
  buttons.forEach((b,i)=>{
    b.disabled=!!p.result||!!p.board[i];
    const owner=p.result==='capture'?0:owners[i];
    b.dataset.piece=p.board[i];b.dataset.owner=owner;
    b.classList.toggle('last',i===p.last);b.classList.toggle('captured',p.captured.includes(i));
    b.classList.toggle('enemy',!p.board[i]&&owner===3-p.turn);
    const label=p.captured.includes(i)?'파괴된 성':names[p.board[i]];
    b.setAttribute('aria-label',`${Math.floor(i/N)+1}행 ${i%N+1}열 ${label}`+(owner?' · '+names[owner]+' 영토':''));
  });
  draw();
}
function play(at){
  const {position:q,error}=move(p,at);
  if(error){$('#message').textContent=error;return;}
  const team=names[p.turn];
  history.push(p);p=q;
  cue(p.result?'win':at===null?'select':'move');
  if(p.result){
    const {total}=area(p);
    const reason=p.result==='capture'?`공성 성공 · 상대 성 ${p.captured.length}개 파괴`:
      `연속 패스 · 파랑 ${total[1]}칸 : 주황 ${total[2]}칸`;
    update(reason);popup(out.textContent,[reason,p.result==='area'?'파랑은 영토가 3칸 이상 더 많아야 이겨요.':'빨간 고리가 파괴된 성의 위치예요.'],true);
  } else update(at===null?team+' 패스 · 다시 패스하면 영토를 세요.':null);
}
$('#pass').onclick=()=>play(null);
$('#undo').onclick=()=>{if(history.length){p=history.pop();update(p.passes?'상대가 패스했어요. 다시 패스하면 종료돼요.':'한 수 물렀어요.');}};
$('#close').onclick=()=>dialog.close();
$('#reset').onclick=()=>popup('새 판을 시작할까요?',['현재 대국과 무르기 기록이 사라져요.'],true);
$('#confirm').onclick=()=>{dialog.close();p=start();history.length=0;update();};
angle.onclick=()=>{overhead=!overhead;angle.setAttribute('aria-pressed',overhead);draw();};
$('#help').onclick=()=>popup('그레이트 킹덤 · 두 사람 대국',[
  '중앙은 흰 중립 성이에요. 각자 성 40개를 가지고 파랑부터 한 칸에 성 하나를 놓거나 패스해요. 흰 고리는 마지막 수예요.',
  '상하좌우로 이어진 같은 색 성은 한 무리예요. 상대 성이나 무리 옆의 마지막 빈칸을 막으면 즉시 이겨요. 양쪽이 동시에 갇혀도 방금 놓은 쪽이 이겨요.',
  '한 색이 상하좌우로 둘러싼 빈 땅에 색 점이 찍혀요. 중립 성과 판 가장자리도 벽이 되지만 네 변을 모두 쓰거나 상대 성이 안에 있으면 영토가 아니에요. 중립 성 자체도 둘러싸면 한 칸이에요.',
  '완성된 상대 영토에는 공성이라도 놓을 수 없어요. 내 성만 갇히는 수도 막아 두었어요.',
  '둘이 연달아 패스하면 일반 성 자리는 빼고 영토만 세요. 파랑이 3칸 이상 앞서면 파랑 승리, 그 외에는 주황 승리예요.'
]);
update();
