import test from 'node:test';
import assert from 'node:assert/strict';
import { initialPosition, legalMoves, playMove, status, canMate } from '../src/chess-rules.js';

const square = s => 'abcdefgh'.indexOf(s[0]) + 8 * (Number(s[1]) - 1);
const move = s => ({ from: square(s), to: square(s.slice(2)), promotion: s[4] });
const at = (pos, s) => pos.board[square(s)];

// FEN is just a compact way to describe test boards. Missions also replace the starting board.
function setup(fen) {
  const [rows, turn = 'w', rights = '-', target = '-', halfmove = '0'] = fen.split(' ');
  const board = [...rows.split('/').reverse().join('')].flatMap(c => +c ? Array(+c).fill(null) : c);
  assert.equal(board.length, 64, fen);
  return { ...initialPosition(), board, turn, castling: rights === '-' ? '' : rights,
    ep: target === '-' ? -1 : square(target), halfmove: Number(halfmove) };
}

function line(pos, notation) {
  for (const text of notation.split(' ')) {
    pos = playMove(pos, move(text));
    assert.ok(pos, `expected legal move ${text} in ${notation}`);
  }
  return pos;
}

function illegal(pos, ...texts) {
  for (const text of texts) assert.equal(playMove(pos, move(text)), null, text);
}

function perft(pos, depth) {
  const moves = legalMoves(pos);
  if (depth === 1) return moves.length;
  let count = 0;
  for (const m of moves) count += perft(playMove(pos, m), depth - 1);
  return count;
}

for (const [name, pos, counts] of [
  ['start', initialPosition(), [20, 400, 8902, 197281]],
  ['Kiwipete', setup('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq'), [48, 2039, 97862]],
  ['rook endgame', setup('8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8'), [14, 191, 2812, 43238]],
  ['check evasions', setup('r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq'), [6, 264, 9467]],
  ['promotions', setup('rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ'), [44, 1486, 62379]],
]) {
  test(`perft: ${name}`, () => {
    counts.forEach((count, i) => assert.equal(perft(pos, i + 1), count, `depth ${i + 1}`));
  });
}

test('a1 is index zero; snapshots are independent and serializable', () => {
  const start = initialPosition();
  assert.deepEqual(start.board.slice(0, 16), [...'RNBQKBNRPPPPPPPP']);
  assert.deepEqual(start.board.slice(16, 48), Array(32).fill(null));
  assert.deepEqual(start.board.slice(48), [...'pppppppprnbqkbnr']);
  assert.equal(start.castling, 'KQkq');
  assert.deepEqual(status(start), { check: false, result: null, winner: null });
  Object.freeze(start.board);
  Object.freeze(start.history);
  Object.freeze(start);
  const a = line(start, 'e2e4');
  assert.equal(a.turn, 'b');
  assert.equal(a.ep, square('e3'));
  assert.equal(a.ply, 1);
  assert.equal(at(a, 'e2'), null);
  assert.equal(at(a, 'e4'), 'P');
  const b = line(a, 'g8f6');
  assert.equal(b.ep, -1);
  assert.equal(b.halfmove, 1);
  assert.equal(b.ply, 2);
  assert.deepEqual(JSON.parse(JSON.stringify(b)), b);
  assert.deepEqual(start, initialPosition());
});

test('reject invalid moves, out-of-turn moves, bad indices and spurious promotions', () => {
  const p = initialPosition();
  illegal(p, 'a7a5', 'b1b1', 'a1a3', 'e2e5', 'e2f3', 'e2e4Q', 'e1g1', 'd1d2', 'g1e2');
  for (const bad of [null, undefined, {}, { from: 12 }, { from: 12, to: '28' }, { from: '12', to: 28 },
    { from: -1, to: 1 }, { from: 64, to: 48 }, { from: 12.5, to: 28 }, { from: 12, to: 28, promotion: '' }]) {
    assert.equal(playMove(p, bad), null);
  }
  illegal(setup('4k3/8/8/8/8/3p4/3P4/4K3'), 'd2d3', 'd2d4');
  illegal(setup('4k3/8/8/8/8/8/4R3/4K3'), 'e2e8'); // Never capture a king, even on a puzzle board.
});

