// MQTT 3.1.1, clean session, QoS 0. 공개 중계의 발신 ID는 인증 정보가 아니다.
const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
const valid = id => typeof id === 'string' && /^[0-9a-f]{16}$/.test(id);
const enc = new TextEncoder(), dec = new TextDecoder('utf-8', { fatal: true });
const LIMIT = 65536;
function field(text) {
  const b = enc.encode(text);
  return Uint8Array.of(b.length >> 8, b.length, ...b);
}
function frame(type, ...parts) {
  const size = parts.reduce((n, p) => n + p.length, 0);
  const header = [type];
  for (let n = size; ; n >>>= 7) {
    header.push((n & 127) | (n > 127 ? 128 : 0));
    if (n < 128) break;
  }
  const out = new Uint8Array(header.length + size);
  out.set(header);
  let pos = header.length;
  for (const p of parts) { out.set(p, pos); pos += p.length; }
  return out;
}

// WebSocket 메시지 경계와 MQTT 패킷 경계가 일치하지 않을 수 있다.
function reader(receive, fail) {
  let tail = new Uint8Array();
  return ({ data }) => {
    if (!(data instanceof ArrayBuffer) || data.byteLength > LIMIT * 2) return fail();
    let b = new Uint8Array(data);
    if (tail.length) {
      b = new Uint8Array(tail.length + data.byteLength);
      b.set(tail); b.set(new Uint8Array(data), tail.length);
    }
    let start = 0;
    while (start < b.length) {
      let i = start + 1, len = 0, shift = 0, digit;
      do {
        if (i === b.length) { tail = b.slice(start); return; }
        digit = b[i++];
        len |= (digit & 127) << shift;
        shift += 7;
        if (len > LIMIT || (shift >= 21 && digit >= 128)) return fail();
      } while (digit >= 128);
      if (i + len > b.length) break;
      receive(b[start], b.subarray(i, i + len));
      start = i + len;
    }
    tail = b.slice(start);
  };
}

export function relay({ id, onMessage, onStatus }) {
  if (!valid(id)) throw new TypeError('Invalid relay ID');
  const base = `arthong1/ace-bell/v2/${location.hostname}`;
  const direct = to => field(`${base}/u/${to}`);
  const shared = field(`${base}/all`), inbox = direct(id);
  let socket, timer, ping, online = false, stopped = false, broker = 0, retry = 750;

  function disconnect() {
    clearTimeout(timer); clearInterval(ping);
    if (socket) {
      socket.onopen = socket.onmessage = socket.onerror = socket.onclose = null;
      socket.close(); socket = null;
    }
    const resume = online;
    online = false;
    if (!stopped) {
      // 진행 중이던 상대는 같은 중계에 남아 있으므로 한 번 더 시도한다.
      if (!resume) broker = (broker + 1) % BROKERS.length;
      timer = setTimeout(connect, retry * (0.8 + Math.random() * 0.4));
      retry = Math.min(12000, retry * 2);
    }
    if (resume) onStatus(false);
  }
  function write(bytes) {
    if (socket?.readyState !== 1) return false;
    try { socket.send(bytes); return true; } catch { disconnect(); return false; }
  }
  function connect() {
    if (stopped) return;
    try { socket = new WebSocket(BROKERS[broker], 'mqtt'); } catch { return disconnect(); }
    const ws = socket;
    let subscribing = false, awaitingPong = false;
    timer = setTimeout(disconnect, 8000);
    ws.binaryType = 'arraybuffer';
    ws.onerror = ws.onclose = disconnect;
    ws.onopen = () => write(frame(0x10, field('MQTT'), [4, 2, 0, 30], field('bell' + id)));
    ws.onmessage = reader((type, b) => {
      if (socket !== ws) return;
      if (!subscribing) {
        if (type !== 0x20 || b.length !== 2 || b[0] || b[1]) return disconnect();
        subscribing = true;
        return write(frame(0x82, [0, 1], shared, [0], inbox, [0]));
      }
      if (!online) {
        if ((type >> 4) === 3) return; // 구독 확인 전 도착한 메시지
        if (type !== 0x90 || b.length !== 4 || b[0] || b[1] !== 1 || b[2] || b[3]) return disconnect();
        clearTimeout(timer);
        online = true; retry = 750;
        ping = setInterval(() => {
          if (awaitingPong) return disconnect();
          awaitingPong = true;
          write(Uint8Array.of(0xc0, 0));
        }, 10000);
        return onStatus(true);
      }
      if (type === 0xd0 && !b.length) { awaitingPong = false; return; }
      if (type !== 0x30) return; // 보관된 메시지와 QoS 1/2는 사용하지 않는다.
      const topic = [shared, inbox].find(t => t.every((byte, i) => b[i] === byte));
      if (!topic) return;
      let msg;
      try { msg = JSON.parse(dec.decode(b.subarray(topic.length))); } catch { return; }
      // 자신의 직접 전송도 중계를 왕복한 뒤 전달한다. 방 전체 전송의 반향만 제외한다.
      if (valid(msg?.from) && (topic === inbox || msg.from !== id) && 'packet' in msg) onMessage(msg.packet, msg.from);
    }, disconnect);
  }
  connect();
  return {
    send(packet, to) {
      if (!online || (to && !valid(to)) || socket.bufferedAmount > LIMIT || packet === undefined) return false;
      const topic = to ? direct(to) : shared;
      let payload;
      try { payload = enc.encode(JSON.stringify({ from: id, packet })); } catch { return false; }
      return payload.length + topic.length <= LIMIT && write(frame(0x30, topic, payload));
    },
    close() {
      stopped = true;
      if (online) write(Uint8Array.of(0xe0, 0));
      disconnect();
    }
  };
}
