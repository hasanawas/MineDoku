// Screen changes. The next screen is swapped in while the old one is fully
// covered, so tearing down the 3D mine and building the board never shows.
// Only transform and opacity animate, so it stays smooth on phones.
//
// Three looks (pick one with setTransitionStyle):
//   'lantern' – the lantern light closes in to a point, then opens on the new screen
//   'doors'   – two wooden mine doors slam shut with a thud, then swing open
//   'dust'    – a burst of mine dust fills the screen, then settles away

let style = 'lantern';
export function setTransitionStyle(s) {
  style = s;
}

let el = null;
let covered = false;
let origin = null;

// Remember where the player tapped, so the lantern and dust start there.
if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', (e) => (origin = { x: e.clientX, y: e.clientY }), { capture: true, passive: true });
}
const from = () => origin || { x: innerWidth / 2, y: innerHeight / 2 };

const done = (anims) => Promise.all(anims.map((a) => a.finished.catch(() => {})));
export const curtainCovered = () => covered;

const LOOKS = {
  lantern: {
    build(root) {
      const { x, y } = from();
      const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      const hole = document.createElement('i');
      hole.className = 'tr-iris';
      hole.style.cssText = `left:${x}px;top:${y}px`;
      const glow = document.createElement('i');
      glow.className = 'tr-iris-glow';
      glow.style.cssText = `left:${x}px;top:${y}px`;
      root.append(hole, glow);
      // The hole is 100px across; scale it to reach the far corner.
      root.scaleOpen = (far * 2.1) / 100;
      return { hole, glow };
    },
    cover(root, p) {
      const s = root.scaleOpen;
      return [
        p.hole.animate([{ transform: `translate(-50%,-50%) scale(${s})` }, { transform: 'translate(-50%,-50%) scale(0.6)', offset: 0.82 }, { transform: 'translate(-50%,-50%) scale(0)' }], { duration: 520, easing: 'cubic-bezier(0.55, 0, 0.75, 0.3)', fill: 'both' }),
        p.glow.animate([{ opacity: 0, transform: 'translate(-50%,-50%) scale(1.4)' }, { opacity: 1, transform: 'translate(-50%,-50%) scale(0.7)', offset: 0.8 }, { opacity: 0, transform: 'translate(-50%,-50%) scale(0.2)' }], { duration: 560, easing: 'ease-in', fill: 'both' }),
      ];
    },
    reveal(root, p) {
      const s = root.scaleOpen;
      return [
        p.glow.animate([{ opacity: 0, transform: 'translate(-50%,-50%) scale(0.2)' }, { opacity: 1, transform: 'translate(-50%,-50%) scale(0.8)', offset: 0.3 }, { opacity: 0, transform: 'translate(-50%,-50%) scale(2.4)' }], { duration: 600, easing: 'ease-out', fill: 'both' }),
        p.hole.animate([{ transform: 'translate(-50%,-50%) scale(0)' }, { transform: `translate(-50%,-50%) scale(${s})` }], { duration: 620, delay: 80, easing: 'cubic-bezier(0.25, 0.7, 0.3, 1)', fill: 'both' }),
      ];
    },
  },

  doors: {
    build(root) {
      const l = document.createElement('i');
      const r = document.createElement('i');
      l.className = 'tr-door tr-door-l';
      r.className = 'tr-door tr-door-r';
      const dust = document.createElement('i');
      dust.className = 'tr-door-dust';
      root.append(l, r, dust);
      return { l, r, dust };
    },
    cover(root, p) {
      const slam = { duration: 380, easing: 'cubic-bezier(0.6, 0, 0.9, 0.5)', fill: 'both' };
      const a = [
        p.l.animate([{ transform: 'translateX(-102%)' }, { transform: 'translateX(0)' }], slam),
        p.r.animate([{ transform: 'translateX(102%)' }, { transform: 'translateX(0)' }], slam),
      ];
      // A thud: the doors bounce and dust puffs out of the seam.
      a.push(root.animate([{ transform: 'none' }, { transform: 'translate(0, 5px)' }, { transform: 'translate(0, -2px)' }, { transform: 'none' }], { duration: 220, delay: 370, fill: 'both' }));
      a.push(p.dust.animate([{ opacity: 0, transform: 'translateX(-50%) scaleX(0.2)' }, { opacity: 0.9, transform: 'translateX(-50%) scaleX(1)', offset: 0.3 }, { opacity: 0, transform: 'translateX(-50%) scaleX(1.6)' }], { duration: 520, delay: 360, easing: 'ease-out', fill: 'both' }));
      return a;
    },
    reveal(root, p) {
      const swing = { duration: 560, easing: 'cubic-bezier(0.3, 0, 0.2, 1)', fill: 'both', delay: 60 };
      return [
        p.l.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-4%)', offset: 0.15 }, { transform: 'translateX(-102%)' }], swing),
        p.r.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(4%)', offset: 0.15 }, { transform: 'translateX(102%)' }], swing),
      ];
    },
  },

  dust: {
    build(root) {
      const { x, y } = from();
      const back = document.createElement('i');
      back.className = 'tr-dust-back';
      root.append(back);
      const puffs = [];
      const n = 16;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + (i % 3) * 0.4;
        const d = 30 + (i % 4) * 20;
        const p = document.createElement('i');
        p.className = 'tr-puff';
        p.style.cssText = `left:${x + Math.cos(a) * d}px;top:${y + Math.sin(a) * d}px;--t:${i % 3}`;
        p.dataset.a = a;
        root.append(p);
        puffs.push(p);
      }
      root.reach = Math.hypot(innerWidth, innerHeight) / 150;
      return { back, puffs };
    },
    cover(root, p) {
      const s = root.reach;
      const a = p.puffs.map((el, i) => {
        const ang = +el.dataset.a;
        const dx = Math.cos(ang) * innerWidth * 0.35;
        const dy = Math.sin(ang) * innerHeight * 0.3;
        return el.animate([{ opacity: 0, transform: 'translate(-50%,-50%) scale(0.2) rotate(0deg)' }, { opacity: 1, transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(${s}) rotate(${60 + i * 7}deg)` }], { duration: 520, delay: i * 14, easing: 'cubic-bezier(0.15, 0.7, 0.3, 1)', fill: 'both' });
      });
      a.push(p.back.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, delay: 380, fill: 'both' }));
      return a;
    },
    reveal(root, p) {
      const s = root.reach;
      const a = p.puffs.map((el, i) => {
        const ang = +el.dataset.a;
        const dx = Math.cos(ang) * innerWidth * 0.35;
        const dy = Math.sin(ang) * innerHeight * 0.3;
        return el.animate([{ opacity: 1, transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(${s}) rotate(${60 + i * 7}deg)` }, { opacity: 0, transform: `translate(calc(-50% + ${dx * 1.6}px), calc(-50% + ${dy * 1.6 + 40}px)) scale(${s * 1.3}) rotate(${90 + i * 7}deg)` }], { duration: 620, delay: (i % 5) * 30, easing: 'ease-out', fill: 'both' });
      });
      a.push(p.back.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'both' }));
      return a;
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
  look = LOOKS[style] || LOOKS.lantern;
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
