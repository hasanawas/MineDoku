// Sound effects and music. Small clicks and the music are synthesised with the
// Web Audio API; the bigger effects are recorded files in src/assets/sfx/
// (made with scripts/sfx, numpy synthesis, no licences needed). Browsers only allow sound after the
// player has tapped or pressed a key, so audio starts on the first interaction.
import { getSetting, onSettingChange } from './settings.js';

let ctx = null;
let master = null;
let musicBus = null;
let musicTimer = null;
let unlocked = false;

// Silent while the game is out of sight: tab hidden or minimised, and on a
// laptop/desktop also while another window has focus (Hasan 2026-12-09: sound
// kept playing on his laptop with the tab not open).
const desktop = () => matchMedia('(hover: hover) and (pointer: fine)').matches;
const away = () => document.hidden || (desktop() && !document.hasFocus());

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.55;
    master.connect(ctx.destination);
    musicBus = ctx.createGain();
    musicBus.gain.value = 0;
    musicBus.connect(master);
  }
  if (ctx.state === 'suspended' && !away()) ctx.resume();
  return ctx;
}

// One soft note: a sine with a touch of triangle, quick attack, gentle decay.
function note(freq, { at = 0, dur = 0.4, gain = 0.18, type = 'sine', bus = master } = {}) {
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime + at;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(bus);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

function noise({ at = 0, dur = 0.6, gain = 0.5, from = 1800, to = 120 } = {}) {
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime + at;
  const buffer = ac.createBuffer(1, Math.floor(ac.sampleRate * dur), ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 2);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(from, t);
  filter.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter).connect(g).connect(master);
  src.start(t);
}

// A short pitched knock, like tapping a stone tile.
function knock(from, to, dur, gain) {
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.02);
}


const N = { C4: 261.63, E4: 329.63, G4: 392, A4: 440, C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880, C6: 1046.5, E6: 1318.5 };

