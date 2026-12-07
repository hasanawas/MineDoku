// Sound effects and music, synthesised with the Web Audio API so there are no
// audio files to license or download. Browsers only allow sound after the
// player has tapped or pressed a key, so audio starts on the first interaction.
import { getSetting, onSettingChange } from './settings.js';

let ctx = null;
let master = null;
let musicBus = null;
let musicTimer = null;
let unlocked = false;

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
  if (ctx.state === 'suspended') ctx.resume();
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

// A magical sparkle: fast rising bell notes over a soft major chord.
function sparkle({ big = false } = {}) {
  const run = big ? [N.C5, N.E5, N.G5, N.C6, N.E6, 1567.98, 2093] : [N.G5, N.C6, N.E6, 2093];
  run.forEach((f, k) => {
    note(f, { at: k * 0.045, dur: 0.5, gain: 0.07 });
    note(f * 2, { at: k * 0.045, dur: 0.25, gain: 0.015 });
  });
  const chord = big ? [N.C4, N.E4, N.G4, N.C5] : [N.C4, N.G4, N.E5];
  chord.forEach((f) => note(f, { at: 0.02, dur: big ? 1.6 : 1.1, gain: 0.045, type: 'triangle' }));
  noise({ at: 0.05, dur: big ? 0.9 : 0.6, gain: 0.05, from: 9000, to: 5000 });
}

// A sad trombone: four falling notes with a wobble on the last.
function sadTrombone(at = 0) {
  const ac = audio();
  if (!ac) return;
  const notes = [311.13, 293.66, 277.18, 261.63];
  notes.forEach((freq, k) => {
    const t = ac.currentTime + at + k * 0.32;
    const len = k === 3 ? 0.9 : 0.3;
    const o = ac.createOscillator();
    const f = ac.createBiquadFilter();
    const g = ac.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(freq / 2, t);
    if (k === 3) {
      const vib = ac.createOscillator();
      const vg = ac.createGain();
      vib.frequency.value = 6;
      vg.gain.value = 4;
      vib.connect(vg).connect(o.frequency);
      vib.start(t + 0.15);
      vib.stop(t + len);
      o.frequency.linearRampToValueAtTime(freq / 2 - 8, t + len);
    }
    f.type = 'lowpass';
    f.frequency.value = 900;
    f.Q.value = 2;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.14, t + 0.04);
    g.gain.setValueAtTime(0.12, t + len - 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(f).connect(g).connect(master);
    o.start(t);
    o.stop(t + len + 0.05);
  });
}

const N = { C4: 261.63, E4: 329.63, G4: 392, A4: 440, C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880, C6: 1046.5, E6: 1318.5 };

