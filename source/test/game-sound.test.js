import test from 'node:test';
import assert from 'node:assert/strict';

async function setup(t, name) {
  const notes = [], prefs = new Map();
  class Context {
    state = 'running'; currentTime = 10;
    createGain() {
      return {gain:{setValueAtTime(){}, exponentialRampToValueAtTime(){}}, connect(){}};
    }
    createOscillator() {
      return {frequency:{}, connect:g=>g, start(at){this.at=at;notes.push(this);},
        stop(at){this.until=at;}, disconnect(){this.off=true;}};
    }
  }
  globalThis.AudioContext = Context;
  globalThis.document = new EventTarget();
  globalThis.window = new EventTarget();
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>prefs.get(k),setItem:(k,v)=>prefs.set(k,v)}});
  t.after(() => {
    delete globalThis.AudioContext; delete globalThis.document; delete globalThis.window; delete globalThis.localStorage;
  });
  return {notes, prefs, Context, ...await import(`../src/game-sound.js?${name}`)};
}

test('preparing a match is silent and feedback patterns are distinct', async t => {
  const {unlockSound,cue,notes}=await setup(t,'patterns');
  unlockSound(); assert.equal(notes.length,0);
  const patterns=new Set();
  for (const event of ['start','select','turn','move','hit','miss','win','lose','draw']) {
    cue(event);
    assert.ok(notes.length && notes.every(n=>n.until>n.at && n.until<11));
    patterns.add(notes.splice(0).map(n=>n.frequency.value).join());
  }
  assert.equal(patterns.size,9);
});
test('mute cancels scheduled notes, persists on another page and applies to bell tones', async t => {
  const {cue,toggleSound,notes,sound}=await setup(t,'mute');
  cue('win'); toggleSound(); sound(988); cue('turn');
  assert.equal(notes.length,4); assert.ok(notes.every(n=>n.off));
  const other=await import('../src/game-sound.js?other');
  assert.equal(other.soundOn(),false); other.toggleSound(); other.cue('select');
  assert.equal(notes.length,5);
});
test('background tabs drop sounds and exiting before resume cancels pending cues', async t => {
  const {cue,stopSounds,notes,Context}=await setup(t,'exit');
  globalThis.AudioContext=class extends Context {
    state='suspended';
    async resume(){await Promise.resolve();this.state='running';}
  };
  cue('start'); stopSounds(); await new Promise(resolve=>setImmediate(resolve));
  assert.equal(notes.length,0);
  cue('win'); document.hidden=true; document.dispatchEvent(new Event('visibilitychange'));
  cue('miss'); assert.equal(notes.length,4); assert.ok(notes.every(n=>n.off));
});
test('gameplay tolerates unavailable audio and blocked browser storage', async t => {
  const {cue,toggleSound,soundOn}=await setup(t,'blocked');
  delete globalThis.AudioContext; delete globalThis.localStorage;
  cue('start'); toggleSound(); assert.equal(soundOn(),false); toggleSound();
  globalThis.AudioContext=class { constructor(){ throw Error('denied'); } };
  cue('hit');
});
