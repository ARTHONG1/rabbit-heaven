// a1 = 0, h8 = 63. 화면 방향과 무관하게 백은 번호가 커지는 쪽으로 전진한다.
const file = i => i % 8, rank = i => Math.floor(i / 8);
const other = side => side === 'w' ? 'b' : 'w';
const color = piece => piece === piece.toUpperCase() ? 'w' : 'b';
const man = (side, type) => side === 'w' ? type : type.toLowerCase();
const step = side => side === 'w' ? 8 : -8;

export function initialPosition() {
  return {
    board: [...'RNBQKBNRPPPPPPPP', ...Array(32).fill(null), ...'pppppppprnbqkbnr'],
    turn: 'w', castling: 'KQkq', ep: -1, halfmove: 0, ply: 0, history: [],
  };
}

// 판 가장자리를 넘지 않는 이동 경로를 공격 판정과 착수 생성이 공유한다.
const straight = [[1,0], [-1,0], [0,1], [0,-1]];
const diagonal = [[1,1], [-1,1], [1,-1], [-1,-1]];
const jumps = [[1,2], [2,1], [-1,2], [-2,1], [1,-2], [2,-1], [-1,-2], [-2,-1]];
function ray(i, [dx, dy]) {
  const squares = [];
  let x = file(i) + dx, y = rank(i) + dy;
  while (x >= 0 && x < 8 && y >= 0 && y < 8) {
    squares.push(y * 8 + x);
    x += dx;
    y += dy;
  }
  return squares;
}
const paths = Array.from({ length: 64 }, (_, i) => {
  const neighbors = dirs => dirs.map(dir => ray(i, dir)[0]).filter(n => n !== undefined);
  const R = straight.map(dir => ray(i, dir)), B = diagonal.map(dir => ray(i, dir));
  return { R, B, Q: [...R, ...B], K: neighbors([...straight, ...diagonal]), N: neighbors(jumps),
    w: neighbors([[-1,1], [1,1]]), b: neighbors([[-1,-1], [1,-1]]) };
});

// 핀에 걸린 말도 왕이 갈 수 없는 칸을 만든다. 상대의 합법 수를 재귀 호출하지 않는다.
function attacked(board, square, by, hits) {
  const found = i => hits ? (hits.push(i), false) : true;
  const path = paths[square];
  const pawn = man(by, 'P'), knight = man(by, 'N'), king = man(by, 'K');
  for (const i of path[other(by)]) if (board[i] === pawn && found(i)) return true;
  for (const i of path.N) if (board[i] === knight && found(i)) return true;
  for (const i of path.K) if (board[i] === king && found(i)) return true;
  const queen = man(by, 'Q');
  for (const type of ['R', 'B']) {
    const slider = man(by, type);
    for (const line of path[type]) {
      for (const i of line) {
        if (!board[i]) continue;
        if ((board[i] === slider || board[i] === queen) && found(i)) return true;
        break;
      }
    }
  }
  return false;
}

// 특수 이동에 따른 말의 제거·이동까지 반영한 뒤에 왕의 안전을 검사한다.
function movedBoard({ board, turn }, { from, to, promotion }) {
  const next = board.slice();
  const piece = board[from];
  next[from] = null;
  next[to] = promotion ? man(turn, promotion) : piece;
  if (piece === man(turn, 'P') && file(from) !== file(to) && !board[to]) {
    next[to - step(turn)] = null;
  }
  if (piece === man(turn, 'K') && Math.abs(to - from) === 2) {
    const rook = to > from ? from + 3 : from - 4;
    next[(from + to) / 2] = board[rook];
    next[rook] = null;
  }
  return next;
}

function generate(pos, onlyFrom) {
  const { board, turn, castling, ep } = pos;
  const enemy = other(turn), king = board.indexOf(man(turn, 'K'));
  const moves = [];
  if (king < 0) return moves;
  function add(from, to, promotion) {
    const target = board[to];
    if (target && (color(target) === turn || target === man(enemy, 'K'))) return;
    const move = promotion ? { from, to, promotion } : { from, to };
    if (!attacked(movedBoard(pos, move), from === king ? to : king, enemy)) moves.push(move);
  }
  function pawnMove(from, to) {
    if (rank(to) === 0 || rank(to) === 7) {
      for (const type of 'QRBN') add(from, to, type);
    } else add(from, to);
  }
  function castles(from) {
    if (!castling || from !== (turn === 'w' ? 4 : 60) || attacked(board, from, enemy)) return;
    const rook = man(turn, 'R');
    if (castling.includes(man(turn, 'K')) && board[from + 3] === rook &&
        !board[from + 1] && !board[from + 2] && !attacked(board, from + 1, enemy)) {
      add(from, from + 2);
    }
    // 긴 캐슬링은 b열도 비어 있어야 하지만, 공격받아도 된다.
    if (castling.includes(man(turn, 'Q')) && board[from - 4] === rook &&
        !board[from - 1] && !board[from - 2] && !board[from - 3] && !attacked(board, from - 1, enemy)) {
      add(from, from - 2);
    }
  }
  const last = onlyFrom ?? 63;
  for (let from = onlyFrom ?? 0; from <= last; from++) {
    const piece = board[from];
    if (!piece || color(piece) !== turn) continue;
    const type = piece.toUpperCase(), path = paths[from];
    if (type === 'P') {
      const dy = step(turn), one = from + dy;
      if (board[one] === null) {
        pawnMove(from, one);
        if (rank(from) === (turn === 'w' ? 1 : 6) && !board[one + dy]) add(from, one + dy);
      }
      for (const to of path[turn]) {
        if (board[to] || (to === ep && rank(to) === (turn === 'w' ? 5 : 2) &&
            board[to - dy] === man(enemy, 'P'))) pawnMove(from, to);
      }
    } else if (type === 'K' || type === 'N') {
      for (const to of path[type]) add(from, to);
      if (type === 'K') castles(from);
    } else {
      for (const line of path[type]) {
        for (const to of line) {
          add(from, to);
          if (board[to]) break;
        }
      }
    }
  }
  return moves;
}

