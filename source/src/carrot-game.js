const hand = () => [1, 1, 2, 2, 3, 3];
const LIMIT = 13, LAST_ROUND = 12;

export function newGame(ids) {
  if (!Array.isArray(ids) || ids.length < 2 || new Set(ids).size !== ids.length ||
      ![...ids].every(id => Number.isSafeInteger(id) || (typeof id === 'string' && id.length))) {
    throw new Error('Expected distinct player IDs');
  }
  const players = ids.map(id => ({ id, hp:3, cards:hand(), out:0 }));
  return { round:1, baskets:[0, 0, 0], players, last:null, result:null };
}

function active(state, id) {
  if (state.result) return null;
  return state.players.find(p => p.id === id && p.hp > 0);
}

export function validMove(state, move) {
  if (!move || typeof move !== 'object' || Array.isArray(move)) return false;
  const { id, basket, card, auto } = move;
  return Number.isInteger(basket) && basket >= 0 && basket < 3 &&
    (auto === undefined || typeof auto === 'boolean') &&
    !!active(state, id)?.cards.includes(card);
}

// 가장 가벼운 바구니 중 왼쪽에 남은 가장 작은 카드를 낸다.
export function autoMove(state, id) {
  const player = active(state, id);
  if (!player) return null;
  const basket = state.baskets.indexOf(Math.min(...state.baskets));
  return { id, basket, card:Math.min(...player.cards), auto:true };
}

function standings(players) {
  // 생존자는 체력순, 탈락자는 늦게 탈락한 순. 공동 순위 뒤는 건너뛴다.
  const compare = (a, b) => b.hp - a.hp || b.out - a.out;
  const sorted = [...players].sort(compare);
  let place = 1;
  const ranks = sorted.map((player, i) => {
    if (i && compare(sorted[i - 1], player)) place = i + 1;
    return { id:player.id, place };
  });
  const winner = sorted[0].hp > sorted[1].hp ? sorted[0].id : null;
  const last = ranks[ranks.length - 1];
  const loser = winner !== null && last.place === ranks.length && !players.some(p => p.forfeit) ? last.id : null;
  return { winner, loser, ranks };
}

// 하트 탈락 후 관전을 끝낸 사람은 탈락 시점과 원래 순위를 유지한다.
export function departures(state, gone, quits) {
  if (state.result) return state;
  const players = state.players.map(p => {
    if (!p.hp || !gone.includes(p.id)) return p;
    return { ...p, hp:0, out:state.round, ...(quits.includes(p.id) ? {forfeit:'quit'} : {disconnected:true}) };
  });
  return { ...state, players };
}

export function warned(state, id) {
  return !!state.last?.moves.some(m => m.id === id && m.auto);
}

export function resolveRound(state, moves) {
  const { round, players } = state;
  const living = players.filter(p => p.hp > 0);
  if (state.result || !Array.isArray(moves) || moves.length !== (living.length <= 1 ? 0 : living.length)) {
    throw new Error('Expected one move per living player in an open round');
  }
  const byId = new Map();
  for (const move of moves) {
    if (!validMove(state, move) || byId.has(move.id)) throw new Error('Invalid or duplicate move');
    const { id, basket, card, auto = false } = move;
    byId.set(id, { id, basket, card, auto });
  }

  // 도착 순서가 아니라 참가 순서로 기록하고, 모두 더한 뒤 한 번에 판정한다.
  // 두 번째 연속 미제출은 자동 카드를 실제로 넣기 전에 동시 기권 처리한다.
  const remaining = living.filter(p => !(byId.get(p.id)?.auto && warned(state,p.id)));
  const settled = remaining.length <= 1;
  const ordered = settled ? [] : remaining.map(p => byId.get(p.id));
  const before = state.baskets.slice(), totals = before.slice();
  for (const { basket, card } of ordered) totals[basket] += card;
  const burst = [], hurt = [];
  const baskets = totals.map((total, i) => {
    if (total <= LIMIT) return total;
    burst.push(i);
    return 0;
  });
  const next = players.map(player => {
    const { id } = player;
    const cards = player.cards.slice();
    if (!player.hp) return { ...player, cards };
    if (!remaining.includes(player)) return { ...player, hp:0, out:round, forfeit:'timeout', cards };
    if (settled) return { ...player, cards };
    const { basket, card } = byId.get(id);
    cards.splice(cards.indexOf(card), 1);
    const hit = burst.includes(basket);
    if (hit) hurt.push(id);
    const hp = player.hp - (hit ? 1 : 0);
    return { id, hp, cards, out:hp ? 0 : round };
  });
  const finished = round === LAST_ROUND || next.filter(p => p.hp > 0).length <= 1;
  if (!finished && round === 6) {
    for (const player of next) if (player.hp) player.cards = hand();
  }
  const last = { round, before, totals, moves:ordered, burst, hurt };
  return { round:finished ? round : round + 1, baskets, players:next, last,
    result:finished ? standings(next) : null };
}
