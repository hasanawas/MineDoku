// The hands-on start for new players (Hasan 2026-12-08): a tiny 4x4 practice
// mine before Level 1. A finger shows a tap (cross a box out) and a double tap
// (dig), then the player finds the other three treasures alone. Nothing can be
// lost here: no hearts, no timer. The How to play video stays in Settings.
import { VEIN_COLOURS, ITEM_BY_ID, RUBBLE_ICON } from './items.js';
import { play } from '../services/sound.js';
import { commentate } from '../services/voice.js';

const N = 4;
// Four veins (rose, butter, sky, mint), one treasure in each, and in each row
// and column, none touching:
//   A A B B      . G . .
//   A C B B      . . . D
//   D C C B      R . . .
//   D D C C      . . S .
const REGIONS = [0, 0, 1, 1, 0, 2, 1, 1, 3, 2, 2, 1, 3, 3, 2, 2];
const VEINS = [6, 0, 7, 3]; // indexes into VEIN_COLOURS
const SOLUTION = [1, 7, 8, 14];
const ITEMS = { 1: 'gold', 7: 'diamond', 8: 'ruby', 14: 'silver' };
const FIRST_CROSS = 0;
const FIRST_DIG = 1;

const EMPTY = 0;
const CROSS = 1;
const DUG = 2;

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const rowOf = (i) => Math.floor(i / N);
const colOf = (i) => i % N;
// Boxes that can't hold a treasure once i is found: its row, column, vein and the 8 around it.
const around = (i) =>
  [...Array(N * N).keys()].filter(
    (j) => j !== i && (rowOf(j) === rowOf(i) || colOf(j) === colOf(i) || REGIONS[j] === REGIONS[i] || (Math.abs(rowOf(j) - rowOf(i)) <= 1 && Math.abs(colOf(j) - colOf(i)) <= 1))
  );

const FINGER = '<svg viewBox="0 0 32 32"><path d="M13 4.5a2.5 2.5 0 0 1 5 0V14l5.6 1.2a3 3 0 0 1 2.3 3.4l-1.2 7.6A3 3 0 0 1 21.7 29h-7.2a3 3 0 0 1-2.4-1.2L6.6 20.6a2.2 2.2 0 0 1 3.2-3l3.2 2.6z" fill="#fff4dd" stroke="#3a2412" stroke-width="1.6" stroke-linejoin="round"/></svg>';
const CLOSE = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>';

export function practiceHtml() {
  return `
    <div class="ht pr" tabindex="-1" autofocus>
      <header class="ht-top">
        <span class="pr-tag">Practice mine</span>
        <button class="ht-round ht-small ht-close" data-pr="skip" aria-label="Skip practice">${CLOSE}</button>
      </header>
      <div class="ht-title" aria-live="polite">
        <span class="ht-kicker" id="pr-kicker"></span>
        <h2 class="ht-head" id="pr-head"></h2>
        <p class="ht-sub" id="pr-sub"></p>
      </div>
      <div class="ht-stage">
        <div class="board-wrap ht-wrap pr-wrap">
          <div class="board" id="pr-board" style="--n:${N}"></div>
          <span class="ht-finger" id="pr-finger" aria-hidden="true">${FINGER}<i></i></span>
        </div>
      </div>
      <div class="pr-dots" id="pr-dots" aria-hidden="true">${SOLUTION.map(() => '<i></i>').join('')}</div>
      <button class="primary ht-go pr-go" data-pr="done" id="pr-go">Let's dig!</button>
    </div>`;
}

