// The commentator. When a treasure is found, a sparkle plays and a voice calls
// it like a last-minute winner. Uses recorded clips in src/assets/voice/,
// falling back to the browser's built-in speech.
//
// For a real commentator's voice, drop recordings into src/assets/voice/ and
// list them in CLIPS below (for example 'what-a-find.mp3'). Recorded clips are
// used instead of the browser voice whenever they are listed.
import { getSetting } from './settings.js';
import { play, duck, preloadSfx } from './sound.js';

// Cheers in Hasan's commentator voice (his Higgsfield recordings). The text
// shown on screen and the clip spoken always come from the same pick.
const CHEERS = {
  find: ['Fantastic', 'Superb', 'Absolutely brilliant', 'Oh, what a find', 'That is magnificent', 'Simply wonderful', "Oh, that's amazing", 'Well spotted there', 'Oh, look at that', 'Spectacular stuff', 'Marvellous work', 'That is terrific', 'Beautiful digging', 'Oh, pure class', 'What a beauty', 'Simply outstanding', 'Struck gold', 'What a dig', "You're a natural", 'Sharp eyes', 'Brilliant logic', 'Smart move', 'Nailed it', 'Deep thinking', "That's the spot", 'Clever, very clever', 'Right on target', 'Gem of a move', 'Rock solid', 'Golden touch'],
  rare: ['That is unbelievable', 'Absolutely incredible', 'What a treasure', 'Sensational stuff', 'Pure treasure'],
  streak: ["You're on fire", 'Simply unstoppable', 'And another one', 'Keep digging'],
  almost: ['Just one more to go', 'Almost there now'],
  last: ['Oh, that is absolutely fantastic', 'What a way to finish', 'Absolutely phenomenal', 'A true champion', 'Top miner', 'You cracked it', 'Masterful', 'What a legend'],
};
const slug = (w) => w.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '');
const clipOf = (kind, word) => `${kind}-${slug(word)}.mp3`;
const MISS_CLIPS = ['miss-01.mp3', 'miss-02.mp3', 'miss-03.mp3', 'miss-04.mp3'];
const MISS_LINES = ['Oh no! So close!', 'Ooh, that is unlucky!', 'Oh, that hurts!', 'Not this time!'];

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
// Warms up the next word of each kind, so a shout lands with no delay
// without downloading every clip up front.
export function preloadVoice() {
  preloadSfx(['sfx-click', 'sfx-dig', 'sfx-find', 'sfx-find-big', 'sfx-wrong', 'sfx-heart', 'sfx-level', 'sfx-compass', 'sfx-map', 'sfx-stamp', 'sfx-blast', 'sfx-coin', 'sfx-reward', 'sfx-win', 'sfx-cart']);
  if (typeof Audio === 'undefined') return;
  for (const kind of Object.keys(CHEERS)) clipAudio(clipOf(kind, peek(kind)));
}


const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
let voice = null;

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

// Each kind is a shuffled bag: no word repeats until all have been used.
const bags = {};
function bag(kind) {
  if (!bags[kind]?.length) {
    const list = [...CHEERS[kind]];
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    bags[kind] = list;
  }
  return bags[kind];
}
const peek = (kind) => bag(kind)[bag(kind).length - 1];
function draw(kind) {
  const word = bag(kind).pop();
  if (typeof Audio !== 'undefined') clipAudio(clipOf(kind, peek(kind)));
  return word;
}
let missIndex = Math.floor(Math.random() * MISS_CLIPS.length);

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

function playClip(file) {
  const audio = clipAudio(file);
  audio.currentTime = 0;
  audio.volume = 1;
  audio.play().catch(() => {});
}

// kind: 'find' | 'rare' | 'streak' | 'almost' | 'last' | 'miss'.
// Returns the word, so the screen can show exactly what is said.
export function commentate(kind) {
  if (kind === 'miss') {
    missIndex = (missIndex + 1) % MISS_CLIPS.length;
    if (getSetting('voice')) playClip(MISS_CLIPS[missIndex]);
    return MISS_LINES[missIndex];
  }
  const word = draw(kind);
  play(kind === 'find' || kind === 'streak' ? 'sting' : 'bigSting');
  duck(kind === 'find' ? 2.6 : 3.4);
  // The voice comes in as the chime peaks, so both are heard.
  if (getSetting('voice')) setTimeout(() => playClip(clipOf(kind, word)), 320);
  return word;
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