// 연습에서도 쓸 수 있게 이동 규칙과 대국 종료 판정(status)을 분리한다.
export function legalMoves(pos) {
  return generate(pos);
}

function positionKey(pos) {
  const { board, turn, castling, ep } = pos;
  // 앙파상으로 왕이 노출되면 실제 권리가 없으므로 같은 국면으로 센다.
  const canCapture = ep >= 0 && paths[ep][other(turn)].some(from =>
    board[from] === man(turn, 'P') && generate(pos, from).some(move => move.to === ep));
  return `${board.map(piece => piece || '.').join('')}:${turn}:${castling}:${canCapture ? ep : '-'}`;
}

const rookRights = { 0: 'Q', 7: 'K', 56: 'q', 63: 'k' };
export function playMove(pos, move) {
  if (!Number.isInteger(move?.from) || move.from < 0 || move.from >= 64) return null;
  const legal = generate(pos, move.from).find(m => m.to === move.to && m.promotion === move.promotion);
  if (!legal) return null;
  const { from, to } = legal;
  const piece = pos.board[from], pawn = piece.toUpperCase() === 'P';
  let castling = pos.castling;
  if (piece === 'K') castling = castling.replace(/[KQ]/g, '');
  if (piece === 'k') castling = castling.replace(/[kq]/g, '');
  for (const i of [from, to]) {
    if (rookRights[i]) castling = castling.replace(rookRights[i], '');
  }
  const halfmove = pawn || pos.board[to] ? 0 : pos.halfmove + 1;
  // 되돌릴 수 있는 과거 국면만 보관한다. 첫 국면은 미션에서 판을 바꿔도 정확히 기록된다.
  const history = halfmove && castling === pos.castling ? [...(pos.history ?? []), positionKey(pos)] : [];
  return {
    board: movedBoard(pos, legal), turn: other(pos.turn), castling, history, halfmove,
    ep: pawn && Math.abs(to - from) === 16 ? (from + to) / 2 : -1, ply: pos.ply + 1,
  };
}

// 강제 승리가 아니라 상대 말이 도주로를 막아 주는 메이트까지 가능한지 본다.
export function canMate({ board }, side) {
  let knights = 0, bishops = 0, bishopColors = 0;
  let knightHelp = false, bishopHelp = false;
  for (let i = 0; i < 64; i++) {
    const piece = board[i];
    if (!piece) continue;
    const type = piece.toUpperCase();
    if (type === 'B') bishopColors |= 1 << ((file(i) + rank(i)) % 2);
    if (color(piece) === side) {
      if ('PRQ'.includes(type)) return true;
      if (type === 'N') knights++;
      if (type === 'B') bishops++;
    } else {
      if ('PRBN'.includes(type)) knightHelp = true;
      if ('PN'.includes(type)) bishopHelp = true;
    }
  }
  if (knights) return knights + bishops >= 2 || knightHelp;
  return bishops > 0 && (bishopColors === 3 || bishopHelp);
}

export function checkingPieces(pos) {
  const hits = [], king = pos.board.indexOf(man(pos.turn, 'K'));
  if (king >= 0) attacked(pos.board, king, other(pos.turn), hits);
  return hits;
}

export function status(pos) {
  const king = pos.board.indexOf(man(pos.turn, 'K'));
  const check = king >= 0 && attacked(pos.board, king, other(pos.turn));
  let result = null, winner = null;
  if (!legalMoves(pos).length) {
    result = check ? 'mate' : 'stalemate';
    if (check) winner = other(pos.turn);
  } else if (!canMate(pos, 'w') && !canMate(pos, 'b')) result = 'material';
  else if (pos.history?.length >= 2) {
    const key = positionKey(pos);
    if (pos.history.filter(k => k === key).length >= 2) result = 'repetition';
  }
  if (!result && pos.halfmove >= 100) result = 'fifty';
  return { check, result, winner };
}
