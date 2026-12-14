import {initialPosition, status} from './chess-rules.js';

export const squareName = n => 'abcdefgh'[n%8]+(1+Math.floor(n/8));
function setup(pieces) {
  const board=Array.from({length:64},(_,i)=>pieces[squareName(i)]??null);
  return {...initialPosition(),castling:'',board};
}
export const missions=[
  {name:'당근 길을 열어라',task:'폰을 e4까지 전진시켜요.',goal:28,
    hint:'첫 이동이에요. e2 폰은 두 칸 갈 수 있어요.',
    start:initialPosition, accepts:(m,p)=>p.board[m.to]==='P' && m.to===28},
  {name:'울타리를 넘어라',task:'나이트로 f3에 뛰어가요.',goal:21,
    hint:'g1에서 앞으로 두 칸, 왼쪽으로 한 칸이에요.',
    start:initialPosition, accepts:(m,p)=>p.board[m.to]==='N' && m.to===21},
  {name:'어느 길이 열렸을까?',task:'d5의 검은 나이트를 잡아요.',goal:35,
    hint:'룩 앞은 막혀 있어요. a2 비숍의 대각선을 봐요.',
    start:()=>setup({g1:'K',h8:'k',d1:'R',d2:'P',a2:'B',b1:'Q',d5:'n'}),accepts:m=>m.to===35},
  {name:'왕을 구해 줘',task:'체크! 한 수로 왕을 지켜요.',
    hint:'왕이 피하거나 c1 비숍으로 공격을 막아요.',
    start:()=>setup({e1:'K',h8:'k',e8:'r',c1:'B'}),accepts:()=>true},
  {name:'한 수로 끝내기',task:'퀸으로 체크메이트를 만들어요.',
    hint:'f6 왕이 지켜 주는 g7에 퀸을 두세요.',
    start:()=>setup({f6:'K',h8:'k',g5:'Q'}),accepts:(m,p)=>status(p).result==='mate'}
];