// Recorded effects in src/assets/sfx/, decoded once into Web Audio buffers so
// they play instantly and mix with the synthesised ones.
const SAMPLES = {};
function loadSample(name) {
  const ac = audio();
  if (!ac) return null;
  if (!SAMPLES[name]) {
    SAMPLES[name] = fetch(new URL(`../assets/sfx/${name}.mp3`, import.meta.url))
      .then((r) => r.arrayBuffer())
      .then((b) => new Promise((ok, no) => ac.decodeAudioData(b, ok, no)))
      .catch(() => null);
  }
  return SAMPLES[name];
}
function sample(name, gain = 0.8) {
  const p = loadSample(name);
  p?.then((buf) => {
    if (!buf) return;
    const src = ctx.createBufferSource();
    const g = ctx.createGain();
    g.gain.value = gain;
    src.buffer = buf;
    src.connect(g).connect(master);
    src.start();
  });
}
// The commentator's clips use the same decoded-buffer path, on their own gain,
// so a cheer plays reliably on phones even when it starts a moment after the tap.
const VOICES = {};
let voiceBus = null;
export function loadVoice(url) {
  const ac = audio();
  if (!ac) return null;
  if (!VOICES[url]) {
    VOICES[url] = fetch(url)
      .then((r) => r.arrayBuffer())
      .then((b) => new Promise((ok, no) => ac.decodeAudioData(b, ok, no)))
      .catch(() => null);
  }
  return VOICES[url];
}
export function playVoice(url, delay = 0) {
  const p = loadVoice(url);
  p?.then((buf) => {
    if (!buf) return;
    if (!voiceBus) {
      voiceBus = ctx.createGain();
      voiceBus.gain.value = 1;
      voiceBus.connect(ctx.destination);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(voiceBus);
    src.start(ctx.currentTime + delay);
  });
}

// The How to play narrator: plays one line and tells when it has finished.
// stop() cuts it off (closing the video, skipping a step).
let narration = null;
export function playLine(url) {
  stopLine();
  let src = null;
  let stopped = false;
  const done = new Promise((resolve) => {
    const p = loadVoice(url);
    if (!p) return resolve();
    p.then((buf) => {
      if (!buf || stopped) return resolve();
      if (!voiceBus) {
        voiceBus = ctx.createGain();
        voiceBus.gain.value = 1;
        voiceBus.connect(ctx.destination);
      }
      src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(voiceBus);
      src.onended = () => resolve();
      src.start();
    });
  });
  narration = {
    done,
    stop() {
      stopped = true;
      try {
        src?.stop();
      } catch {}
    },
  };
  return narration;
}
export function stopLine() {
  narration?.stop();
  narration = null;
}

// Decodes the given effects ahead of time (after the first tap).
export function preloadSfx(names) {
  if (unlocked) names.forEach(loadSample);
  else pendingPreload.push(...names);
}
const pendingPreload = [];

const SFX = {
  tap: () => sample('sfx-click', 0.5),
  // Ticking a cross: a crisp chalk click with a little wooden knock.
  // In a swipe over several boxes, every box gets its own click, each a
  // little higher (k = how many boxes in), like running a stick along a fence.
  cross: (k = 0) => {
    const up = Math.pow(2, Math.min(k, 12) / 24);
    noise({ dur: 0.035, gain: 0.28, from: 7000 * up, to: 2500 * up });
    knock(880 * up, 520 * up, 0.09, 0.16);
  },
  // Unticking: the same knock, lower and softer.
  untick: (k = 0) => {
    const up = Math.pow(2, Math.min(k, 12) / 24);
    noise({ dur: 0.025, gain: 0.12, from: 4000 * up, to: 1500 * up });
    knock(560 * up, 380 * up, 0.07, 0.1);
  },
  find: () => sample('sfx-dig', 0.8),
  rare: () => sample('sfx-dig', 0.9),
  wrong: () => {
    note(140, { dur: 0.25, gain: 0.22, type: 'triangle' });
    noise({ dur: 0.18, gain: 0.12, from: 600, to: 100 });
  },
  hint: () => sample('sfx-compass', 0.7),
  coin: () => sample('sfx-coin', 0.6),
  blast: () => sample('sfx-blast', 1),
  win: () => sample('sfx-win', 0.7),
  // Coins and gems pouring down in the victory treasure rain.
  rain: () => sample('sfx-rain', 0.75),
  // Behind the commentator: a bright rising sparkle with a warm chord.
  sting: () => sample('sfx-find', 0.85),
  // Level start: a deep drum hit, a cymbal shimmer and a rising chord.
  levelStart: () => sample('sfx-level', 0.85),
  bigSting: () => sample('sfx-find-big', 0.9),
  sad: () => sample('sfx-wrong', 0.85),
  // A cart rumbling along the rails, then braking.
  roll: () => sample('sfx-cart', 0.6),
  heartbreak: () => sample('sfx-heart', 0.75),
  // Old paper unrolling.
  paper: () => sample('sfx-map', 0.6),
  // An ink stamp thudding onto the map.
  stamp: () => sample('sfx-stamp', 0.7),
  // A lost heart: a glassy crack, crystal shards tinkling, then a whoosh as it flies off.
  heartfly: () => sample('sfx-heart', 0.75),
  // a warm little 'nice one' for a smart cross
  nice: () => [N.E5, N.A5].forEach((f, k) => note(f, { at: k * 0.09, dur: 0.32, gain: 0.07, type: 'triangle' })),
  reward: () => sample('sfx-reward', 0.6),
  // The pet canary: two or three quick, bright whistles that sweep up and down.
  chirp: () => {
    const ac = audio();
    if (!ac) return;
    const n = 2 + Math.floor(Math.random() * 2);
    for (let k = 0; k < n; k++) {
      const t = ac.currentTime + k * 0.11;
      const base = 2600 + Math.random() * 700;
      const osc = ac.createOscillator();
      const lfo = ac.createOscillator();
      const depth = ac.createGain();
      const g = ac.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base, t);
      osc.frequency.exponentialRampToValueAtTime(base * 1.45, t + 0.035);
      osc.frequency.exponentialRampToValueAtTime(base * 0.9, t + 0.08);
      lfo.frequency.value = 60; // a fast flutter, like a real bird's trill
      depth.gain.value = 180;
      lfo.connect(depth).connect(osc.frequency);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.09, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
      osc.connect(g).connect(master);
      osc.start(t);
      lfo.start(t);
      osc.stop(t + 0.1);
      lfo.stop(t + 0.1);
    }
  },
};

