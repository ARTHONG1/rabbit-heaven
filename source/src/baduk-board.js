const columns = 'ABCDEFGHJKLMNOPQRST';
const layers = new WeakMap();

// The same proportions work in backing pixels and in normalized pointer space.
function grid(size, side) {
  const inset = side * (.048 + .44 / size);
  return { inset, step: (side - 2 * inset) / (size - 1) };
}

export function pickPoint(canvas, size, clientX, clientY) {
  const { left, top, width, height } = canvas.getBoundingClientRect();
  const { inset, step } = grid(size, 1);
  const col = Math.floor(((clientX - left) / width - inset) / step + .5);
  const row = Math.floor(((clientY - top) / height - inset) / step + .5);
  return col >= 0 && col < size && row >= 0 && row < size ? row * size + col : -1;
}

function surface(side) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = side;
  return canvas.getContext('2d');
}

function tint(gradient, stops) {
  for (const [at, color] of stops) gradient.addColorStop(at, color);
  return gradient;
}

function disc(ctx, x, y, r, paint) {
  ctx.fillStyle = paint;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 2 * Math.PI);
  ctx.fill();
}

function timber(ctx, side) {
  ctx.save();
  ctx.scale(side, side);
  ctx.fillStyle = tint(ctx.createLinearGradient(0, 0, .75, 1), [
    [0, '#efb966'], [.27, '#f9d18a'], [.68, '#efbb6b'], [1, '#df9f50']
  ]);
  ctx.fillRect(0, 0, 1, 1);

  // Closely spaced latewood lines follow a shared, gently wandering cut.
  // Seed in board space so the grain stays put through resizes.
  let seed = 1309;
  const rand = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
  for (let x = -.02; x < 1.03; x += .002 + rand() * .013) {
    const drift = .012 * Math.sin(17 * x) + .004 * Math.sin(51 * x);
    const bow = .01 * Math.sin(23 * x + 2);
    for (let i = 0; i < 5; i++) {
      const u = x + rand() * .005;
      ctx.beginPath();
      ctx.moveTo(u, 0);
      ctx.bezierCurveTo(u + drift, .22, u - bow, .35, u + drift * .45, .55);
      ctx.bezierCurveTo(u + drift + bow, .75, u + bow * .6, .8, u + bow + rand() * .003, 1);
      ctx.strokeStyle = i % 2 ? '#fff6bf' : '#904613';
      ctx.globalAlpha = i ? .025 + rand() * .085 : .035;
      ctx.lineWidth = i ? .00045 + rand() * .0012 : .004 + rand() * .012;
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = tint(ctx.createRadialGradient(.46, .4, .25, .46, .4, .75), [
    [0, '#8e410000'], [.76, '#8e41000b'], [1, '#78300033']
  ]);
  ctx.fillRect(0, 0, 1, 1);

  // Four mitred bevels, lit from the upper left.
  for (const color of ['#fff6b986', '#76360e5c', '#63280885', '#ffedb350']) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(1, 0);
    ctx.lineTo(.992, .008);
    ctx.lineTo(.008, .008);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.translate(1, 0);
    ctx.rotate(Math.PI / 2);
  }
  ctx.strokeStyle = '#72360784';
  ctx.lineWidth = .003;
  ctx.strokeRect(0, 0, 1, 1);
  ctx.strokeStyle = '#fff3b87a';
  ctx.lineWidth = .0015;
  ctx.strokeRect(.009, .009, .982, .982);
  ctx.restore();
}

function goban(size, side, scale) {
  const ctx = surface(side);
  timber(ctx, side);
  const { inset, step } = grid(size, side);
  const end = side - inset;
  const ink = '#47230e';
  ctx.strokeStyle = ink;
  ctx.lineWidth = Math.max(.8 * scale, side / 595);
  ctx.beginPath();
  for (let i = 1; i < size - 1; i++) {
    const p = inset + step * i;
    ctx.moveTo(inset, p);
    ctx.lineTo(end, p);
    ctx.moveTo(p, inset);
    ctx.lineTo(p, end);
  }
  ctx.stroke();
  ctx.lineWidth *= 1.55;
  ctx.strokeRect(inset, inset, end - inset, end - inset);

  const near = size === 9 ? 2 : 3;
  const middle = (size - 1) / 2;
  const stars = [near, middle, size - 1 - near];
  const radius = Math.max(1.5 * scale, Math.min(.112 * step, side * .007));
  for (const x of stars) for (const y of stars) {
    if (size === 19 || (x === middle) === (y === middle)) {
      disc(ctx, inset + x * step, inset + y * step, radius, '#321c10');
    }
  }

  // Leave a full half-cell for a stone even on the wide-spaced 9×9 grid.
  const labelCenter = (side * .009 + inset - step / 2) / 2;
  const font = Math.max(8.5 * scale, Math.min(17 * scale, side * .028));
  ctx.font = `600 ${font}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#64340f';
  for (let i = 0; i < size; i++) {
    const p = inset + step * i;
    for (const edge of [labelCenter, side - labelCenter]) {
      ctx.fillText(columns[i], p, edge);
      ctx.fillText(String(size - i), edge, p, side * .036);
    }
  }
  return ctx.canvas;
}

// Separate shadow and stone stamps keep shadows under *all* adjacent stones.
function stamp(step, color) {
  const side = Math.ceil(step * 1.4);
  const ctx = surface(side);
  ctx.translate(side / 2, side / 2);
  ctx.scale(step * .473, step * .473);
  if (!color) {
    disc(ctx, .085, .15, 1.29, tint(ctx.createRadialGradient(.085, .15, 0, .085, .15, 1.29), [
      [0, '#361707ac'], [.69, '#36170797'], [.8, '#4519074f'], [1, '#56290600']
    ]));
    return ctx.canvas;
  }
  const white = color === 2;
  const body = ctx.createRadialGradient(-.34, -.43, .035, -.05, -.08, 1.09);
  disc(ctx, 0, 0, 1, tint(body, white ? [
    [0, '#ffffff'], [.46, '#fcfbf5'], [.72, '#e3e2dc'], [.87, '#bbbaba'], [.96, '#979393'], [1, '#80766e']
  ] : [
    [0, '#68717c'], [.28, '#383f48'], [.57, '#171a20'], [.82, '#07080b'], [.94, '#12141a'], [1, '#060506']
  ]));
  // Soft window reflection and a narrow lip of warm bounce light.
  ctx.save();
  ctx.rotate(-.55);
  ctx.scale(1, .52);
  disc(ctx, -.06, -1.04, .56, tint(ctx.createRadialGradient(-.06, -1.04, 0, -.06, -1.04, .56), [
    [0, white ? '#ffffffef' : '#e1f2ff68'], [.58, '#ffffff18'], [1, '#ffffff00']
  ]));
  ctx.restore();
  ctx.beginPath();
  ctx.arc(0, 0, .933, .37, 1.86);
  ctx.strokeStyle = white ? '#fff4d759' : '#ffda9220';
  ctx.lineWidth = .037;
  ctx.stroke();
  return ctx.canvas;
}

function indicator(ctx, x, y, step, scale, type, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(step, step);
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.beginPath();
  if (type === 'last') {
    ctx.arc(0, 0, .197, 0, 2 * Math.PI);
    ctx.strokeStyle = color === 1 ? '#fffdf2' : '#24252a';
  } else {
    if (type === 'dead') {
      ctx.moveTo(-.2, -.2);
      ctx.lineTo(.2, .2);
      ctx.moveTo(.2, -.2);
      ctx.lineTo(-.2, .2);
    } else {
      for (let i = 0; i < 4; i++) {
        if (type === 'cursor') {
          ctx.moveTo(-.21, -.43);
          ctx.lineTo(-.43, -.43);
          ctx.lineTo(-.43, -.21);
        } else {
          ctx.moveTo(0, -.16);
          ctx.lineTo(0, -.49);
        }
        ctx.rotate(Math.PI / 2);
      }
    }
    ctx.lineWidth = Math.max(2.75 * scale / step, .126);
    ctx.strokeStyle = '#fff9df';
    ctx.stroke();
    ctx.strokeStyle = type === 'cursor' ? '#005d66' : '#b32415';
  }
  ctx.lineWidth = Math.max(1.3 * scale / step, .068);
  ctx.stroke();
  ctx.restore();
}

export function drawBoard(canvas, {
  size, board, last = -1, cursor = -1, selected = -1, turn = 1, owners, dead
}) {
  const width = Math.max(240, canvas.clientWidth);
  const side = Math.round(width * (window.devicePixelRatio || 1));
  const scale = side / width;
  if (canvas.width !== side) canvas.width = side;
  if (canvas.height !== side) canvas.height = side;
  const ctx = canvas.getContext('2d');
  const { inset, step } = grid(size, side);
  let cache = layers.get(canvas);
  if (!cache || cache.side !== side || cache.size !== size || cache.scale !== scale) {
    cache = { side, size, scale, base: goban(size, side, scale), stones: [0, 1, 2].map(c => stamp(step, c)) };
    layers.set(canvas, cache);
  }
  ctx.drawImage(cache.base, 0, 0);
  const x = i => inset + i % size * step;
  const y = i => inset + Math.floor(i / size) * step;
  const half = cache.stones[0].width / 2;
  const place = (i, c) => ctx.drawImage(cache.stones[c], x(i) - half, y(i) - half);
  const preview = selected >= 0 && selected < size * size && !board[selected];
  for (let i = 0; i < board.length; i++) {
    if (board[i]) place(i, 0);
    else if (owners?.[i]) {
      const w = step * .3;
      ctx.fillStyle = owners[i] === 1 ? '#15151a' : '#fffdf5';
      ctx.strokeStyle = '#583415';
      ctx.lineWidth = Math.max(.7 * scale, step * .022);
      ctx.fillRect(x(i) - w / 2, y(i) - w / 2, w, w);
      ctx.strokeRect(x(i) - w / 2, y(i) - w / 2, w, w);
    }
  }
  for (let i = 0; i < board.length; i++) {
    if (!board[i]) continue;
    place(i, board[i]);
    if (dead?.has(i)) indicator(ctx, x(i), y(i), step, scale, 'dead');
    else if (i === last) indicator(ctx, x(i), y(i), step, scale, 'last', board[i]);
  }
  if (preview) {
    ctx.globalAlpha = .73;
    place(selected, turn);
    ctx.globalAlpha = 1;
    indicator(ctx, x(selected), y(selected), step, scale, 'preview');
  }
  if (cursor >= 0 && cursor < size * size && !(preview && cursor === selected)) {
    indicator(ctx, x(cursor), y(cursor), step, scale, 'cursor');
  }
}
