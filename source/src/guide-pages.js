import { art } from './game-art.js';
import { PointGame } from './point-game.js';
import { faces, memoryBadge, paw } from './memory-art.js';

// 도감의 그림과 설명은 전부 로컬 데이터. 영상은 사용자가 링크를 누를 때만 연다.
export const bookIcon = `<svg viewBox="0 0 64 64" aria-hidden="true" stroke="#30214d" stroke-width="3" stroke-linejoin="round">
  <path fill="#9576f2" d="M4 15Q18 9 32 18Q46 9 60 15V55Q46 49 32 57Q18 49 4 55Z"/>
  <path fill="#fff4d7" d="M8 9Q21 6 32 14Q43 6 56 9V48Q44 45 32 53Q20 45 8 48Z"/>
  <path d="M32 14V53M14 23l12 3M14 31l12 3M14 39l12 3" fill="none" stroke-linecap="round"/>
  <path fill="#ff9d90" d="M39 11L49 9V34L44 29L39 35Z"/></svg>`;

const tile = (text) => `<div class="sum">${text}</div>`;
const hand = key => `<span class="hand">${art(key)}</span>`;
const rewards = '이기면 한 단계 올라가요. 이미 천국도라면 그곳에 남아요. 지면 한 단계 내려가고, 유배지에서 지면 게임 아웃! 비기면 그대로예요.';
export const matching = [
  '게임하기(E) → 함께 하기에서 다섯 게임의 대기 인원을 보고 하나를 골라요. 혼자 하기에서는 19단과 동물 메모리를 할 수 있어요.',
  '같은 게임을 기다리는 친구와 4.5m 안에서 1초 동안 함께 있으면 자동 매칭돼요. 3초 카운트다운 중에도 취소할 수 있어요.',
  '최대 3분 동안 기다려요. 그동안 게임을 바꾸거나 대기를 취소해도 돼요. 같은 친구와 다시 매칭되려면 15초를 기다려요.',
  '둘 다 학교를 공개하고 순위에 참여하면 서로 다른 학교끼리 대결할 때 이긴 학교에 1승을 더해요. 혼자 하기, 무승부, 기권, 연결 종료는 제외해요.'
];
const order = ['A','B','C'];
// 실제 대결과 같은 모델에 예시 입력을 넣어 중간 자리와 결과를 구한다.
function pointExample() {
  const g = new PointGame(1,0);
  g.select(110); g.confirm(1); g.receive({r:1,cell:114,ready:false},2);
  const me = [5,3,2], other = [2,4,4];
  const cells = g.cells.slice();
  g.bids = me; g.confirm(3); g.receive({r:1,cell:114,ready:true,bid:other},4);
  return cells.map((cell,k) => ({ x:cell-110, label:order[k], me:me[k], other:other[k], stone:g.board[cell] }));
}
const spots = pointExample();
function board(stones,caption) {
  return `<svg class="demo-board" role="img" aria-label="${caption}" viewBox="0 0 300 106">
    <rect width="300" height="106" rx="14" fill="#ffd78f"/>
    <path d="M30 13V93M90 13V93M150 13V93M210 13V93M270 13V93M30 13H270M30 53H270M30 93H270" fill="none" stroke="#ae7244" stroke-width="1.6"/>
    ${stones.map(({x,stone,label})=>`<g transform="translate(${30+x*60} 53)"><circle r="19" stroke="#322342" stroke-width="2.5" fill="${stone ? (stone===1?'#272039':'#fffdf7') : ({A:'#80f4d1',B:'#ffaca8',C:'#ffda75'})[label]}"/>
    ${stone ? '<circle cx="-6" cy="-7" r="5" fill="#ffffff4d"/>' : `<text y="7" font-size="21" font-weight="900" text-anchor="middle" fill="#201b3e">${label}</text>`}</g>`).join('')}
    </svg>`;
}
const five = n => board(Array.from({length:n},(_,x)=>({x,stone:1})),`가로로 이어진 흑돌 ${n}개`);
function example(step) {
  const marks = spots.map((s,i)=>({...s,stone:step>=i+2?s.stone:0}));
  return board(marks,['A와 B의 가운데 C','세 자리의 점수 비교','A에 흑돌','B에 백돌','C에도 백돌'][step])+
    (step ? `<div class="bids-example">${spots.map(({label,me,other},k)=>`<span class="${step===k+2?'active':''}">${label} · ${me} ${me>other?'&gt;':'&lt;'} ${other}</span>`).join('')}</div>` : '');
}
function cards(...animals) {
  return tile(animals.map((a,i)=>`<span class="sample-card">${a ? faces[a] : paw}<small>${i+1}</small></span>`).join(''));
}
export const games = {
  omok:{ name:'오목', level:2, players:'2인', art:art('omok'), goal:'내 돌 다섯 개를 한 줄로 이어요.',
    rules:[['번갈아 한 알씩','흑돌이 먼저 시작해요. 15×15 판에서 빈 교차점을 눌러요.'],['다섯 돌을 이으면 승리','가로, 세로, 대각선 중 한 방향으로 같은 색 돌을 5개 이상 이어요. 판이 꽉 차도 승자가 없으면 비겨요.']],
    demo:[['어디에 놓을까요?',five(4),'흑돌이 네 개 이어졌어요. 오른쪽 끝이 비었네요!'],['가로로 다섯 개!',five(5),'마지막 흑돌로 한 줄을 완성했어요. 흑돌 승리!']],
    tip:'상대가 네 개를 이었다면 먼저 빈 끝을 막아 보세요.' },
  gugu:{ name:'19단', level:3, players:'혼자 · 2인', art:art('gugu'), goal:'100초 동안 곱셈에 도전해요.',
    rules:[['숫자를 누르고 확인!','2단부터 19단까지 나와요. 키보드의 숫자와 Enter도 돼요. 틀리면 목숨 3개 중 하나가 줄어요.'],['혼자라면 100초 버티기','목숨이 남은 채로 100초를 버티면 성공! 먼저 목숨을 모두 잃으면 실패예요.'],['둘이라면 점수 대결','같은 문제로 시작해요. 연속으로 맞히면 보너스! 시간이 다 되거나 목숨을 다 쓰면 내 점수가 정해져요. 더 높은 사람이 이겨요.']],
    demo:[['12 × 3은 얼마일까요?',tile('12 × 3 = ?'),'12를 10과 2로 나눠 봐요.'],['둘로 나눠 곱해요',tile('30 + 6 = 36'),'10 × 3은 30, 2 × 3은 6이에요. 36을 입력하고 확인!']],
    tip:'연속 정답 보너스가 있어요. 빠르게 푸는 것만큼 정확하게 푸는 것도 중요해요.' },
  rps:{ name:'가위바위보', level:1, players:'2인', art:art('scissors'), goal:'먼저 두 번 이겨요.',
    rules:[['한 가지를 골라요','가위는 보를, 보는 바위를, 바위는 가위를 이겨요. 두 사람 모두 고르면 결과가 나와요.'],['비기면 한 번 더','같은 손을 내면 점수를 얻지 못해요. 먼저 두 번 이긴 친구가 최종 승자예요.']],
    demo:[['나와 상대가 가위를 냈어요',tile(hand('scissors')+' = '+hand('scissors')),'비겼어요! 0 대 0 그대로예요.'],['나는 바위, 상대는 가위',tile(hand('rock')+' > '+hand('scissors')),'내가 1 대 0으로 앞서요. 한 번 더 이기면 끝!']],
    tip:'상대가 자주 고르는 손이 있는지 지난 결과를 살펴보세요.' },
  point:{ name:'포인트 오목', level:4, players:'2인', art:art('point'), goal:'점수로 자리를 따내고 다섯 돌을 이어요.',
    rules:[['한 칸씩 골라요','먼저 고른 칸이 A, 다음 칸이 B예요. 둘의 중간에 가장 가까운 빈칸이 C가 돼요. 매번 먼저 고르는 사람이 바뀌어요.'],['10점을 나눠요','처음에는 10점이에요. A, B, C에 각각 1점 이상씩 몰래 나눠요. 자리 선택과 배분은 각각 90초가 지나면 자동으로 확정돼요.'],['더 많이 낸 사람이 차지해요','한 칸씩 비교해요. 동점이면 A와 B는 그 칸을 고른 사람, C는 A를 고른 사람이 가져가요.'],['다섯 개를 이으면 승리!','세 돌을 놓고 가로·세로·대각선으로 5개 이상 이으면 이겨요. 둘이 동시에 이으면 비겨요. 판이 꽉 차도 승자가 없으면 비겨요.'],['남긴 점수의 절반을 더해요','다음 라운드는 10점에 남은 점수의 절반을 더해 시작해요. 홀수면 1점을 빼고 나눠요. 예를 들어 5점을 남기면 다음에는 12점이에요.']],
    demo:[['내가 A, 친구가 B를 골랐어요',example(0),'가운데에 C가 생겼어요. 나는 흑돌, 친구는 백돌이에요.'],['왼쪽은 나, 오른쪽은 친구',example(1),'나는 5·3·2점, 친구는 2·4·4점을 냈어요. 실제 대결에서는 친구의 점수가 보이지 않아요.'],['A는 내 자리!',example(2),'내가 5점, 친구가 2점. A에 흑돌을 놓아요.'],['B는 친구 자리!',example(3),'내가 3점, 친구가 4점. B에는 백돌이 놓여요.'],['C도 친구 자리!',example(4),'2점보다 4점이 커요. 나는 한 칸, 친구는 두 칸을 얻었어요. 둘 다 10점을 다 써서 다음에도 10점이에요.']],
    tip:'친구의 돌이 네 개 이어져 있다면 어디를 막아야 할까요? 그 자리를 골랐다면 점수도 넉넉히 내 보세요.',
    reward:rewards+' 기권을 확정하면 져요. 연결이 끊기면 승패를 정하지 않아요.',
    video:{ url:'https://www.youtube.com/watch?v=LCjzBZS0bXc&t=1137s', title:'데블스 플랜 · 포인트 오목 전략 해설', meta:'안될과학 · 18:57부터', description:'출연진이 어디에 왜 점수를 썼는지 이야기해요. 방송 결과도 나와요! ACE 플랜의 규칙은 방송과 조금 달라요. 우리 규칙은 ‘게임 방법’에서 확인하세요.' } },
  memory:{ name:'동물 메모리', level:1, players:'혼자 · 2인', art:memoryBadge, goal:'같은 동물 8쌍을 찾아요.',
    rules:[
      ['두 장을 뒤집어요','4×4 판에 동물 8쌍이 숨어 있어요. 두 장이 다르면 잠시 후 다시 덮여요. 혼자 해도 함께 해도 시간제한은 없어요.'],
      ['혼자 하기 · 적은 횟수로 도전!','두 장을 뒤집으면 한 번 시도한 거예요. 8쌍을 모두 찾을 때까지 가장 적게 시도한 횟수가 내 최고 기록이에요.'],
      ['함께 하기 · 같은 판을 봐요','둘이 같은 4×4 판으로 대결해요. 누구 차례든 뒤집은 두 장을 둘 다 볼 수 있어요. 친구가 뒤집은 카드도 기억해 보세요!'],
      ['짝을 맞히면 한 번 더!','짝을 맞히면 1점을 얻고 내 차례가 계속돼요. 틀리면 두 장을 다시 덮고 친구 차례로 넘어가요.'],
      ['누가 더 많이 찾았나요?','8쌍을 모두 찾으면 더 많은 짝을 찾은 사람이 이겨요. 4쌍씩 찾으면 무승부! 둘 다 지금 세계에 남아요.']
    ],
    demo:[['첫 번째 카드를 뒤집어요',cards('토끼',null,null),'1번은 토끼예요. 다른 토끼는 어디 있을까요?'],['두 동물이 달라요',cards('토끼','여우',null),'2번은 여우네요. 두 장이 다시 덮여도 자리는 그대로예요.'],['토끼 한 쌍을 찾았어요!',cards('토끼',null,'토끼'),'3번도 토끼라서 기억해 둔 1번과 짝을 맞췄어요.']],
    tip:'한 줄씩 차례로 뒤집어 보세요. 카드 뒷면의 숫자와 동물 이름을 함께 기억하면 쉬워요.',
    reward:'혼자 하기는 이 브라우저에 최고 기록만 남고 세계 이동이나 학교 순위 반영은 없어요. 함께 하기는 혼자 한 기록을 바꾸지 않아요. '+rewards+' 학교 순위도 다른 대결과 같은 규칙을 따라요.' },
  magic:{ name:'마방진', level:3, players:'혼자', art:bookIcon, goal:'모든 줄의 합을 15로 맞춰요.',
    rules:[['1부터 9까지 한 번씩','비밀 석판을 열고 3×3 판의 빈칸을 눌러 숫자를 넣어요. 미리 채워진 네 칸은 바꿀 수 없어요.'],['5분 안에 완성해요','가로 세 줄, 세로 세 줄, 대각선 두 줄을 각각 더해 모두 15로 만들어요.']],
    demo:[['빈칸에 들어갈 숫자는?',tile('2 + 7 + ? = 15'),'2와 7을 더하면 9예요. 15에서 9를 빼 보세요.'],['정답은 6!',tile('2 + 7 + 6 = 15'),'이제 세로와 대각선의 합도 확인해 보세요.']],
    tip:'빈칸이 하나뿐인 줄부터 풀어 보세요.', reward:'성공하면 천국도로 바로 가요! 실패해도 벌 없이 다시 도전할 수 있어요.' }
};
export function outcome(game) { return game.reward || rewards; }
