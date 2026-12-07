// Screen changes, built from the game's own things. The next screen is swapped
// in while the old one is fully covered, so tearing down the 3D mine and
// building the board never shows. Only transform and opacity animate, so it
// stays smooth on phones.
//
// Three looks (pick one with setTransitionStyle):
//   'blast' – a stick of dynamite drops in, sparks, BOOM: the game's blocks fly
//             and dust fills the screen, then the dust clears
//   'wall'  – chunky mine rocks tumble down into a wall; the pickaxe strikes and
//             the wall crumbles away
//   'cart'  – a mine cart full of gold races across, pulling the dark tunnel
//             behind it, and out the other side

let style = 'wall';
export function setTransitionStyle(s) {
  style = s;
}

let el = null;
let covered = false;
const center = () => ({ x: innerWidth / 2, y: innerHeight / 2 });
const done = (anims) => Promise.all(anims.map((a) => a.finished.catch(() => {})));
export const curtainCovered = () => covered;

const PASTELS = ['#8fc8f0', '#86d9a0', '#f6a77a', '#b9a3f0', '#f4d58a', '#f19cb4'];
// A tiny repeatable random, so every transition looks the same.
const rand = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const make = (cls, css = '') => {
  const i = document.createElement('i');
  i.className = cls;
  if (css) i.style.cssText = css;
  return i;
};

const DYNAMITE = `<svg viewBox="0 0 120 150" aria-hidden="true">
  <path d="M60 34 C 62 18, 76 14, 82 6" fill="none" stroke="#120e0a" stroke-width="7" stroke-linecap="round"/>
  <path d="M60 34 C 62 18, 76 14, 82 6" fill="none" stroke="#e8d6a8" stroke-width="3.5" stroke-linecap="round"/>
  <g stroke="#120e0a" stroke-width="4">
    <rect x="18" y="40" width="28" height="100" rx="9" fill="#d8322a"/>
    <rect x="74" y="40" width="28" height="100" rx="9" fill="#d8322a"/>
    <rect x="46" y="34" width="28" height="108" rx="9" fill="#e8463a"/>
  </g>
  <g fill="#fff" opacity=".35"><rect x="23" y="48" width="6" height="80" rx="3"/><rect x="51" y="42" width="6" height="88" rx="3"/><rect x="79" y="48" width="6" height="80" rx="3"/></g>
  <rect x="12" y="66" width="96" height="14" rx="4" fill="#2b2622" stroke="#120e0a" stroke-width="3"/>
  <rect x="12" y="108" width="96" height="14" rx="4" fill="#2b2622" stroke="#120e0a" stroke-width="3"/>
</svg>`;

const PICKAXE = `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M38 38 L86 86" stroke="#2a180c" stroke-width="12" stroke-linecap="round"/><path d="M38 38 L86 86" stroke="#b9773d" stroke-width="7" stroke-linecap="round"/><path d="M44 42 L82 80" stroke="#e8b27a" stroke-width="2" stroke-linecap="round" opacity=".8"/><path d="M4 67 Q14 14 67 4 L62 17 Q32 26 17 62 Z" fill="#c9d2da" stroke="#16181c" stroke-width="3" stroke-linejoin="round"/><path d="M12 54 Q22 24 54 12" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".55"/><rect x="28" y="28" width="16" height="16" rx="3" transform="rotate(45 36 36)" fill="#5d666f" stroke="#16181c" stroke-width="3"/></svg>`;

const CART = `<svg viewBox="0 0 220 170" aria-hidden="true">
  <g stroke="#120e0a" stroke-width="4" stroke-linejoin="round">
    <path d="M40 58 C 60 24, 90 30, 104 40 C 118 22, 150 24, 178 58 Z" fill="#ffc93a"/>
    <path d="M88 44 L100 30 L112 44 L100 58 Z" fill="#8fdcff"/>
    <path d="M20 54 H200 L184 132 H36 Z" fill="#6a5242"/>
    <rect x="14" y="48" width="192" height="16" rx="5" fill="#b98a4a"/>
    <rect x="36" y="94" width="148" height="10" rx="3" fill="#4a3a2e"/>
  </g>
  <g fill="#ffe7a0" opacity=".7"><circle cx="70" cy="44" r="5"/><circle cx="150" cy="42" r="4"/></g>
  <g fill="#c9a66a" stroke="#120e0a" stroke-width="2"><circle cx="44" cy="76" r="4"/><circle cx="176" cy="76" r="4"/><circle cx="48" cy="118" r="4"/><circle cx="172" cy="118" r="4"/></g>
  <g class="tr-wheel" style="transform-origin:66px 140px"><circle cx="66" cy="140" r="22" fill="#2b2622" stroke="#120e0a" stroke-width="4"/><path d="M66 120 V160 M46 140 H86" stroke="#7a6a5c" stroke-width="5"/><circle cx="66" cy="140" r="6" fill="#b98a4a" stroke="#120e0a" stroke-width="2"/></g>
  <g class="tr-wheel" style="transform-origin:154px 140px"><circle cx="154" cy="140" r="22" fill="#2b2622" stroke="#120e0a" stroke-width="4"/><path d="M154 120 V160 M134 140 H174" stroke="#7a6a5c" stroke-width="5"/><circle cx="154" cy="140" r="6" fill="#b98a4a" stroke="#120e0a" stroke-width="2"/></g>
</svg>`;