test('pins, double check, protected captures, and king adjacency', () => {
  const pinned = setup('4r2k/8/8/8/8/8/4R3/4K3');
  illegal(pinned, 'e2d2');
  assert.equal(status(line(pinned, 'e2e8')).check, true);
  const double = setup('4r2k/8/8/8/1b6/8/R7/4K3');
  assert.equal(status(double).check, true);
  assert.ok(legalMoves(double).length && legalMoves(double).every(m => m.from === square('e1')));
  illegal(setup('8/8/8/8/8/4k3/4r3/4K3'), 'e1e2', 'e1f2');
  illegal(setup('4k3/4n3/8/2K5/8/8/8/4R3'), 'c5d5'); // e7 knight is pinned, but still attacks d5.
});

const openCastles = 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq';
test('castle on either wing for either side, relocating the rook and losing both rights', () => {
  const p = setup(openCastles);
  for (const [moves, white, black] of [
    ['e1g1 e8c8', 'R....RK.', '..kr...r'], ['e1c1 e8g8', '..KR...R', 'r....rk.'],
  ]) {
    const q = line(p, moves);
    const rows = q.board.map(x => x || '.').join('');
    assert.equal(rows.slice(0, 8), white);
    assert.equal(rows.slice(-8), black);
    assert.equal(q.halfmove, 2);
    assert.equal(q.castling, '');
  }
  assert.equal(p.castling, 'KQkq');
});

test('castling restrictions: path, rights, rook, initial check, transit and destination attacks', () => {
  const p = setup(openCastles);
  illegal({ ...p, castling: '' }, 'e1c1', 'e1g1');
  illegal(setup('4k3/8/8/8/8/8/8/4K3 w KQ'), 'e1g1', 'e1c1');
  illegal(setup('4k3/8/8/8/8/8/8/RN2K1NR w KQ'), 'e1g1', 'e1c1');
  illegal(setup('k3r3/8/8/8/8/8/8/R3K2R w KQ'), 'e1g1', 'e1c1');
  illegal(setup('k2r1r2/8/8/8/8/8/8/R3K2R w KQ'), 'e1g1', 'e1c1');
  illegal(setup('k1r3r1/8/8/8/8/8/8/R3K2R w KQ'), 'e1g1', 'e1c1');
  illegal(setup('k7/8/8/8/8/8/4p3/R3K2R w KQ'), 'e1g1', 'e1c1');
  line(setup('1r2k3/8/8/8/8/8/8/R3K2R w KQ'), 'e1c1'); // b1 is attacked.
});

test('rook moves and captures permanently remove the relevant rights', () => {
  const p = setup(openCastles);
  const q = line(p, 'a1a2 h8h7 a2a1 h7h8');
  assert.deepEqual(p.board, q.board);
  assert.equal(q.castling, 'Kq');
  illegal(q, 'e1c1');
  assert.equal(line(p, 'h1h8').castling, 'Qq');
  assert.equal(line(p, 'e1d1 e8d8 d1e1 d8e8').castling, '');
});

test('en passant in both directions is available for exactly one reply', () => {
  const p = line(initialPosition(), 'e2e4 a7a6 e4e5 d7d5');
  assert.equal(p.ep, square('d6'));
  const q = line(p, 'e5d6');
  assert.equal(at(q, 'd5'), null);
  assert.equal(at(q, 'd6'), 'P');
  assert.equal(q.ep, -1);
  assert.equal(q.halfmove, 0);
  illegal(line(p, 'g1f3 g8f6'), 'e5d6');
  const r = line(initialPosition(), 'a2a3 e7e5 a3a4 e5e4 d2d4 e4d3');
  assert.equal(at(r, 'd4'), null);
  assert.equal(at(r, 'd3'), 'p');
});

test('en passant may evade check but cannot uncover a rook attack', () => {
  const p = setup('k7/8/8/3pP3/4K3/8/8/8 w - d6');
  assert.equal(status(p).check, true);
  line(p, 'e5d6');
  illegal(setup('k7/8/8/r4pPK/8/8/8/8 w - f6'), 'g5f6');
  illegal(setup('k7/8/8/6PK/8/8/8/8 w - f6'), 'g5f6');
});

test('promotion is mandatory and case-independent of side, on captures and quiet moves', () => {
  for (const [pos, from, quiet, capture] of [
    [setup('1r2k3/P7/8/8/8/8/8/4K3'), 'a7', 'a8', 'b8'],
    [setup('4k3/8/8/8/8/8/7p/4K1R1 b'), 'h2', 'h1', 'g1'],
  ]) {
    assert.equal(legalMoves(pos).filter(m => m.from === square(from)).length, 8);
    for (const to of [quiet, capture]) {
      for (const bad of ['', 'q', 'K', 'P']) illegal(pos, from + to + bad);
      for (const type of 'QRBN') {
        const q = line(pos, from + to + type);
        assert.equal(at(q, to), pos.turn === 'w' ? type : type.toLowerCase());
        assert.equal(q.halfmove, 0);
      }
    }
  }
});

