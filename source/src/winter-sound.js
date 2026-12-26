// 겨울 천국도 전용 단발 효과음. 첫 재생 때만 짧은 모노 버퍼를 합성한다.
import { runningAudio, soundOn, startSource, stopSoundGroup, unlockSound } from './game-sound.js';

const rate = 16000;
const buffers = new Map();
function wind(data) {
  // 돌풍이 가까워질 때 바람의 고역도 조금씩 열린다.
  let low = 0, body = 0, rumble = 0;
  for (let i = 0; i < data.length; i++) {
    const u = i / data.length, swell = 4 * u * (1 - u);
    const cutoff = .09 + .16 * swell + .04 * Math.sin(17 * u);
    low += cutoff * (Math.random() * 2 - 1 - low);
    body += cutoff * (low - body);
    rumble += .055 * (body - rumble);
    data[i] = (body - rumble) * swell * swell * (.065 + .018 * Math.sin(22 * u));
  }
}
function crunch(data) {
  // 눌리는 둔탁한 소리 위에 짧고 불규칙하게 부서지는 눈 알갱이.
  let body = 0, grain = 0;
  for (let i = 0; i < data.length; i++) {
    const t = i / rate, noise = Math.random() * 2 - 1;
    body += .12 * (noise - body);
    grain = Math.random() < .012 ? .045 : grain * .976;
    const envelope = Math.min(1, t * 300) * (1 - i / data.length) ** 3;
    data[i] = envelope * (.21 * body + grain * noise);
  }
}
function bell(data) {
  // 한 번의 타격에서 동시에 울리는 비정수 배음. 높은 성분이 먼저 사라진다.
  for (let i = 0; i < data.length; i++) {
    const t = i / rate, phase = 2 * Math.PI * t;
    const strike = Math.min(1, t * 400, (data.length - i) / 320);
    data[i] = strike * (.035 * Math.sin(phase * 815) * Math.exp(-4 * t)
      + .015 * Math.sin(phase * 1943) * Math.exp(-7 * t)
      + .009 * Math.sin(phase * 3381) * Math.exp(-14 * t));
  }
}
function play(audio, synth, seconds, speed = 1) {
  try {
    let buffer = buffers.get(synth);
    if (!buffer) {
      buffer = audio.createBuffer(1, rate * seconds, rate);
      synth(buffer.getChannelData(0));
      buffers.set(synth, buffer);
    }
    const source = audio.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = speed;
    source.connect(audio.destination);
    startSource(source, audio.currentTime, undefined, winterSound);
  } catch {} // Web Audio 일부 기능이 막힌 환경에서도 이동은 계속된다.
}

// 대결과 같은 사용자 입력 기반 활성화. 매 프레임 resume을 시도하지 않는다.
let listening = false;
function gesture(e) {
  if (!e.repeat) unlockSound();
}
function listen(want) {
  if (listening === want || !globalThis.window?.addEventListener) return;
  listening = want;
  const method = want ? 'addEventListener' : 'removeEventListener';
  window[method]('keydown', gesture);
  window[method]('pointerup', gesture);
}

let audible = false, lit = false, nextWind = 0, cooldown = 0;
let contact, grounded, x, z;
export function winterSound(active, player, dt, light) {
  const audio = active && runningAudio();
  listen(!!active && !audio && soundOn());
  const ring = active && !lit && light >= 1;
  lit = light >= 1;
  if (!audio) {
    if (audible) stopSoundGroup(winterSound);
    audible = false;
    return;
  }
  if (ring) play(audio, bell, 1.6);
  if (!audible) {
    nextWind = 1.5;
    cooldown = 0;
  }
  nextWind -= dt;
  if (nextWind <= 0) {
    play(audio, wind, 3, .85 + Math.random() * .3);
    nextWind = 8 + Math.random() * 7;
  }

  // poseOne의 깡충 위상 0.5에서 발이 닿는다. 벽을 향해 제자리로 뛰면 생략.
  const phase = Math.floor(player.hop + .5);
  const moved = player.speed > .4 && (x !== player.x || z !== player.z);
  cooldown -= dt;
  if (audible && player.ground && cooldown <= 0 && (!grounded || (moved && phase !== contact))) {
    play(audio, crunch, .2, .88 + Math.random() * .24);
    cooldown = .18;
  }
  contact = phase;
  grounded = player.ground;
  x = player.x; z = player.z;
  audible = true;
}
