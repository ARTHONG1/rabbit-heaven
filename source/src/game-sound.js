// A gesture may unlock audio silently before gameplay.
const key = 'ace.gameSound';
let enabled = true, audio, generation = 0;
const playing = new Map();
function readSetting() {
  try { enabled = localStorage.getItem(key) !== 'off'; } catch {}
  if (!enabled) stopSounds();
}
readSetting();
export const soundOn = () => enabled;
export function toggleSound() {
  enabled = !enabled;
  try { localStorage.setItem(key, enabled ? 'on' : 'off'); } catch {}
  if (enabled) unlockSound(); else stopSounds();
}
export function stopSounds() {
  generation++;
  stopSoundGroup();
}
// A scene can leave without cancelling game cues or a pending unlock.
export function stopSoundGroup(group) {
  for (const [source, owner] of playing) {
    if (group !== undefined && owner !== group) continue;
    playing.delete(source);
    try { source.disconnect(); source.stop(); } catch {}
  }
}
export function startSource(source, at, until, group) {
  source.onended = () => playing.delete(source);
  source.start(at);
  if (until !== undefined) source.stop(until);
  playing.set(source, group);
}
// Frame-driven effects can use an unlocked context but must never resume it.
export function runningAudio() {
  if (enabled && audio?.state === 'running' && !globalThis.document?.hidden) return audio;
}
if (globalThis.window?.addEventListener) {
  window.addEventListener('pagehide', stopSounds);
  window.addEventListener('pageshow', e => { if (e.persisted) readSetting(); });
  window.addEventListener('storage', e => { if (e.key === key) readSetting(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopSounds(); });
}
export function unlockSound() {
  if (!enabled || globalThis.document?.hidden) return;
  try {
    const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Context) return;
    if (!audio || audio.state === 'closed') audio = new Context();
    if (audio.state !== 'running') return audio.resume().catch(() => {});
  } catch {} // Audio is optional, including in restricted school browsers.
}
export function sound(hz, duration = .12, delay = 0, volume = .055) {
  if (!enabled || globalThis.document?.hidden) return;
  const ready = unlockSound();
  const play = () => {
    if (audio?.state !== 'running') return;
    try {
      const source = audio.createOscillator(), gain = audio.createGain();
      const t = audio.currentTime + delay;
      source.frequency.value = hz;
      gain.gain.setValueAtTime(.0001, t);
      gain.gain.exponentialRampToValueAtTime(volume, t + .006);
      gain.gain.exponentialRampToValueAtTime(.0001, t + duration);
      source.connect(gain).connect(audio.destination);
      startSource(source, t, t + duration + .02);
    } catch {}
  };
  if (!ready) return play();
  // Never replay stale notes after a blocked resume, mute, exit or backgrounding.
  const id = generation, at = performance.now();
  ready.then(() => { if (generation === id && performance.now() - at < 150) play(); });
}
const cues = {
  start: [[392,523,784], .19, .085],
  move: [[330], .11], select: [[587], .075],
  turn: [[659,880], .21, .12],
  hit: [[784,1047], .26, .075], miss: [[294,196], .23, .095],
  draw: [[440,440], .17, .14],
  win: [[523,659,784,1047], .36, .115], lose: [[392,330,262], .32, .14]
};
export function cue(name) {
  const [notes, duration, step = 0] = cues[name];
  notes.forEach((hz,i) => sound(hz, duration, i * step, name === 'select' ? .035 : .06));
}
