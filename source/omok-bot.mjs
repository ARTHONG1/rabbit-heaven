// 오목 테스트용 봇: node omok-bot.mjs [yes|no] [초] — (X,Z) 위치에 서서 신청을 수락/거절하고 아무 빈 칸에 둔다
const MODE = process.argv[2] || 'yes', SEC = Number(process.argv[3] || 90);
const X = Number(process.env.X || 1.5), Z = Number(process.env.Z || 57), Y = Number(process.env.Y || 0);
const URL = 'wss://broker.emqx.io:8084/mqtt', BASE = 'arthong1/rabbit-heaven/v1', CELL = 80;
const te = new TextEncoder(), td = new TextDecoder();
const str = (s) => { const b = te.encode(s); const o = new Uint8Array(2 + b.length); o[0] = b.length >> 8; o[1] = b.length & 255; o.set(b, 2); return o; };
const pkt = (t, ...ps) => { let n = 0; for (const p of ps) n += p.length; const L = []; let x = n; do { let d = x % 128; x = Math.floor(x / 128); if (x) d |= 128; L.push(d); } while (x); const o = new Uint8Array(1 + L.length + n); o[0] = t; o.set(L, 1); let k = 1 + L.length; for (const p of ps) { o.set(p, k); k += p.length; } return o; };
const id = (Math.random() * 0xffffffff) >>> 0, NICKNO = 7777;
const ws = new WebSocket(URL, 'mqtt'); ws.binaryType = 'arraybuffer';
const dm = (to, o) => { o.from = id; ws.send(pkt(0x30, str(`${BASE}/u/${to}`), te.encode(JSON.stringify(o)))); };
let game = null;
ws.onopen = () => ws.send(pkt(0x10, str('MQTT'), new Uint8Array([4, 2, 0, 60]), str('rhomok' + Date.now())));
ws.onmessage = (e) => {
  const b = new Uint8Array(e.data);
  if (b[0] === 0x20) {
    console.log('omok bot online', id, MODE);
    ws.send(pkt(0x82, new Uint8Array([0, 1]), str(`${BASE}/u/${id}`), new Uint8Array([0])));
    const t0 = Date.now();
    const iv = setInterval(() => {
      const a = new ArrayBuffer(32), f = new Float32Array(a), u = new Uint32Array(a);
      u[0] = id; f[1] = X; f[2] = Y; f[3] = Z; f[4] = 0; f[5] = 0; u[6] = 21; u[7] = NICKNO;
      ws.send(pkt(0x30, str(`${BASE}${process.env.REALM === "hell" ? "/hell" : ""}/c/${Math.floor(X / CELL)}_${Math.floor(Z / CELL)}`), new Uint8Array(a)));
      if (game) dm(game.op, { t: 'hb', g: game.g, m: game.m });
      if (game && game.kind === 'gugu' && process.env.SCORE) dm(game.op, { t: 'sc', g: game.g, v: Number(process.env.SCORE) });
      if ((Date.now() - t0) / 1000 > SEC) { clearInterval(iv); ws.close(); console.log('omok bot done'); }
    }, 1000);
    return;
  }
  if ((b[0] >> 4) !== 3) return;
  let k = 1; while (b[k] & 128) k++; k++;
  const tl = (b[k] << 8) | b[k + 1];
  let m; try { m = JSON.parse(td.decode(b.subarray(k + 2 + tl))); } catch { return; }
  console.log('recv', JSON.stringify(m));
  if (m.t === 'ask') {
    const ok = MODE === 'yes';
    setTimeout(() => { dm(m.from, { t: 'ans', g: m.g, ok }); if (ok) game = { g: m.g, op: m.from, m: [], kind: m.kind }; console.log('answered', ok); }, 1500);
  } else if (m.t === 'mv' && game && m.g === game.g) {
    game.m = m.m.slice();
    if (game.m.length % 2 === 1) { // 백(봇) 차례: 첫 빈 칸
      setTimeout(() => { let i = 0; while (game.m.includes(i)) i++; game.m.push(i); dm(game.op, { t: 'mv', g: game.g, m: game.m }); console.log('bot moved', i); }, 700);
    }
  } else if (m.t === 'rp' && game) { // 가위바위보: 항상 ✊(0) — 테스트에서 🖐(2)를 내면 이김
    dm(game.op, { t: 'rp', g: game.g, r: m.r, h: Number(process.env.HAND || 0) }); console.log('bot hand round', m.r);
  } else if (m.t === 'sc' && game) { // 19단: 고정 점수
    dm(game.op, { t: 'sc', g: game.g, v: Number(process.env.SCORE || 30) }); console.log('bot score sent');
  } else if (m.t === 'kw' && game && Array.isArray(m.w) && m.w.length % 2 === 0) { // 쿵쿵따: WORD가 있으면 1초 뒤 잇기, 없으면 가만히(시간 초과)
    if (process.env.WORD && !game.kw) { game.kw = 1; setTimeout(() => dm(game.op, { t: 'kw', g: game.g, w: [...m.w, process.env.WORD === 'auto' ? ({리:'리어카',더:'더하기',잎:'잎사귀',채:'채소밭',사:'사다리',이:'이불장',기:'기러기',꽃:'꽃다발'})[m.w[m.w.length - 1].slice(-1)] : process.env.WORD] }), 1000); console.log('bot word'); }
  } else if (m.t === 'kt') { console.log('opponent timeout'); game = null;
  } else if (m.t === 'quit') { console.log('opponent quit'); game = null; }
};
