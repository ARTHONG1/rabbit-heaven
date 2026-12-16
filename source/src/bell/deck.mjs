const slots = [0, 1, 2, 3];
const byOp = new Map();
const byValue = new Map();

function add(a, op, b, value) {
  const card = { a, op, b, value };
  if (!byOp.has(op)) byOp.set(op, []);
  if (!byValue.has(value)) byValue.set(value, []);
  byOp.get(op).push(card);
  byValue.get(value).push(card);
}

// Store commutative expressions once. Randomize operand order only for display.
for (let a = 1; a <= 20; a++) {
  for (let b = a; b <= 20 && a + b <= 30; b++) add(a, '+', b, a + b);
}
for (let a = 2; a <= 40; a++) {
  for (let b = Math.max(1, a - 30); b < a; b++) add(a, '−', b, a - b);
}
for (let a = 2; a <= 9; a++) {
  for (let b = a; b <= 9; b++) add(a, '×', b, a * b);
  for (let b = 2; b <= 9; b++) add(a * b, '÷', b, a);
}

const commutes = op => op === '+' || op === '×';
const pick = (items, random) => items[Math.floor(random() * items.length)];
const uniqueValue = card => byValue.get(card.value)?.length === 1;

function sameExpression(x, y) {
  return x.op === y.op && ((x.a === y.a && x.b === y.b) ||
    (commutes(x.op) && x.a === y.b && x.b === y.a));
}

function present({ a, op, b, value }, random) {
  if (commutes(op) && random() < 0.5) [a, b] = [b, a];
  return { a, op, b, value };
}

export function pairs(cards) {
  const result = [];
  for (let i = 0; i < cards.length; i++) {
    for (let j = i + 1; j < cards.length; j++) {
      if (cards[i].value === cards[j].value) result.push([i, j]);
    }
  }
  return result;
}

// Pick the operator first so the much larger subtraction pool doesn't dominate.
// Try a single uniform draw, then filter the finite pool even if RNG is constant.
function draw(allowed, random) {
  const pools = [...byOp.values()];
  while (pools.length) {
    const [pool] = pools.splice(Math.floor(random() * pools.length), 1);
    const first = pick(pool, random);
    if (allowed(first)) return first;
    const options = pool.filter(allowed);
    if (options.length) return pick(options, random);
  }
}

function partners(card, excluded) {
  return (byValue.get(card.value) ?? []).filter(c => !excluded.some(x => sameExpression(c, x)));
}

function mate(kept, excluded, random) {
  const choices = kept.map(c => partners(c, excluded)).filter(group => group.length);
  if (!choices.length) return;
  const options = pick(choices, random);
  const op = pick([...new Set(options.map(c => c.op))], random);
  return pick(options.filter(c => c.op === op), random);
}

export function timeoutIndex(cards, random = Math.random) {
  const targets = slots.filter(i => partners(cards[i], cards).length);
  const feasible = slots.filter(i => targets.some(j => j !== i));
  // Rotate out products with no distinct equivalent expression, e.g. 9 × 9.
  const stranded = feasible.filter(i => uniqueValue(cards[i]));
  if (stranded.length) return pick(stranded, random);
  if (feasible.length) return pick(feasible, random);
  const preservesPair = slots.filter(i => pairs(cards).some(pair => !pair.includes(i)));
  return pick(preservesPair.length ? preservesPair : slots, random);
}

export function deal(previous = null, replace = slots, random = Math.random) {
  const board = previous ? previous.slice() : Array(4);
  const open = [...replace];
  const kept = board.filter((_, i) => !open.includes(i));
  const excluded = previous ? [...previous] : [];
  const fresh = c => !excluded.some(x => sameExpression(c, x));

  function place(card) {
    const [index] = open.splice(Math.floor(random() * open.length), 1);
    board[index] = present(card, random);
    excluded.push(card);
  }

  const won = open.length === 2;
  const blank = won && !pairs(kept).length && pairs(previous).length && random() < 0.2;
  if (open.length === 1) {
    const match = mate(kept, excluded, random);
    if (match) place(match);
  } else if (!blank && !pairs(kept).length) {
    const linked = won && random() < 0.8 && mate(kept, excluded, random);
    if (linked) {
      place(linked);
    } else {
      const anchor = draw(c => fresh(c) && partners(c, [...excluded, c]).length, random);
      place(anchor);
      place(mate([anchor], excluded, random));
    }
  }

  while (open.length) {
    const hasStranded = board.some((c, i) => !open.includes(i) && uniqueValue(c));
    place(draw(c => fresh(c) && !(hasStranded && uniqueValue(c)) &&
      !(blank && board.some((x, i) => !open.includes(i) && x.value === c.value)), random));
  }
  return board;
}
