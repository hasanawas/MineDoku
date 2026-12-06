// Spoken cheers ("Impressive!", "Fantastic!") using the browser's built-in
// speech synthesis, so there are no audio files and nothing to pay for.
import { getSetting } from './settings.js';

const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
let voice = null;

// Prefer a natural-sounding English voice when the device has one.
const PREFERRED = [/Google UK English Male/i, /Google US English/i, /Daniel/i, /Samantha/i, /Aria|Jenny|Guy/i, /Natural/i];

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

export function speak(text, { pitch = 1.08, rate = 1.02 } = {}) {
  if (!synth || !getSetting('voice')) return;
  try {
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    if (voice) u.voice = voice;
    u.lang = voice?.lang || 'en-GB';
    u.pitch = pitch;
    u.rate = rate;
    u.volume = 1;
    synth.speak(u);
  } catch {}
}