// Lowers the music for a moment so a cheer can be heard.
export function duck(seconds = 2.5) {
  if (!ctx || !musicTimer) return;
  const t = ctx.currentTime;
  musicBus.gain.cancelScheduledValues(t);
  musicBus.gain.setTargetAtTime(MUSIC_LEVEL * 0.3, t, 0.08);
  musicBus.gain.setTargetAtTime(MUSIC_LEVEL, t + seconds, 0.6);
}

export function play(name, arg) {
  if (!getSetting('sound') || !unlocked) return;
  SFX[name]?.(arg);
}

// ---- Music: "Crystal Caverns: Gem", a calm cave loop (Hasan's pick) ----
// By Tsorthan Grove, CC0 (see src/assets/music/CREDITS.md). It is decoded once
// and loops quietly under everything else.

const MUSIC_LEVEL = 0.4;
let musicSong = null;
let musicSrc = null;
function loadSong() {
  const ac = audio();
  if (!ac) return null;
  musicSong ||= fetch(new URL('../assets/music/crystal-cave.mp3', import.meta.url))
    .then((r) => r.arrayBuffer())
    .then((b) => new Promise((ok, no) => ac.decodeAudioData(b, ok, no)))
    .catch(() => null);
  return musicSong;
}

function startMusic() {
  const ac = audio();
  if (!ac || musicTimer) return;
  musicTimer = true; // playing (or about to)
  loadSong()?.then((buf) => {
    if (!buf || !musicTimer || musicSrc) return;
    musicSrc = ac.createBufferSource();
    musicSrc.buffer = buf;
    musicSrc.loop = true;
    musicSrc.connect(musicBus);
    musicBus.gain.cancelScheduledValues(ac.currentTime);
    musicBus.gain.setValueAtTime(0, ac.currentTime);
    musicBus.gain.setTargetAtTime(MUSIC_LEVEL, ac.currentTime, 0.6);
    musicSrc.start();
  });
}

function stopMusic() {
  if (!musicTimer) return;
  musicTimer = null;
  if (!ctx) return;
  musicBus.gain.setTargetAtTime(0, ctx.currentTime, 0.3);
  const src = musicSrc;
  musicSrc = null;
  if (src) setTimeout(() => src.stop(), 1500);
}

// Pauses the music while the app is in the background.
document.addEventListener('visibilitychange', () => {
  if (!ctx || !musicSrc) return;
  musicBus.gain.setTargetAtTime(document.hidden ? 0 : MUSIC_LEVEL, ctx.currentTime, 0.2);
});

// Music plays only on the landing page (the mine rail), never during a level
// (Hasan 2026-12-08). The app says which screen is showing.
let musicHere = true;
export function setMusicScene(on) {
  musicHere = !!on;
  syncMusic();
}

function syncMusic() {
  if (unlocked && musicHere && getSetting('music')) startMusic();
  else stopMusic();
}

onSettingChange((key) => {
  if (key === 'music') syncMusic();
  if (key === 'sound' || key === 'music') audio();
});

// Call once at start-up: audio begins on the player's first tap or key press.
// Phones only count a finished touch (touchend / pointerup / click) as a real
// tap, not the moment the finger lands (pointerdown), so every one of them is
// listened to, and each tap resumes the sound until it is really running.
// iOS also needs a sound started inside the tap, so a silent blip is played.
export function initSound() {
  const GESTURES = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'];
  let blipped = false;
  const unlock = () => {
    const ac = audio();
    if (ac && !blipped) {
      try {
        const src = ac.createBufferSource();
        src.buffer = ac.createBuffer(1, 1, 22050);
        src.connect(ac.destination);
        src.start(0);
        blipped = true;
      } catch {}
    }
    if (!unlocked) {
      unlocked = true;
      pendingPreload.splice(0).forEach(loadSample);
    }
    syncMusic();
    if (ac?.state === 'running') GESTURES.forEach((g) => window.removeEventListener(g, unlock, true));
  };
  GESTURES.forEach((g) => window.addEventListener(g, unlock, true));
  const sync = () => {
    if (!ctx) return;
    if (away()) ctx.suspend();
    else {
      ctx.resume();
      // if the phone refuses to resume without a tap, the next tap does it
      if (ctx.state !== 'running') GESTURES.forEach((g) => window.addEventListener(g, unlock, true));
    }
  };
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('blur', sync);
  window.addEventListener('focus', sync);
  window.addEventListener('pagehide', () => ctx?.suspend());
}
