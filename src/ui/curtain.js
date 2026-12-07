// Screen changes: a wave of pastel mine tiles sweeps across and covers the
// screen, the next screen is swapped in behind it, then the wave carries on
// and uncovers it. Everything heavy (tearing down the 3D mine, building the
// board) happens while the screen is covered, so nobody sees a hitch.
// Only transform and opacity animate, so it stays smooth even while the page
// is busy.

const COLOURS = ['#8fc8f0', '#86d9a0', '#f6a77a', '#b9a3f0', '#f4d58a', '#f19cb4'];
const IN_MS = 300;
const OUT_MS = 300;
const SPREAD_MS = 240;

let el = null;
let tiles = [];
let covered = false;

function build() {
  el?.remove();
  el = document.createElement('div');
  el.className = 'curtain';
  el.setAttribute('aria-hidden', 'true');
  const w = innerWidth;
  const h = innerHeight;
  const cell = Math.ceil(Math.max(w, h) / 11);
  const cols = Math.ceil(w / cell) + 1;
  const rows = Math.ceil(h / cell) + 1;
  const ox = (w - cols * cell) / 2;
  const oy = (h - rows * cell) / 2;
  const span = cols + rows - 2 || 1;
  tiles = [];
  const frag = document.createDocumentFragment();
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const t = document.createElement('span');
      t.className = 'curtain-tile';
      t.style.cssText = `left:${ox + x * cell}px;top:${oy + y * cell}px;width:${cell}px;height:${cell}px;--c:${COLOURS[(x * 7 + y * 3 + ((x * y) % 4)) % COLOURS.length]}`;
      // The wave runs corner to corner, top left first.
      t.dataset.k = ((x + y) / span).toFixed(3);
      frag.appendChild(t);
      tiles.push(t);
    }
  }
  el.appendChild(frag);
  const back = document.createElement('i');
  back.className = 'curtain-back';
  el.prepend(back);
  document.body.appendChild(el);
  return back;
}

const done = (anims) => Promise.all(anims.map((a) => a.finished.catch(() => {})));

export function curtainCovered() {
  return covered;
}

// Sweeps the tiles in until the screen is covered.
export async function cover() {
  const back = build();
  covered = true;
  const anims = tiles.map((t) =>
    t.animate(
      [
        { transform: 'scale(0) rotate(-35deg)', opacity: 0.4 },
        { transform: 'scale(1.12) rotate(4deg)', opacity: 1, offset: 0.7 },
        { transform: 'scale(1.04) rotate(0deg)', opacity: 1 },
      ],
      { duration: IN_MS, delay: +t.dataset.k * SPREAD_MS, easing: 'cubic-bezier(0.3, 0.7, 0.4, 1)', fill: 'both' },
    ),
  );
  anims.push(back.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, delay: SPREAD_MS * 0.6 + IN_MS * 0.5, fill: 'both' }));
  await done(anims);
}

// Carries the wave on and off the screen, uncovering what's behind.
export async function reveal() {
  if (!el) return;
  const mine = el;
  covered = false;
  const back = mine.querySelector('.curtain-back');
  const anims = tiles.map((t) =>
    t.animate(
      [
        { transform: 'scale(1.04) rotate(0deg)', opacity: 1 },
        { transform: 'scale(0) rotate(35deg)', opacity: 0.4 },
      ],
      { duration: OUT_MS, delay: +t.dataset.k * SPREAD_MS, easing: 'cubic-bezier(0.6, 0, 0.8, 0.4)', fill: 'both' },
    ),
  );
  anims.push(back.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, fill: 'both' }));
  await done(anims);
  mine.remove();
  if (el === mine) el = null;
}

// Covers, swaps the screen, then uncovers. `ready` may be a promise (for example,
// the next mine being built); the cover starts at once anyway.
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
