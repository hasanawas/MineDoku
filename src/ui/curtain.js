// Screen changes: a quick, simple fade through the dark mine with a small gem
// glint in the middle. The next screen is swapped in while it is covered, so
// tearing down the 3D mine and building the board never shows. Only opacity
// and transform animate, so it stays smooth on phones.

let el = null;
let covered = false;
const done = (anims) => Promise.all(anims.map((a) => a.finished.catch(() => {})));
export const curtainCovered = () => covered;

const GEM = `<svg viewBox="-24 -24 48 48" aria-hidden="true"><defs><linearGradient id="trgd" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f2fdff"/><stop offset=".5" stop-color="#7fd6ff"/><stop offset="1" stop-color="#2a7fd0"/></linearGradient></defs><path d="M-20,-8 L-12,-18 L12,-18 L20,-8 L0,18Z" fill="url(#trgd)" stroke="#0d3e6a" stroke-width="2.2" stroke-linejoin="round"/><path d="M-20,-8 L20,-8 M-12,-18 L-6,-8 L0,18 L6,-8 L12,-18 M-6,-8 L0,-18 L6,-8" fill="none" stroke="#0d3e6a" stroke-width="1.2" opacity=".7"/><path d="M-13,-15 L-8,-15 L-12,-9Z" fill="#fff"/></svg>`;

// Covers the screen.
export async function cover() {
  el?.remove();
  el = document.createElement('div');
  el.className = 'curtain';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `<i class="tr-gem">${GEM}</i>`;
  document.body.appendChild(el);
  covered = true;
  const gem = el.firstElementChild;
  await done([
    el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: 'ease-out', fill: 'both' }),
    gem.animate(
      [
        { transform: 'translate(-50%, -50%) scale(0.4) rotate(-20deg)', opacity: 0 },
        { transform: 'translate(-50%, -50%) scale(1.12) rotate(4deg)', opacity: 1, offset: 0.7 },
        { transform: 'translate(-50%, -50%) scale(1) rotate(0deg)', opacity: 1 },
      ],
      { duration: 320, delay: 60, easing: 'ease-out', fill: 'both' },
    ),
  ]);
}

// Uncovers what's behind.
export async function reveal() {
  if (!el) return;
  const mine = el;
  covered = false;
  mine.querySelector('.curtain-note')?.remove();
  const gem = mine.querySelector('.tr-gem');
  await done([
    gem.animate(
      [
        { transform: 'translate(-50%, -50%) scale(1)', opacity: 1 },
        { transform: 'translate(-50%, -50%) scale(1.5)', opacity: 0 },
      ],
      { duration: 220, easing: 'ease-in', fill: 'both' },
    ),
    mine.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, delay: 60, easing: 'ease-in-out', fill: 'both' }),
  ]);
  mine.remove();
  if (el === mine) el = null;
}

// Covers, swaps the screen, then uncovers. `ready` may be a promise (for
// example the next mine being built); the cover starts at once anyway.
export async function transition(update, ready = Promise.resolve()) {
  const shown = cover();
  const [, value] = await Promise.all([shown, ready]);
  await update(value);
  // Let the new screen paint once before it's uncovered.
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  reveal();
  return value;
}

// A short note in the middle of the cover, for when the next screen takes a moment.
export function curtainNote(text) {
  if (!el || !covered) return;
  let note = el.querySelector('.curtain-note');
  if (!note) {
    note = document.createElement('p');
    note.className = 'curtain-note';
    el.appendChild(note);
  }
  note.textContent = text;
}
