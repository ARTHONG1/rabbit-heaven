// 테스트용 가짜 접속자: node bot.mjs [마리수] [초]
// 광장(0, 28) 근처를 원을 그리며 뛰는 토끼를 공개 MQTT로 보낸다
// REALM=hell 이면 지옥도에 접속
const N = Number(process.argv[2] || 3), SEC = Number(process.argv[3] || 60);
const URL = 'wss://broker.emqx.io:8084/mqtt', BASE = 'arthong1/rabbit-heaven/v1', CELL = 80;
const te = new TextEncoder();
const str = (s) => { const b = te.encode(s); const o = new Uint8Array(2 + b.length); o[0] = b.length >> 8; o[1] = b.length & 255; o.set(b, 2); return o; };
const pkt = (t, ...ps) => { let n = 0; for (const p of ps) n += p.length; const L = []; let x = n; do { let d = x % 128; x = Math.floor(x / 128); if (x) d |= 128; L.push(d); } while (x); const o = new Uint8Array(1 + L.length + n); o[0] = t; o.set(L, 1); let k = 1 + L.length; for (const p of ps) { o.set(p, k); k += p.length; } return o; };
const ws = new WebSocket(URL, 'mqtt'); ws.binaryType = 'arraybuffer';
const ids = Array.from({ length: N }, () => (Math.random() * 0xffffffff) >>> 0);
ws.onopen = () => ws.send(pkt(0x10, str('MQTT'), new Uint8Array([4, 2, 0, 60]), str('rhbot' + Date.now())));
ws.onmessage = (e) => {
  if (new Uint8Array(e.data)[0] !== 0x20) return;
  console.log('bot online', N);
  const t0 = Date.now();
  const iv = setInterval(() => {
    const t = (Date.now() - t0) / 1000;
    for (let i = 0; i < N; i++) {
      const a = t * 0.35 + (i * Math.PI * 2) / N, R = 7 + i * 1.5;
      const x = Math.cos(a) * R, z = 40 + Math.sin(a) * R;
      const b = new ArrayBuffer(32), f = new Float32Array(b), u = new Uint32Array(b);
      u[0] = ids[i]; f[1] = x; f[2] = Number(process.env.BOT_Y || 3.0); f[3] = z; f[4] = a + Math.PI; f[5] = 3.2; u[6] = (i * 37 + 11) % 192; u[7] = 1 + ((i * 97 + 5) % 1024);
      ws.send(pkt(0x30, str(`${BASE}${process.env.REALM === 'hell' ? '/hell' : ''}/c/${Math.floor(x / CELL)}_${Math.floor(z / CELL)}`), new Uint8Array(b)));
    }
    if (t > SEC) { clearInterval(iv); ws.close(); console.log('bot done'); }
  }, 125);
};