// Runs the practice inside the given dialog. onDone() is called once, when the
// player finishes or skips.
export function mountPractice(root, art, onDone) {
  const board = root.querySelector('#pr-board');
  const finger = root.querySelector('#pr-finger');
  const head = root.querySelector('#pr-head');
  const sub = root.querySelector('#pr-sub');
  const kicker = root.querySelector('#pr-kicker');
  const dots = [...root.querySelectorAll('#pr-dots i')];
  const go = root.querySelector('#pr-go');
  const marks = new Array(N * N).fill(EMPTY);
  let step = 'cross'; // cross -> dig -> clear -> free -> done
  let alive = true;
  let idleTimer = null;

  board.innerHTML = marks
    .map((_, i) => `<button class="cell" data-cell="${i}" style="--vein:${VEIN_COLOURS[VEINS[REGIONS[i]]].fill}" aria-label="Row ${rowOf(i) + 1}, column ${colOf(i) + 1}"></button>`)
    .join('');
  const cells = [...board.children];

  const icon = (i) => {
    const id = ITEMS[i];
    return `<span class="item-icon">${art[id] ? `<img src="${art[id]}" alt="" draggable="false" />` : ITEM_BY_ID[id].icon}</span>`;
  };
  function paint() {
    cells.forEach((el, i) => {
      const m = marks[i];
      const want = m === DUG ? 'dug' : m === CROSS ? 'rubble' : '';
      if (el.dataset.m === want) return;
      el.dataset.m = want;
      el.classList.toggle('dug', m === DUG);
      el.classList.toggle('rubble', m === CROSS);
      el.innerHTML = m === DUG ? icon(i) : m === CROSS ? `<span class="rubble-icon">${RUBBLE_ICON}</span>` : '';
    });
    const found = SOLUTION.filter((i) => marks[i] === DUG).length;
    dots.forEach((d, k) => d.classList.toggle('on', k < found));
  }
  function say(k, h, s) {
    kicker.textContent = k;
    head.textContent = h;
    sub.textContent = s;
  }
  function highlight(set) {
    board.classList.toggle('ht-focus', set.length > 0);
    cells.forEach((el, i) => el.classList.toggle('wt-hi', set.includes(i)));
  }

  // The finger rests on a box and keeps tapping (once, or twice for a dig).
  let fingerLoop = 0;
  function point(i, times) {
    const loop = ++fingerLoop;
    const wrap = finger.parentElement.getBoundingClientRect();
    const r = cells[i].getBoundingClientRect();
    finger.style.transform = `translate(${r.left - wrap.left + r.width * 0.5}px, ${r.top - wrap.top + r.height * 0.55}px)`;
    finger.classList.add('show');
    (async () => {
      await wait(500);
      while (alive && loop === fingerLoop) {
        for (let t = 0; t < times; t++) {
          finger.classList.remove('press');
          void finger.offsetWidth;
          finger.classList.add('press');
          await wait(times > 1 ? 170 : 240);
        }
        await wait(1100);
      }
    })();
  }
  function hideFinger() {
    fingerLoop++;
    finger.classList.remove('show', 'press');
  }

  function shake(i) {
    const el = cells[i];
    el.classList.remove('pr-no');
    void el.offsetWidth;
    el.classList.add('pr-no');
  }

  // After a find, its row, column, vein and neighbours are crossed out one by one.
  async function clearAround(i) {
    for (const j of around(i)) {
      if (!alive) return;
      if (marks[j] !== EMPTY) continue;
      marks[j] = CROSS;
      paint();
      play('cross');
      await wait(110);
    }
  }

  function remindLater() {
    clearTimeout(idleTimer);
    if (step !== 'free') return;
    idleTimer = setTimeout(() => {
      if (!alive || step !== 'free') return;
      const next = SOLUTION.find((i) => marks[i] !== DUG);
      if (next == null) return;
      highlight([next]);
      point(next, 2);
    }, 7000);
  }

  async function found(i) {
    marks[i] = DUG;
    paint();
    hideFinger();
    highlight([]);
    const count = SOLUTION.filter((j) => marks[j] === DUG).length;
    play('find');
    navigator.vibrate?.([10, 40, 18]);
    commentate(count === SOLUTION.length ? 'last' : count === SOLUTION.length - 1 ? 'almost' : 'find');
    if (count === 1) {
      step = 'clear';
      await wait(700);
      say('Step 3', 'Treasures need space', 'Its row, column, colour and the boxes around it are all empty.');
      highlight(around(i));
      await wait(900);
      await clearAround(i);
      await wait(900);
      highlight([]);
      if (!alive) return;
      step = 'free';
      say('Your turn', 'Find the other 3', 'One treasure hides in every row, column and colour.');
      remindLater();
      return;
    }
    await clearAround(i);
    if (count === SOLUTION.length) finish();
    else remindLater();
  }

  async function finish() {
    step = 'done';
    clearTimeout(idleTimer);
    await wait(500);
    if (!alive) return;
    play('win');
    say('Practice done', "You're a miner!", 'Every mine works the same way. Lose a heart only when you dig an empty box.');
    root.querySelector('.pr').classList.add('pr-finished');
    go.focus();
  }

  // Taps: one tap crosses (or uncrosses) a box, a quick double tap digs.
  let lastTap = null;
  function onTap(i) {
    if (step === 'clear' || step === 'done') return;
    const now = performance.now();
    const double = lastTap && lastTap.i === i && now - lastTap.t < 380;
    if (double) {
      lastTap = null;
      if (step === 'cross') return;
      // take back what the first tap did, then dig
      if (step === 'free') marks[i] = lastBefore;
      if (SOLUTION.includes(i)) {
        if (step === 'dig' && i !== FIRST_DIG) return;
        return found(i);
      }
      paint();
      play('wrong');
      shake(i);
      say('Not there', 'Empty box', 'Look for a row, column or colour that still needs its treasure.');
      remindLater();
      return;
    }
    lastTap = { i, t: now };
    if (step === 'cross') {
      if (i !== FIRST_CROSS) return;
      marks[i] = CROSS;
      paint();
      play('cross');
      hideFinger();
      highlight([]);
      step = 'dig';
      setTimeout(() => {
        if (!alive) return;
        say('Step 2', 'Double tap to dig', 'Dig where a treasure must be. Tap the glowing box twice, quickly.');
        highlight([FIRST_DIG]);
        point(FIRST_DIG, 2);
      }, 500);
      return;
    }
    if (step === 'dig') return; // only the double tap on the glowing box counts
    if (marks[i] === DUG) return;
    lastBefore = marks[i];
    marks[i] = marks[i] === CROSS ? EMPTY : CROSS;
    paint();
    play(marks[i] === CROSS ? 'cross' : 'untick');
    remindLater();
  }
  let lastBefore = EMPTY;

  board.addEventListener('pointerdown', (e) => {
    const el = e.target.closest('.cell');
    if (!el) return;
    e.preventDefault();
    onTap(Number(el.dataset.cell));
  });

  let finished = false;
  const end = () => {
    if (finished) return;
    finished = true;
    stop();
    onDone?.();
  };
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-pr]');
    if (b) end();
  });

  function stop() {
    alive = false;
    clearTimeout(idleTimer);
    hideFinger();
  }

  paint();
  say('Step 1', 'Tap to cross out', "No treasure here? One tap marks the box empty.");
  // wait for the dialog to lay out before the finger measures the board
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      highlight([FIRST_CROSS]);
      point(FIRST_CROSS, 1);
    })
  );
  return { stop, end };
}