test('mate, stalemate, and a mating move on the 100th halfmove', () => {
  const fools = line(initialPosition(), 'f2f3 e7e5 g2g4 d8h4');
  assert.deepEqual(status(fools), { check: true, result: 'mate', winner: 'b' });
  assert.deepEqual(legalMoves(fools), []);
  const p = setup('7k/8/5KQ1/8/8/8/8/8 w - - 99');
  const mate = line(p, 'g6g7');
  assert.equal(mate.halfmove, 100);
  assert.deepEqual(status(mate), { check: true, result: 'mate', winner: 'w' });
  assert.deepEqual(status(setup('7k/5K2/6Q1/8/8/8/8/8 b')), { check: false, result: 'stalemate', winner: null });
});

test('50 full moves without a pawn move or capture; either resets the clock', () => {
  const p = setup('4k3/8/8/8/8/1n6/P7/R3K3 w - - 99');
  assert.equal(status(p).result, null);
  assert.deepEqual(status(line(p, 'a1b1')), { check: false, result: 'fifty', winner: null });
  for (const text of ['a2a3', 'a2b3']) assert.equal(line(p, text).halfmove, 0);
  assert.equal(line(setup('4k3/8/8/8/8/n7/8/R3K3 w - - 99'), 'a1a3').halfmove, 0);
});

test('threefold counts the starting position and compares castling rights', () => {
  const cycle = 'g1f3 g8f6 f3g1 f6g8';
  const twice = line(initialPosition(), cycle);
  assert.equal(status(twice).result, null);
  assert.deepEqual(status(line(twice, cycle)), { check: false, result: 'repetition', winner: null });
  assert.equal(status(twice).result, null);
  const rookCycle = 'a1a2 a8a7 a2a1 a7a8';
  const p = line(setup(openCastles), `${rookCycle} ${rookCycle}`);
  assert.equal(status(p).result, null);
  assert.equal(status(line(p, rookCycle)).result, 'repetition');
});

test('only a legal en passant capture changes the repetition key', () => {
  const cycle = 'b1c3 b8c6 c3b1 c6b8';
  for (const [row, result] of [['5pPK', null], ['r4pPK', 'repetition'], ['5p1K', 'repetition']]) {
    const p = setup(`kn6/8/8/${row}/8/8/8/1N6 w - f6`);
    assert.equal(status(line(p, `${cycle} ${cycle}`)).result, result, row);
  }
});

test('material draw includes promoted bishops confined to one color, but not two knights', () => {
  for (const row of ['4K3', '1N2K3', '2B1K3', '1b2K3', '2B1K1B1']) {
    const p = setup(`4k3/8/8/8/8/8/8/${row}`);
    assert.deepEqual(status(p), { check: false, result: 'material', winner: null });
  }
  const same = setup('2b1k3/8/8/8/8/8/8/1B2K3');
  assert.equal(status(same).result, 'material');
  for (const row of ['1NN1K3', '1NB1K3', '1BB1K3', 'R3K3', '3QK3']) {
    const p = setup(`4k3/8/8/8/8/8/8/${row}`);
    assert.equal(canMate(p, 'w'), true, row);
    assert.equal(canMate(p, 'b'), false, row);
    assert.equal(status(p).result, null);
  }
});

test('timeout: enemy pieces may enable cooperative mate even without a forced win', () => {
  for (const [white, black, expected] of [
    ['N', 'n', true], ['N', 'b', true], ['N', 'r', true], ['N', 'q', false],
    ['B', 'n', true], ['B', 'b', true], ['B', 'r', false], ['B', 'q', false],
  ]) {
    const p = setup(`1${black}2k3/8/8/8/8/8/8/1${white}2K3`);
    assert.equal(canMate(p, 'w'), expected, white + black);
    assert.equal(canMate(p, 'b'), true, white + black);
  }
  assert.equal(canMate(setup('4k3/p7/8/8/8/8/8/1B2K3'), 'w'), true);
  assert.equal(canMate(setup('4k3/p7/8/8/8/8/8/1N2K3'), 'w'), true);
  assert.equal(canMate(setup('4k3/p7/8/8/8/8/8/4K3'), 'w'), false);
});
