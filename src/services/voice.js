// The commentator: Hasan's own recorded voice. (The How to play video keeps
// its calm narrator, see narrate() below.) When a
// treasure is found the sparkle chime plays and his voice cheers. There is no
// browser speech and no other voice anywhere in the game.
import { getSetting } from './settings.js';
import { play, duck, preloadSfx, loadVoice, playVoice, playLine, stopLine } from './sound.js';

// Every line comes from Hasan's recording (src/assets/voice/). The text shown
// on screen and the clip spoken always come from the same pick.
const CHEERS = {
  find: ['Absolutely brilliant', 'Oh, what a find', 'That is magnificent', 'Simply wonderful', "Oh, that's amazing", 'Well spotted there', 'Oh, look at that', 'Spectacular stuff', 'Marvellous work', 'That is terrific', 'Beautiful digging', 'Oh, pure class', 'What a beauty', 'Simply outstanding', 'Struck gold', 'What a dig', "You're a natural", 'Sharp eyes', 'Brilliant logic', 'Smart move', 'Nailed it', 'Deep thinking', "That's the spot", 'Clever, very clever', 'Right on target', 'Gem of a move', 'Rock solid', 'Golden touch'],
  rare: ['That is unbelievable', 'Absolutely incredible', 'What a treasure', 'Sensational stuff', 'Pure treasure'],
  streak: ["You're on fire", 'Simply unstoppable', 'And another one', 'Keep digging'],
  almost: ['Just one more to go', 'Almost there now'],
  last: ['Absolutely phenomenal', 'A true champion', 'Top miner', 'You cracked it', 'Masterful', 'What a legend'],
};
export const CHEER_KINDS = Object.keys(CHEERS);
export const cheerList = (kind) => [...CHEERS[kind]];
const slug = (w) => w.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '');
export const clipOf = (kind, word) => `${kind}-${slug(word)}.mp3`;
const clipUrl = (file) => new URL(`../assets/voice/${file}`, import.meta.url).href;

// Each kind is a shuffled bag: no line repeats until all have been used.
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
  if (typeof window !== 'undefined') loadVoice(clipUrl(clipOf(kind, peek(kind))));
  return word;
}

const SFX_FILES = ['sfx-click', 'sfx-dig', 'sfx-find', 'sfx-find-big', 'sfx-wrong', 'sfx-heart', 'sfx-level', 'sfx-compass', 'sfx-map', 'sfx-stamp', 'sfx-blast', 'sfx-coin', 'sfx-reward', 'sfx-win', 'sfx-cart', 'sfx-rain'];
// After the first tap: decode the effects and the next line of each kind, so a
// cheer lands with no delay.
export function preloadVoice() {
  preloadSfx(SFX_FILES);
  for (const kind of CHEER_KINDS) loadVoice(clipUrl(clipOf(kind, peek(kind))));
}

// kind: 'find' | 'rare' | 'streak' | 'almost' | 'last'.
// Returns the line, so the screen can show exactly what is said.
export function commentate(kind, { chime = true, delay = chime ? 0.32 : 0 } = {}) {
  const word = draw(kind);
  if (chime) play(kind === 'find' || kind === 'streak' ? 'sting' : 'bigSting');
  duck(kind === 'find' ? 2.6 : 3.4);
  // The voice comes in as the chime peaks, so both are heard.
  if (getSetting('voice')) playVoice(clipUrl(clipOf(kind, word)), delay);
  return word;
}

// How to play keeps its calm narrator (Hasan 2026-12-08: "keep the previous
// voice"): recorded lines in src/assets/voice/tut-NN.mp3. Resolves when the
// line has been spoken, or after its reading time when the voice is off.
export function narrate(text, { clip = null } = {}) {
  const estimate = 900 + text.split(/\s+/).length * 330;
  if (!clip || !getSetting('voice') || typeof window === 'undefined') return new Promise((r) => setTimeout(r, estimate));
  const line = playLine(clipUrl(clip));
  // never hang if the clip can't play
  return Promise.race([line.done.then(() => new Promise((r) => setTimeout(r, 350))), new Promise((r) => setTimeout(r, estimate + 6000))]);
}
export function stopNarration() {
  stopLine();
}
