import { art } from './game-art.js';
import { PointGame } from './point-game.js';
import { faces, memoryBadge, paw } from './memory-art.js';
import { basket, carrotBadge } from './carrot-art.js';
import { newGame, resolveRound } from './carrot-game.js';

// 도감의 그림과 설명은 전부 로컬 데이터. 영상은 사용자가 링크를 누를 때만 연다.
export const bookIcon = `<svg viewBox="0 0 64 64" aria-hidden="true" stroke="#30214d" stroke-width="3" stroke-linejoin="round">
  <path fill="#9576f2" d="M4 15Q18 9 32 18Q46 9 60 15V55Q46 49 32 57Q18 49 4 55Z"/>
  <path fill="#fff4d7" d="M8 9Q21 6 32 14Q43 6 56 9V48Q44 45 32 53Q20 45 8 48Z"/>
  <path d="M32 14V53M14 23l12 3M14 31l12 3M14 39l12 3" fill="none" stroke-linecap="round"/>
  <path fill="#ff9d90" d="M39 11L49 9V34L44 29L39 35Z"/></svg>`;

const tile = (text) => `<div class="sum">${text}</div>`;
const hand = key => `<span class="hand">${art(key)}</span>`;
const rewards = '이기면 한 단계 올라가요. 이미 천국도라면 그곳에 남아요. 지면 한 단계 내려가고, 유배지에서 지면 게임 아웃! 비기면 그대로예요. 2인 대결에서 기권을 확정하거나 내 차례에 시간을 넘기면 바로 지고 상대가 이겨요. 왕관과 성장은 초기화되지만 학교 순위에는 반영하지 않아요.';
export const matching = [
  '게임하기(E) → 함께 하기에서 2인 대결 5종의 대기 인원을 보거나 3~8인 게임 무거운 13을 골라요. 혼자 하기에서는 19단과 동물 메모리를 할 수 있어요.',
  '2인 대결 · 같은 게임을 기다리는 친구와 4.5m 안에서 1초 동안 함께 있으면 자동 매칭돼요. 3초 카운트다운 중에도 취소할 수 있어요.',
  '최대 3분 동안 기다려요. 그동안 게임을 바꾸거나 대기를 취소해도 돼요. 같은 친구와 다시 매칭되려면 15초를 기다려요.',
  '직접 초대 · 친구에게 4.5m 안으로 다가가 ‘○번 토끼와 대결’을 누르고 게임을 고르면 바로 신청해요. 친구가 20초 안에 수락하면 시작해요. 거절하거나 취소할 수도 있어요.',
  '게임하기(E)의 ‘초대 받기’는 접속할 때마다 켜져요. 끄면 이번 접속 동안만 초대를 받지 않아요. 꺼도 직접 신청하거나 자동 매칭과 공개 모집에 참여할 수 있어요.',
  '무거운 13 · 모집 시작으로 방장이 되거나, 모집 중인 게임 찾기를 누르고 방장에게 걸어가요. 5m 안에 1초 동안 머물면 합류해요. 방장은 가까운 친구를 직접 초대할 수도 있어요. 모집은 최대 5분, 정원이 차면 3초 뒤에 시작해요.',
  '시작 전 · 초대를 거절하거나 매칭이나 카운트다운을 취소해도 승패는 없어요. 시작 후에는 기권 버튼이나 Esc를 눌러요. ‘계속하기’는 게임으로 돌아가고 ‘기권 확정’은 패배예요. 규칙창이나 기권창을 열거나 다른 탭으로 옮겨도 시간은 흘러요.',
  '2인 대결 · 상대 차례를 기다리거나 내 선택을 마쳤다면 내 차례 시간은 줄지 않아요. 동시에 골라야 할 때 둘 다 안 내거나 누가 먼저 기권했는지 알 수 없으면 승자도 보상도 없어요. 연결이 끊기면 최대 15초 기다리고, 그래도 상태를 확인할 수 없으면 승패 없이 끝나요.',
  '왕관 · 연승 혜택이에요. 한 게임을 이기면 1단계 오르고, 한 번이라도 지면 왕관이 사라지고 0단계로 돌아가요. 비기면 연승이 유지돼요. 단계마다 토끼가 더 빛나고 크기와 이동 속도, 점프 높이가 기본의 50%씩 늘어요. 10단계면 6배가 되고 온몸이 금빛으로 반짝여요! 생활동과 감옥동 안에서는 세 가지 모두 단계마다 10%씩, 최대 2배까지 늘어요. 밖으로 나오면 원래 배율로 돌아와요.',
  '학교 순위 · 왼쪽 위 순위판에서 전국 TOP 100과 우리 학교 순위를 볼 수 있어요. 승자와 다른 학교 친구가 모두 학교를 공개하고 순위에 참여하면 승자의 학교에 1승을 더해요. 무거운 13은 단독 1등이 승자예요. 전체 시간이 끝나 점수로 이긴 판도 포함해요. 혼자 하기, 무승부, 기권, 행동 시간 초과, 연결 종료는 제외해요.'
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
// 다섯 명의 한 라운드. 같은 선택을 비공개 → 공개 → 합산 → 다음 라운드 순으로 보여 준다.
const picks = [[2,3,1],[3],[1]];
const moves = picks.flatMap((cards,basket)=>cards.map(card=>({basket,card}))).map((move,id)=>({id,...move}));
const replay = resolveRound({...newGame(moves.map(m=>m.id)),round:3,baskets:[8,10,5]},moves);
const basketColors = ['#ffe191','#91f0db','#c9bcff'];
function carrotCards(values,highlight=false) {
  return values.map((n,i)=>`<g transform="translate(${(i-(values.length-1)/2)*31} 0)">
    <rect x="-14" width="28" height="34" rx="6" fill="${n==='?'?'#b8a5ef':highlight&&!i?'#ffae58':'#fff3ce'}"/>
    <text y="24" fill="#35213d" font-size="21">${n}</text></g>`).join('');
}
function carrotExample(step) {
  const totals = step<3 ? replay.last.before : step===3 ? replay.last.totals : replay.baskets;
  const captions = ['지난 라운드에서 남은 무게','내 카드는 A에 2, 친구 네 명은 비공개','A에 2, 3, 1 · B에 3 · C에 1','A만 13 초과','다음 라운드'];
  const labels = order.map((letter,i)=>`${letter} ${totals[i]}`).join(', ');
  return `<svg class="demo-board" viewBox="0 0 300 144" role="img" aria-label="${captions[step]}: ${labels}" text-anchor="middle" font-weight="900">
    ${order.map((letter,i)=>{
      const color = basketColors[i], burst = replay.last.burst.includes(i);
      const status = step===0 ? `여유 ${13-totals[i]}` : step===3 ? (burst?'펑! −1♥':'안전') : (burst?'다시 0':'그대로');
      return `<g transform="translate(${50+i*100} 0)">
        <rect x="-48" y="38" width="96" height="105" rx="15" fill="${step===3&&burst?'#a33354':'#453667'}"/>
        <text y="60" font-size="19" fill="${color}">${letter}</text>
        <g transform="translate(-40 62) scale(.8)">${basket(totals[i],step===3&&burst?'#ff9c99':color)}</g>
        ${step===2 ? carrotCards(picks[i],i===0) : step===1 ? '' :
          `<text y="24" font-size="18" fill="${step===3&&burst?'#ffadb5':color}">${status}</text>`}
      </g>`;
    }).join('')}
    ${step===1?`<g transform="translate(50 0)">${carrotCards([2],true)}</g><g transform="translate(197 0)">${carrotCards(['?','?','?','?'])}</g>`:''}
  </svg>`;
}
const deck = `<svg class="demo-board" viewBox="0 0 300 48" aria-hidden="true" text-anchor="middle" font-weight="900">
  <g transform="translate(150 2) scale(1.28)">${carrotCards([1,1,2,2,3,3])}</g></svg>`;
export const games = {
  omok:{ name:'오목', level:2, players:'2인', art:art('omok'), goal:'내 돌 다섯 개를 한 줄로 이어요.',
    rules:[['번갈아 한 알씩','흑돌이 먼저 시작해요. 15×15 판에서 빈 교차점을 눌러요.'],['한 수 60초, 각자 총 3분','내 차례에만 내 총시간이 줄어요. 한 수 시간과 총시간 중 하나라도 다 쓰면 져요. 총시간이 7초 남았다면 이번 수도 7초 안에 둬야 해요.'],['다섯 돌을 이으면 승리','가로, 세로, 대각선 중 한 방향으로 같은 색 돌을 5개 이상 이어요. 판이 꽉 차도 승자가 없으면 비겨요.']],
    demo:[['어디에 놓을까요?',five(4),'흑돌이 네 개 이어졌어요. 오른쪽 끝이 비었네요!'],['가로로 다섯 개!',five(5),'마지막 흑돌로 한 줄을 완성했어요. 흑돌 승리!']],
    tip:'상대가 네 개를 이었다면 먼저 빈 끝을 막아 보세요.' },
  gugu:{ name:'19단', level:3, players:'혼자 · 2인', art:art('gugu'), goal:'100초 동안 곱셈에 도전해요.',
    rules:[
      ['숫자를 누르고 확인!','2단부터 19단까지 나와요. 키보드의 숫자와 Enter도 돼요. 틀리면 목숨 3개 중 하나가 줄어요.'],
      ['혼자 하기 · 한 문제는 꼭 맞혀요','100초 뒤에 목숨이 남고 정답이 1개 이상이면 성공! 정답이 0개면 이기거나 성장하지 않아요. 목숨을 모두 잃으면 져요.'],
      ['함께 하기 · 25초 안에 답을 내요','같은 문제로 시작해요. 풀이 중 25초 동안 답을 제출하지 않으면 져요. 숫자만 누르면 안 돼요. 정답이든 오답이든 제출하면 다시 25초예요. 목숨을 다 쓰고 기다릴 때는 제출할 필요가 없어요.'],
      ['100초 동안 점수 대결','100초가 지나거나 목숨을 다 쓰면 내 점수가 정해져요. 둘 다 점수가 정해지면 높은 쪽이 이기고 동점이면 비겨요. 아직 푸는 사람이 상대의 최종 점수를 넘으면 바로 이겨요.']
    ],
    demo:[['12 × 3은 얼마일까요?',tile('12 × 3 = ?'),'12를 10과 2로 나눠 봐요.'],['둘로 나눠 곱해요',tile('30 + 6 = 36'),'10 × 3은 30, 2 × 3은 6이에요. 36을 입력하고 확인!']],
    tip:'연속 정답 보너스가 있어요. 빠르게 푸는 것만큼 정확하게 푸는 것도 중요해요.' },
  rps:{ name:'가위바위보', level:1, players:'2인', art:art('scissors'), goal:'먼저 두 번 이겨요.',
    rules:[['매판 8초 안에 내요','가위는 보를, 보는 바위를, 바위는 가위를 이겨요. 한 명만 내면 그 친구가 대결 전체를 이겨요. 둘 다 안 내면 승자 없이 끝나요.'],['먼저 2승, 최대 7판','같은 손을 내면 비겨요. 비긴 판도 7판에 포함돼요. 7판까지 아무도 2승을 못 하면 더 많이 이긴 사람이 승자예요. 승수가 같으면 무승부예요.']],
    demo:[['나와 상대가 가위를 냈어요',tile(hand('scissors')+' = '+hand('scissors')),'비겼어요! 0 대 0 그대로예요.'],['나는 바위, 상대는 가위',tile(hand('rock')+' > '+hand('scissors')),'내가 1 대 0으로 앞서요. 한 번 더 이기면 끝!']],
    tip:'상대가 자주 고르는 손이 있는지 지난 결과를 살펴보세요.' },
  point:{ name:'포인트 오목', level:4, players:'2인', art:art('point'), goal:'점수로 자리를 따내고 다섯 돌을 이어요.',
    rules:[
      ['A 선택 15초, B 선택 15초','먼저 고른 칸이 A, 다음 칸이 B예요. 둘의 중간에 가장 가까운 빈칸이 C가 돼요. 매번 먼저 고르는 사람이 바뀌어요.'],
      ['동시 배분 25초','처음에는 10점이에요. 둘이 동시에 A, B, C에 각각 1점 이상씩 몰래 나누고 확정해요.'],
      ['각자 총 4분','내가 고르고 배분하는 동안만 시간이 줄어요. 확정한 뒤 상대나 공개를 기다릴 때는 줄지 않아요. 단계 시간이나 총시간 안에 확정하지 못하면 자동 선택 없이 져요. 둘 다 배분을 확정하지 않으면 승자가 없어요.'],
      ['더 많이 낸 사람이 차지해요','한 칸씩 비교해요. 동점이면 A와 B는 그 칸을 고른 사람, C는 A를 고른 사람이 가져가요.'],
      ['다섯 개를 이으면 승리!','세 돌을 놓고 가로·세로·대각선으로 5개 이상 이으면 이겨요. 둘이 동시에 이으면 비겨요. 판이 꽉 차도 승자가 없으면 비겨요.'],
      ['남긴 점수의 절반을 더해요','다음 라운드는 10점에 남은 점수의 절반을 더해 시작해요. 홀수면 1점을 빼고 나눠요. 예를 들어 5점을 남기면 다음에는 12점이에요.']
    ],
    demo:[['내가 A, 친구가 B를 골랐어요',example(0),'가운데에 C가 생겼어요. 나는 흑돌, 친구는 백돌이에요.'],['왼쪽은 나, 오른쪽은 친구',example(1),'나는 5·3·2점, 친구는 2·4·4점을 냈어요. 실제 대결에서는 친구의 점수가 보이지 않아요.'],['A는 내 자리!',example(2),'내가 5점, 친구가 2점. A에 흑돌을 놓아요.'],['B는 친구 자리!',example(3),'내가 3점, 친구가 4점. B에는 백돌이 놓여요.'],['C도 친구 자리!',example(4),'2점보다 4점이 커요. 나는 한 칸, 친구는 두 칸을 얻었어요. 둘 다 10점을 다 써서 다음에도 10점이에요.']],
    tip:'친구의 돌이 네 개 이어져 있다면 어디를 막아야 할까요? 그 자리를 골랐다면 점수도 넉넉히 내 보세요.',
    video:{ url:'https://www.youtube.com/watch?v=LCjzBZS0bXc&t=1137s', title:'데블스 플랜 · 포인트 오목 전략 해설', meta:'안될과학 · 18:57부터', description:'출연진이 어디에 왜 점수를 썼는지 이야기해요. 방송 결과도 나와요! ACE 플랜의 규칙은 방송과 조금 달라요. 우리 규칙은 ‘게임 방법’에서 확인하세요.' } },
  memory:{ name:'동물 메모리', level:1, players:'혼자 · 2인', art:memoryBadge, goal:'같은 동물 8쌍을 찾아요.',
    rules:[
      ['두 장을 뒤집어요','4×4 판에 동물 8쌍이 숨어 있어요. 두 장이 다르면 잠시 후 다시 덮여요. 혼자 해도 함께 해도 전체 시간은 3분이에요.'],
      ['혼자 하기 · 적은 횟수로 도전!','두 장을 뒤집으면 한 번 시도한 거예요. 3분 안에 8쌍을 모두 찾은 판 중 가장 적은 시도 횟수가 내 최고 기록이에요. 다 못 찾으면 기록을 바꾸지 않고 다시 도전할 수 있어요.'],
      ['함께 하기 · 같은 판을 봐요','둘이 같은 4×4 판으로 대결해요. 누구 차례든 뒤집은 두 장을 둘 다 볼 수 있어요. 친구가 뒤집은 카드도 기억해 보세요!'],
      ['두 장 합쳐 12초','첫 장을 뒤집어도 시간이 늘지 않아요. 12초 안에 두 번째 카드까지 고르지 못하면 져요. 카드를 보여 주고 다시 덮는 동안은 차례 시간에서 빼지 않아요.'],
      ['짝을 맞히면 한 번 더!','짝을 맞히면 1점을 얻고 내 차례가 계속돼요. 다시 12초를 받아요. 틀리면 두 장을 다시 덮고 친구 차례로 넘어가요.'],
      ['누가 더 많이 찾았나요?','8쌍을 모두 찾거나 3분이 지나면 더 많은 짝을 찾은 사람이 이겨요. 동점이면 무승부! 둘 다 지금 세계에 남아요.']
    ],
    demo:[['첫 번째 카드를 뒤집어요',cards('토끼',null,null),'1번은 토끼예요. 다른 토끼는 어디 있을까요?'],['두 동물이 달라요',cards('토끼','여우',null),'2번은 여우네요. 두 장이 다시 덮여도 자리는 그대로예요.'],['토끼 한 쌍을 찾았어요!',cards('토끼',null,'토끼'),'3번도 토끼라서 기억해 둔 1번과 짝을 맞췄어요.']],
    tip:'한 줄씩 차례로 뒤집어 보세요. 카드 뒷면의 숫자와 동물 이름을 함께 기억하면 쉬워요.',
    reward:'혼자 하기는 이 브라우저에 최고 기록만 남고 세계 이동이나 학교 순위 반영은 없어요. 함께 하기는 혼자 한 기록을 바꾸지 않아요. '+rewards+' 학교 순위도 다른 대결과 같은 규칙을 따라요.' },
  carrot:{ name:'무거운 13', level:3, players:'3~8인', art:carrotBadge, goal:'당근 바구니가 터지지 않게 하트 3개를 지켜요.',
    rules:[
      ['친구들과 모여요','함께 하기 → 무거운 13에서 방장은 정원 3~8명(기본 5명)을 정하고 ‘모집 시작’을 눌러요. 친구는 ‘모집 중인 게임 찾기’를 누르고 방장에게 걸어가요. 5m 안에 1초 동안 머물면 합류해요.'],
      ['다 모이면 3초 뒤 출발!','모집은 최대 5분이에요. 방장은 지금 모인 인원보다 적게 정원을 줄이거나 친구를 내보낼 수 없어요. 모인 뒤에도 방장과 5m 안에 있어야 해요. 멀어지거나 나가면 카운트다운이 멈춰요. 모집 중 방장이 나가면 다른 친구가 방장을 맡아요.'],
      ['카드 한 장, 바구니 하나','당근 무게가 1, 1, 2, 2, 3, 3인 카드 6장을 받아요. 한 라운드에 한 장씩 쓰고 여섯 장을 다 쓰면 다시 받아요.',deck],
      ['15초 안에 몰래 골라요','모두 동시에 카드 한 장과 A·B·C 중 한 바구니를 골라요. 모두 확정하면 바로 공개하고 각 바구니에 모인 무게를 더해요.',carrotExample(1)],
      ['두 번 연속 놓치지 마세요','처음 시간을 넘기면 가장 작은 카드를 가장 가벼운 바구니에 자동으로 넣고 경고해요. 2회 연속으로 확정하지 않으면 기권패예요.'],
      ['딱 13은 안전해요!','13을 넘으면 펑! 이번에 그 바구니에 넣은 사람은 모두 하트를 하나씩 잃고, 터진 바구니만 0이 돼요. 나머지 무게는 다음 라운드로 이어져요.',carrotExample(3)],
      ['하트가 가장 많으면 1등!','하트 3개를 모두 잃으면 탈락하고 관전해요. 12라운드가 끝나거나 남은 사람이 1명 이하면 게임이 끝나요. 하트가 가장 많은 사람이 둘 이상이면 무승부예요.'],
      ['기권하면 어떻게 되나요?','기권한 사람만 바로 지고 나머지는 계속해요. 다른 친구는 꼴찌여도 지지 않아요. 한 명만 남으면 그 친구가 이기고, 모두 기권하면 승자가 없어요. 탈락 후 관전을 그만두는 건 기권이 아니에요.']
    ],
    demo:[
      ['다섯 명이 놀고 있어요',carrotExample(0),'A는 8, B는 10, C는 5예요. 13까지 얼마나 더 담을 수 있을까요?'],
      ['나는 A에 2!',carrotExample(1),'혼자 넣으면 8 + 2 = 10이에요. 친구들은 어디에 넣었을까요?'],
      ['다 함께 공개!',carrotExample(2),'A에 친구 두 명이 3과 1을 더 넣었어요. B에는 3, C에는 1이 들어가요.'],
      ['A만 터졌어요!',carrotExample(3),'A는 8 + 2 + 3 + 1 = 14! 나와 친구 두 명이 하트를 하나씩 잃어요. B는 10 + 3 = 13이라 안전해요.'],
      ['다음 라운드 시작',carrotExample(4),'A만 0으로 돌아가요. B는 13, C는 6 그대로예요. 이제 B에는 1만 넣어도 터져요!']
    ],
    tip:'13에서 지금 무게를 빼 보세요. 10인 곳에 3을 내면 딱 맞지만 친구가 1만 보태도 터져요. 여유가 큰 곳에 여러 명이 몰릴 수도 있어요. 작은 카드를 언제 쓸지 생각해 보세요.',
    reward:'공동 1등이면 남은 친구들은 무승부예요. 단독 1등은 한 단계 올라가고, 기권자가 없을 때만 단독 꼴찌가 한 단계 내려가요. 천국도에서 이기면 그대로, 유배지에서 지면 게임 아웃! 가장 먼저 탈락한 사람이 꼴찌예요. 탈락자가 없으면 하트가 가장 적은 사람이 꼴찌예요. 동시에 탈락한 공동 꼴찌와 그 밖의 친구들은 그대로 남아요. 단독 1등과 다른 학교 친구 한 명 이상이 학교를 공개하고 순위에 참여해야 1승을 얻어요. 기권이나 중도 이탈, 연결 종료가 있으면 학교 순위에 반영하지 않아요. 연결이 끊겨 혼자 남으면 승리 보상이 없어요.' },
  magic:{ name:'마방진', level:3, players:'혼자', art:bookIcon, goal:'모든 줄의 합을 15로 맞춰요.',
    rules:[['1부터 9까지 한 번씩','비밀 석판을 열고 3×3 판의 빈칸을 눌러 숫자를 넣어요. 미리 채워진 네 칸은 바꿀 수 없어요.'],['5분 안에 완성해요','가로 세 줄, 세로 세 줄, 대각선 두 줄을 각각 더해 모두 15로 만들어요.']],
    demo:[['빈칸에 들어갈 숫자는?',tile('2 + 7 + ? = 15'),'2와 7을 더하면 9예요. 15에서 9를 빼 보세요.'],['정답은 6!',tile('2 + 7 + 6 = 15'),'이제 세로와 대각선의 합도 확인해 보세요.']],
    tip:'빈칸이 하나뿐인 줄부터 풀어 보세요.', reward:'성공하면 천국도로 바로 가요! 실패해도 벌 없이 다시 도전할 수 있어요.' }
};
export function outcome(game) { return game.reward || rewards; }