const LOOKS = {
  // ---------------- Dynamite blast ----------------
  blast: {
    build(root) {
      const { x, y } = center();
      const back = make('tr-dust-back');
      const flash = make('tr-flash', `left:${x}px;top:${y}px`);
      const stick = make('tr-dynamite', `left:${x}px;top:${y}px`);
      stick.innerHTML = DYNAMITE + '<b class="tr-spark"></b>';
      const r = rand(7);
      const far = Math.hypot(innerWidth, innerHeight) * 0.62;
      const blocks = Array.from({ length: 22 }, (_, i) => {
        const a = (i / 22) * Math.PI * 2 + r() * 0.3;
        const d = far * (0.45 + r() * 0.7);
        const b = make('tr-chunk', `left:${x}px;top:${y}px;--c:${PASTELS[i % PASTELS.length]}`);
        b.dataset.s = (0.9 + r() * 1.1).toFixed(2);
        b.dataset.dx = Math.cos(a) * d;
        b.dataset.dy = Math.sin(a) * d;
        b.dataset.rot = (r() - 0.5) * 720;
        return b;
      });
      const puffs = Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2;
        const p = make('tr-puff', `left:${x + Math.cos(a) * 60}px;top:${y + Math.sin(a) * 60}px;--t:${i % 3}`);
        p.dataset.dx = Math.cos(a) * innerWidth * 0.3;
        p.dataset.dy = Math.sin(a) * innerHeight * 0.28;
        return p;
      });
      root.append(back, ...puffs, flash, ...blocks, stick);
      root.reach = Math.hypot(innerWidth, innerHeight) / 130;
      return { back, flash, stick, blocks, puffs };
    },
    cover(root, p) {
      const T = 330; // the bang
      const a = [
        p.stick.animate(
          [
            { transform: 'translate(-50%, -260%) rotate(-25deg) scale(0.9)', opacity: 1 },
            { transform: 'translate(-50%, -50%) rotate(8deg) scale(1)', offset: 0.45 },
            { transform: 'translate(-50%, -58%) rotate(-4deg) scale(1)', offset: 0.6 },
            { transform: 'translate(-50%, -50%) rotate(0deg) scale(1.08)', offset: 0.92, opacity: 1 },
            { transform: 'translate(-50%, -50%) rotate(0deg) scale(1.6)', opacity: 0 },
          ],
          { duration: T + 40, easing: 'cubic-bezier(0.3, 0.6, 0.4, 1)', fill: 'both' },
        ),
        p.flash.animate(
          [{ transform: 'translate(-50%, -50%) scale(0)', opacity: 1 }, { transform: `translate(-50%, -50%) scale(${root.reach * 1.4})`, opacity: 1, offset: 0.55 }, { transform: `translate(-50%, -50%) scale(${root.reach * 1.6})`, opacity: 0 }],
          { duration: 420, delay: T, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)', fill: 'both' },
        ),
        p.back.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, delay: T + 120, fill: 'both' }),
        root.animate([{ transform: 'none' }, { transform: 'translate(6px, -4px)' }, { transform: 'translate(-5px, 4px)' }, { transform: 'translate(3px, 2px)' }, { transform: 'none' }], { duration: 300, delay: T, fill: 'both' }),
      ];
      p.blocks.forEach((b) => {
        a.push(
          b.animate(
            [
              { transform: 'translate(-50%, -50%) scale(0) rotate(0deg)', opacity: 1 },
              { transform: `translate(calc(-50% + ${b.dataset.dx}px), calc(-50% + ${b.dataset.dy}px)) scale(${b.dataset.s}) rotate(${b.dataset.rot}deg)`, opacity: 1 },
            ],
            { duration: 520, delay: T, easing: 'cubic-bezier(0.1, 0.8, 0.3, 1)', fill: 'both' },
          ),
        );
      });
      p.puffs.forEach((el, i) => {
        a.push(
          el.animate(
            [{ opacity: 0, transform: 'translate(-50%,-50%) scale(0.3)' }, { opacity: 1, transform: `translate(calc(-50% + ${el.dataset.dx}px), calc(-50% + ${el.dataset.dy}px)) scale(${root.reach}) rotate(${40 + i * 9}deg)` }],
            { duration: 420, delay: T + 40 + i * 8, easing: 'cubic-bezier(0.15, 0.7, 0.3, 1)', fill: 'both' },
          ),
        );
      });
      return a;
    },
    reveal(root, p) {
      const a = [p.back.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, fill: 'both' })];
      p.puffs.forEach((el, i) => {
        a.push(
          el.animate(
            [
              { opacity: 1, transform: `translate(calc(-50% + ${el.dataset.dx}px), calc(-50% + ${el.dataset.dy}px)) scale(${root.reach}) rotate(${40 + i * 9}deg)` },
              { opacity: 0, transform: `translate(calc(-50% + ${el.dataset.dx * 1.7}px), calc(-50% + ${el.dataset.dy * 1.7 + 50}px)) scale(${root.reach * 1.25}) rotate(${70 + i * 9}deg)` },
            ],
            { duration: 560, delay: (i % 4) * 30, easing: 'ease-out', fill: 'both' },
          ),
        );
      });
      p.blocks.forEach((b) => {
        a.push(
          b.animate(
            [
              { transform: `translate(calc(-50% + ${b.dataset.dx}px), calc(-50% + ${b.dataset.dy}px)) scale(${b.dataset.s}) rotate(${b.dataset.rot}deg)`, opacity: 1 },
              { transform: `translate(calc(-50% + ${b.dataset.dx * 1.15}px), calc(-50% + ${+b.dataset.dy + innerHeight * 0.5}px)) scale(${b.dataset.s}) rotate(${b.dataset.rot * 1.4}deg)`, opacity: 0 },
            ],
            { duration: 600, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)', fill: 'both' },
          ),
        );
      });
      return a;
    },
  },

  // ---------------- Rock wall ----------------
  wall: {
    build(root) {
      const r = rand(11);
      const w = innerWidth;
      const h = innerHeight;
      const size = Math.max(86, Math.ceil(w / 4.2));
      const cols = Math.ceil(w / size) + 1;
      const rows = Math.ceil(h / (size * 0.78)) + 1;
      const back = make('tr-mortar');
      const rocks = [];
      for (let row = 0; row < rows; row++) {
        for (let c = 0; c < cols; c++) {
          const x = c * size - (row % 2 ? size / 2 : 0) + (r() - 0.5) * 10;
          const y = h - (row + 1) * size * 0.78 + (r() - 0.5) * 8;
          const k = make('tr-rock', `left:${x}px;top:${y}px;width:${size * 1.12}px;height:${size * 0.94}px;--t:${Math.floor(r() * 3)};border-radius:${38 + r() * 12}% ${30 + r() * 16}% ${36 + r() * 14}% ${28 + r() * 16}% / ${34 + r() * 14}% ${40 + r() * 12}% ${30 + r() * 14}% ${36 + r() * 12}%`);
          k.dataset.row = row;
          k.dataset.dx = (x + size / 2 - w / 2) * (0.4 + r() * 0.5);
          k.dataset.rot = (r() - 0.5) * 80;
          rocks.push(k);
        }
      }
      const pick = make('tr-pick');
      pick.innerHTML = PICKAXE;
      const crack = make('tr-crack');
      root.append(back, ...rocks, crack, pick);
      return { back, rocks, rows, pick, crack };
    },
    cover(root, p) {
      const a = p.rocks.map((k) =>
        k.animate(
          [
            { transform: `translateY(${-innerHeight - 120}px) rotate(${k.dataset.rot}deg)` },
            { transform: 'translateY(8px) rotate(0deg)', offset: 0.82 },
            { transform: 'translateY(0) rotate(0deg)' },
          ],
          { duration: 380, delay: +k.dataset.row * 34, easing: 'cubic-bezier(0.55, 0, 0.9, 0.55)', fill: 'both' },
        ),
      );
      const end = 380 + p.rows * 34;
      a.push(p.back.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, delay: end - 160, fill: 'both' }));
      a.push(root.animate([{ transform: 'none' }, { transform: 'translateY(6px)' }, { transform: 'translateY(-2px)' }, { transform: 'none' }], { duration: 200, delay: end - 60, fill: 'both' }));
      return a;
    },
    reveal(root, p) {
      // The pickaxe strikes, the crack flashes, the rocks crumble down.
      const a = [
        p.pick.animate(
          [
            { transform: 'translate(40%, -60%) rotate(60deg)', opacity: 0 },
            { transform: 'translate(0, 0) rotate(40deg)', opacity: 1, offset: 0.35 },
            { transform: 'translate(0, 0) rotate(-6deg)', opacity: 1, offset: 0.55 },
            { transform: 'translate(0, 0) rotate(4deg)', opacity: 1, offset: 0.75 },
            { transform: 'translate(10%, 20%) rotate(0deg)', opacity: 0 },
          ],
          { duration: 420, easing: 'ease-in-out', fill: 'both' },
        ),
        p.crack.animate([{ opacity: 0, transform: 'translate(-50%,-50%) scale(0.2)' }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1)', offset: 0.4 }, { opacity: 0, transform: 'translate(-50%,-50%) scale(1.6)' }], { duration: 380, delay: 220, fill: 'both' }),
        p.back.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, delay: 300, fill: 'both' }),
      ];
      p.rocks.forEach((k, i) => {
        a.push(
          k.animate(
            [
              { transform: 'translate(0, 0) rotate(0deg)', opacity: 1 },
              { transform: `translate(${k.dataset.dx * 0.15}px, -14px) rotate(${k.dataset.rot * 0.1}deg)`, opacity: 1, offset: 0.2 },
              { transform: `translate(${k.dataset.dx}px, ${innerHeight + 200}px) rotate(${k.dataset.rot * 2}deg)`, opacity: 1 },
            ],
            { duration: 640, delay: 260 + (i % 7) * 18, easing: 'cubic-bezier(0.5, 0, 0.85, 0.5)', fill: 'both' },
          ),
        );
      });
      return a;
    },
  },

  // ---------------- Mine cart ----------------
  cart: {
    build(root) {
      const tunnel = make('tr-tunnel');
      const cart = make('tr-cart');
      cart.innerHTML = CART;
      const dust = make('tr-cart-dust');
      tunnel.append(dust);
      root.append(tunnel, cart);
      return { tunnel, cart };
    },
    cover(root, p) {
      const w = innerWidth;
      // The tunnel's leading edge rides just behind the cart.
      return [
        p.cart.animate([{ transform: `translateX(${-260}px)` }, { transform: `translateX(${w + 40}px)` }], { duration: 560, easing: 'cubic-bezier(0.45, 0, 0.7, 1)', fill: 'both' }),
        p.tunnel.animate([{ transform: `translateX(${-w - 260}px)` }, { transform: 'translateX(0)' }], { duration: 560, easing: 'cubic-bezier(0.45, 0, 0.7, 1)', fill: 'both' }),
        ...[...p.cart.querySelectorAll('.tr-wheel')].map((wh) => wh.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(900deg)' }], { duration: 560, fill: 'both' })),
      ];
    },
    reveal(root, p) {
      const w = innerWidth;
      // A second run: the cart rolls back through and drags the tunnel away.
      return [
        p.cart.animate([{ transform: `translateX(${-260}px) scaleX(1)` }, { transform: `translateX(${w + 40}px) scaleX(1)` }], { duration: 600, easing: 'cubic-bezier(0.3, 0, 0.55, 1)', fill: 'both' }),
        p.tunnel.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${w + 260}px)` }], { duration: 600, easing: 'cubic-bezier(0.3, 0, 0.55, 1)', fill: 'both' }),
        ...[...p.cart.querySelectorAll('.tr-wheel')].map((wh) => wh.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(900deg)' }], { duration: 600, fill: 'both' })),
      ];
    },
  },
};

let parts = null;
let look = null;

// Covers the screen.
export async function cover() {
  el?.remove();
  el = document.createElement('div');
  el.className = `curtain tr-${style}`;
  el.setAttribute('aria-hidden', 'true');
  document.body.appendChild(el);
  look = LOOKS[style] || LOOKS.blast;
  parts = look.build(el);
  covered = true;
  await done(look.cover(el, parts));
}

// Uncovers what's behind.
export async function reveal() {
  if (!el) return;
  const mine = el;
  covered = false;
  mine.querySelector('.curtain-note')?.remove();
  await done(look.reveal(mine, parts));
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
