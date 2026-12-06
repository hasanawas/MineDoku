// The commentator. When a treasure is found, a crowd roars and a voice calls
// it like a last-minute winner. Uses recorded clips in src/assets/voice/,
// falling back to the browser's built-in speech.
//
// For a real commentator's voice, drop recordings into src/assets/voice/ and
// list them in CLIPS below (for example 'what-a-find.mp3'). Recorded clips are
// used instead of the browser voice whenever they are listed.
import { getSetting } from './settings.js';
import { play, duck } from './sound.js';

// Recorded with Kokoro (Apache-2.0), voice am_michael, sped up and pushed
// for a match-winning-moment energy. Lines are in docs/commentary-script.md.
const range = (kind, n) => Array.from({ length: n }, (_, i) => `${kind}-${String(i + 1).padStart(2, '0')}.mp3`);
const CLIPS = {
  find: range('find', 10),
  rare: range('rare', 3),
  last: range('last', 3),
  miss: range('miss', 4),
};

// Clips are fetched once and reused, so a shout lands with no delay.
const cache = new Map();
function clipAudio(file) {
  let a = cache.get(file);
  if (!a) {
    a = new Audio(new URL(`../assets/voice/${file}`, import.meta.url));
    a.preload = 'auto';
    cache.set(file, a);
  }
  return a;
}
export function preloadVoice() {
  if (typeof Audio === 'undefined') return;
  for (const list of Object.values(CLIPS)) list.forEach(clipAudio);
}

const LINES = {
  find: [
    'Oh, what a find!',
    'Impressive! Absolutely impressive!',
    'Fantastic! Just fantastic!',
    'Get in there!',
    'Oh, that is magnificent!',
    'Unbelievable!',
    'What a moment!',
    'Brilliant! Simply brilliant!',
    'Right on the money!',
    'Oh, you beauty!',
  ],
  rare: ['Oh, my word! A {item}! What a moment!', 'Unbelievable! A {item}! Unbelievable!', 'Oh, would you look at that! A {item}!'],
  last: ['And that is the winner! The mine is cleared!', 'Oh, what a finish! That is the last one!', 'Game, set and match! Mine cleared!'],
  miss: ['Oh no! So close!', 'Ooh, that is unlucky!', 'Oh, that hurts!', 'Not this time!'],
};

const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
let voice = null;
const counters = {};

// Prefer a lively English voice when the device has one.
const PREFERRED = [/Google UK English Male/i, /Daniel/i, /Arthur/i, /Guy|Ryan|Christopher/i, /Natural/i, /Google US English/i, /Alex/i];

function pickVoice() {
  if (!synth) return null;
  const voices = synth.getVoices().filter((v) => /^en/i.test(v.lang));
  if (!voices.length) return null;
  for (const re of PREFERRED) {
    const v = voices.find((x) => re.test(x.name));
    if (v) return v;
  }
  return voices.find((v) => v.default) || voices[0];
}

if (synth) {
  voice = pickVoice();
  synth.addEventListener?.('voiceschanged', () => (voice = pickVoice()));
}

function nextOf(list, key) {
  counters[key] = ((counters[key] ?? Math.floor(Math.random() * list.length)) + 1) % list.length;
  return list[counters[key]];
}

export function speak(text, { pitch = 1.12, rate = 1.14, delay = 0 } = {}) {
  if (!synth || !getSetting('voice')) return;
  setTimeout(() => {
    try {
      synth.cancel();
      // Shouted words come out better in capitals on some voices.
      const u = new SpeechSynthesisUtterance(text);
      if (voice) u.voice = voice;
      u.lang = voice?.lang || 'en-GB';
      u.pitch = pitch;
      u.rate = rate;
      u.volume = 1;
      synth.speak(u);
    } catch {}
  }, delay);
}

function playClip(kind) {
  const list = CLIPS[kind];
  if (!list?.length) return false;
  const file = nextOf(list, `clip-${kind}`);
  const audio = clipAudio(file);
  audio.currentTime = 0;
  audio.volume = 1;
  audio.play().catch(() => {});
  return true;
}

// kind: 'find' | 'rare' | 'last' | 'miss'
export function commentate(kind, { item = '' } = {}) {
  const loud = kind !== 'miss';
  if (loud) {
    play(kind === 'find' ? 'crowd' : 'bigCrowd');
    duck(kind === 'find' ? 2.4 : 3.4);
  }
  if (!getSetting('voice')) return;
  if (playClip(kind)) return;
  const line = nextOf(LINES[kind], kind).replace('{item}', item.toLowerCase());
  speak(line, kind === 'miss' ? { pitch: 0.95, rate: 1, delay: 450 } : { pitch: 1.15, rate: 1.16, delay: 120 });
}

// A calm narrator for the walkthrough. Resolves when the line has been read,
// or after a reading-time estimate when speech is off or unavailable.
export function narrate(text, { enabled = true, clip = null } = {}) {
  const estimate = 900 + text.split(/\s+/).length * 330;
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(finish, estimate + (enabled ? 4000 : 0));
    if (!enabled) return;
    // A recorded line, when there is one: calm voice, same speaker as the cheers.
    if (clip && typeof Audio !== 'undefined') {
      stopNarration();
      const a = clipAudio(clip);
      narrating = a;
      a.currentTime = 0;
      a.onended = () => setTimeout(finish, 350);
      a.onerror = () => speakLine();
      a.play().catch(() => speakLine());
      return;
    }
    speakLine();
    function speakLine() {
      if (!synth) return;
      try {
        synth.cancel();
        const u = new SpeechSynthesisUtterance(text);
        if (voice) u.voice = voice;
        u.lang = voice?.lang || 'en-GB';
        u.pitch = 1;
        u.rate = 0.98;
        u.onend = () => setTimeout(finish, 350);
        u.onerror = () => setTimeout(finish, estimate);
        synth.speak(u);
      } catch {}
    }
  });
}

let narrating = null;

export function stopNarration() {
  try {
    synth?.cancel();
  } catch {}
  if (narrating) {
    narrating.onended = null;
    narrating.pause();
    narrating = null;
  }
}