const SFX = {
  tap: () => note(N.A5, { dur: 0.06, gain: 0.05, type: 'triangle' }),
  // Ticking a cross: a crisp chalk click with a little wooden knock.
  cross: () => {
    noise({ dur: 0.035, gain: 0.28, from: 7000, to: 2500 });
    knock(880, 520, 0.09, 0.16);
  },
  // Unticking: the same knock, lower and softer.
  untick: () => {
    noise({ dur: 0.025, gain: 0.12, from: 4000, to: 1500 });
    knock(560, 380, 0.07, 0.1);
  },
  find: () => {
    note(N.E5, { dur: 0.35, gain: 0.14 });
    note(N.A5, { at: 0.07, dur: 0.45, gain: 0.12 });
    note(N.E6, { at: 0.14, dur: 0.6, gain: 0.07 });
  },
  rare: () => [N.C5, N.E5, N.G5, N.C6, N.E6].forEach((f, k) => note(f, { at: k * 0.06, dur: 0.7, gain: 0.1 })),
  wrong: () => {
    note(140, { dur: 0.25, gain: 0.22, type: 'triangle' });
    noise({ dur: 0.18, gain: 0.12, from: 600, to: 100 });
  },
  hint: () => [N.G4, N.D5].forEach((f, k) => note(f, { at: k * 0.08, dur: 0.4, gain: 0.08 })),
  coin: () => [N.E6, N.A5].forEach((f, k) => note(f * 1.5, { at: k * 0.05, dur: 0.18, gain: 0.06, type: 'triangle' })),
  blast: () => {
    note(55, { dur: 0.8, gain: 0.5 });
    noise({ dur: 0.9, gain: 0.6, from: 2400, to: 80 });
  },
  win: () => [N.C5, N.E5, N.G5, N.C6].forEach((f, k) => note(f, { at: k * 0.11, dur: 0.6, gain: 0.11 })),
  // Behind the commentator: a bright rising sparkle with a warm chord.
  sting: () => sparkle(),
  // Level start: a deep drum hit, a cymbal shimmer and a rising chord.
  levelStart: () => {
    note(55, { dur: 0.7, gain: 0.5 });
    note(82, { at: 0.02, dur: 0.4, gain: 0.25, type: 'triangle' });
    noise({ dur: 1.1, gain: 0.12, from: 9000, to: 3000 });
    [N.C4, N.G4, N.C5, N.E5, N.G5].forEach((f, k) => note(f, { at: 0.12 + k * 0.07, dur: 0.9, gain: 0.07 }));
  },
  bigSting: () => sparkle({ big: true }),
  sad: () => sadTrombone(0.15),
  // A cart rumbling along the rails, then braking.
  roll: () => {
    noise({ at: 0.3, dur: 3.2, gain: 0.18, from: 380, to: 140 });
    [0.6, 1.1, 1.55, 1.95, 2.3, 2.6].forEach((at) => note(70, { at, dur: 0.09, gain: 0.12, type: 'triangle' })); // rail joints
    note(1900, { at: 2.9, dur: 0.5, gain: 0.025, type: 'sawtooth' }); // brake squeal
  },
  heartbreak: () => {
    noise({ dur: 0.12, gain: 0.25, from: 4000, to: 800 }); // the crack
    note(220, { at: 0.02, dur: 0.25, gain: 0.12, type: 'triangle' });
  },
  // Old paper unrolling.
  paper: () => {
    [0, 0.07, 0.15, 0.22].forEach((at, k) => noise({ at, dur: 0.09, gain: 0.09 - k * 0.012, from: 5200, to: 2400 }));
  },
  // An ink stamp thudding onto the map.
  stamp: () => {
    note(110, { dur: 0.18, gain: 0.22, type: 'triangle' });
    noise({ dur: 0.07, gain: 0.18, from: 1800, to: 300 });
  },
  // A lost heart: a glassy crack, crystal shards tinkling, then a whoosh as it flies off.
  heartfly: () => {
    noise({ dur: 0.08, gain: 0.3, from: 6000, to: 1500 });
    [2637, 3136, 2349, 3520, 2093].forEach((f, k) => note(f, { at: 0.03 + k * 0.045, dur: 0.22, gain: 0.035, type: 'triangle' }));
    note(330, { at: 0.02, dur: 0.35, gain: 0.1, type: 'triangle' });
    note(247, { at: 0.12, dur: 0.45, gain: 0.08, type: 'triangle' });
    noise({ at: 0.22, dur: 0.55, gain: 0.14, from: 500, to: 3200 });
  },
  // a warm little 'nice one' for a smart cross
  nice: () => [N.E5, N.A5].forEach((f, k) => note(f, { at: k * 0.09, dur: 0.32, gain: 0.07, type: 'triangle' })),
  reward: () => [N.G5, N.C6, N.E6].forEach((f, k) => note(f, { at: k * 0.08, dur: 0.35, gain: 0.07, type: 'triangle' })),
};

// Lowers the music for a moment so a cheer can be heard.
export function duck(seconds = 2.5) {
  if (!ctx || !musicTimer) return;
  const t = ctx.currentTime;
  musicBus.gain.cancelScheduledValues(t);
  musicBus.gain.setTargetAtTime(0.25, t, 0.08);
  musicBus.gain.setTargetAtTime(1, t + seconds, 0.6);
}

export function play(name) {
  if (!getSetting('sound') || !unlocked) return;
  SFX[name]?.();
}

// ---- Music: a slow, quiet loop of soft chords and a few bell notes ----

const CHORDS = [
  [N.C4, N.E4, N.G4],
  [N.A4 / 2, N.C4, N.E4],
  [174.61, N.A4 / 2 * 1.2, N.C4],
  [196, 246.94, 293.66],
];
const BELLS = [N.E5, N.G5, N.A5, N.C6, N.D5];

function musicBar(bar) {
  const chord = CHORDS[bar % CHORDS.length];
  chord.forEach((f) => note(f, { dur: 3.6, gain: 0.05, bus: musicBus }));
  [0.0, 1.0, 2.0, 2.5].forEach((at, k) => {
    if ((bar + k) % 3 === 0) return;
    note(BELLS[(bar * 3 + k) % BELLS.length], { at, dur: 1.4, gain: 0.025, bus: musicBus });
  });
}

function startMusic() {
  const ac = audio();
  if (!ac || musicTimer) return;
  musicBus.gain.cancelScheduledValues(ac.currentTime);
  musicBus.gain.setTargetAtTime(1, ac.currentTime, 1.2);
  let bar = 0;
  musicBar(bar++);
  musicTimer = setInterval(() => {
    if (document.hidden) return;
    musicBar(bar++);
  }, 3200);
}

function stopMusic() {
  if (!musicTimer) return;
  clearInterval(musicTimer);
  musicTimer = null;
  if (ctx) musicBus.gain.setTargetAtTime(0, ctx.currentTime, 0.3);
}

function syncMusic() {
  if (unlocked && getSetting('music')) startMusic();
  else stopMusic();
}

onSettingChange((key) => {
  if (key === 'music') syncMusic();
  if (key === 'sound' || key === 'music') audio();
});

// Call once at start-up: audio begins on the player's first tap or key press.
export function initSound() {
  const unlock = () => {
    unlocked = true;
    audio();
    syncMusic();
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
  };
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend();
    else ctx.resume();
  });
}
