export const N=9, CENTER=40, NEUTRAL=3;
const count=N*N;
const edges=Array.from({length:count},(_,i)=>
  (i<N?1:0)|(i>=count-N?2:0)|(i%N===0?4:0)|(i%N===N-1?8:0));
const adjacent=edges.map((mask,i)=>[i-N,i+N,i-1,i+1].filter((_,j)=>!(mask&(1<<j))));

export function start(){
  const board=Array(count).fill(0);board[CENTER]=NEUTRAL;
  return {board,turn:1,last:-1,stock:[0,40,40],passes:0,ply:0,captured:[],result:null};
}

// Empty components stop at the white castle. To judge the centre square itself,
// join only the components touching it, checking their combined perimeter.
function region(board,seed,seen){
  const cells=[seed];seen.add(seed);
  let sides=0,border=0;
  for(const i of cells){
    sides|=edges[i];
    for(const j of adjacent[i]){
      if(board[j]===NEUTRAL)continue;
      if(board[j])border|=board[j];
      else if(!seen.has(j)){seen.add(j);cells.push(j);}
    }
  }
  return {cells,owner:sides===15||border===3?0:border};
}
export function territoryWinner(blue,orange){return blue-orange>=3?1:2;}
export function area({board}){
  const owners=Array(count).fill(0),total=[0,0,0],seen=new Set();
  board.forEach((v,i)=>{
    if(v||seen.has(i))return;
    const {cells,owner}=region(board,i,seen);
    for(const j of cells)owners[j]=owner;
  });
  owners[CENTER]=region(board,CENTER,new Set()).owner;
  for(const side of owners)if(side)total[side]++;
  return {owners,total,winner:territoryWinner(total[1],total[2])};
}
function group(board,seed){
  const stones=new Set([seed]),liberties=new Set();
  for(const i of stones)for(const j of adjacent[i]){
    if(!board[j])liberties.add(j);
    else if(board[j]===board[seed])stones.add(j);
  }
  return {stones,liberties};
}
export function move(p,at){
  if(p.result)return {error:'이미 끝난 대국이에요.'};
  const side=p.turn,other=3-side;
  const q={...p,turn:other,ply:p.ply+1};
  if(at===null){
    q.passes++;
    if(q.passes===2){q.result='area';q.winner=area(q).winner;}
    return {position:q};
  }
  if(!Number.isInteger(at)||at<0||at>=count)return {error:'판 안에 놓아 주세요.'};
  if(p.board[at])return {error:'이미 성이 있는 칸이에요.'};
  if(!p.stock[side])return {error:'남은 성이 없어요. 패스해 주세요.'};
  if(area(p).owners[at]===other)return {error:'완성된 상대 영토에는 놓을 수 없어요.'};
  q.board=p.board.slice();q.board[at]=side;
  q.stock=p.stock.slice();q.stock[side]--;q.passes=0;q.last=at;
  const captured=new Set();
  for(const j of adjacent[at])if(q.board[j]===other&&!captured.has(j)){
    const {stones,liberties}=group(q.board,j);
    if(!liberties.size)for(const i of stones)captured.add(i);
  }
  // A simultaneous siege is won by the mover, even with no liberties.
  if(captured.size){
    q.result='capture';q.winner=side;q.captured=[...captured];
    for(const i of captured)q.board[i]=0;
  }else if(!group(q.board,at).liberties.size){
    return {error:'내 성만 갇히는 수라서 놓지 않았어요.'};
  }
  return {position:q};
}
