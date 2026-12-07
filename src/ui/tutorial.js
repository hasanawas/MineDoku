// "How to play": a full-screen, narrated walkthrough on a real mine. A finger
// shows every tap and double tap, each step has a short headline, and the
// player can go back, skip ahead, pause or mute. No reading needed.
import { buildLevel } from '../core/build-level.js';
import { loadLevel, RUBBLE, DUG, EMPTY } from '../core/game.js';
import { VEIN_COLOURS, ITEM_BY_ID, RUBBLE_ICON, UI } from './items.js';
import { narrate, stopNarration } from '../services/voice.js';
import { play } from '../services/sound.js';
import { getSetting } from '../services/settings.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const ICONS = {
  close: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>',
  prev: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  next: '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/></svg>',
  replay: '<svg viewBox="0 0 24 24"><path d="M5 12a7 7 0 1 0 2.1-5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M5 4v4h4" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  voiceOn: '<svg viewBox="0 0 24 24"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  voiceOff: '<svg viewBox="0 0 24 24"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M16 9.5l5 5M21 9.5l-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  finger: '<svg viewBox="0 0 32 32"><path d="M13 4.5a2.5 2.5 0 0 1 5 0V14l5.6 1.2a3 3 0 0 1 2.3 3.4l-1.2 7.6A3 3 0 0 1 21.7 29h-7.2a3 3 0 0 1-2.4-1.2L6.6 20.6a2.2 2.2 0 0 1 3.2-3l3.2 2.6z" fill="#fff4dd" stroke="#3a2412" stroke-width="2" stroke-linejoin="round"/></svg>',
};

export function howToHtml(art) {
  const img = (src, fallback = '') => (src ? `<img src="${src}" alt="" />` : fallback);
  return `
    <div class="ht" tabindex="-1" autofocus>
      <header class="ht-top">
        <button class="ht-round ht-small" data-wt="voice" id="ht-voice" aria-label="Voice"></button>
        <ol class="ht-segs" id="ht-segs" aria-hidden="true"></ol>
        <button class="ht-round ht-small ht-close" data-action="close-howto" aria-label="Close">${ICONS.close}</button>
      </header>

      <div class="ht-title" aria-live="polite">
        <span class="ht-kicker" id="ht-kicker"></span>
        <h2 class="ht-head" id="ht-head">How to play</h2>
        <p class="ht-sub" id="ht-sub"></p>
      </div>

      <div class="ht-stage">
        <div class="board-wrap ht-wrap">
          <div class="board" id="wt-board"></div>
          <span class="ht-finger" id="ht-finger" aria-hidden="true">${ICONS.finger}<i></i></span>
        </div>
      </div>

      <div class="ht-extras" id="wt-extras">
        <div class="ht-hearts" id="wt-hearts">${[0, 1, 2].map(() => `<span class="heart">${img(art.heart, UI.heart)}</span>`).join('')}</div>
        <div class="ht-tools">
          <span class="ht-tool"><span class="item-icon">${img(art.compass)}</span><small>Compass</small></span>
          <span class="ht-tool"><span class="item-icon">${img(art.map)}</span><small>Treasure Map</small></span>
        </div>
      </div>

      <div class="ht-controls">
        <button class="ht-round" data-wt="prev" aria-label="Previous step">${ICONS.prev}</button>
        <button class="ht-round ht-big" data-wt="toggle" id="ht-toggle" aria-label="Pause">${ICONS.pause}</button>
        <button class="ht-round" data-wt="next" aria-label="Next step">${ICONS.next}</button>
      </div>

      <button class="primary ht-go" data-action="close-howto" tabindex="-1">Start digging</button>
    </div>`;
}

// Runs the walkthrough inside the How to play dialog.
export function mountWalkthrough(root, art) {
  const data = buildLevel(1, 0);
  const game = loadLevel(data);
  const { size, regions, solution } = game;
  const board = root.querySelector('#wt-board');
  const finger = root.querySelector('#ht-finger');
  const head = root.querySelector('#ht-head');
  const sub = root.querySelector('#ht-sub');
  const kicker = root.querySelector('#ht-kicker');
  const segs = root.querySelector('#ht-segs');
  const goBtn = root.querySelector('.ht-go');
  const extras = root.querySelector('#wt-extras');
  const toggleBtn = root.querySelector('#ht-toggle');
  const voiceBtn = root.querySelector('#ht-voice');
  const heartsEl = root.querySelector('#wt-hearts');
  board.style.setProperty('--n', size);
  const marks = new Array(size * size).fill(EMPTY);
  let voice = getSetting('voice') !== false;

  // Build the cells once and only toggle classes, so nothing flickers.
  board.innerHTML = marks.map((_, i) => `<span class="cell" style="--vein:${VEIN_COLOURS[game.veinColours[regions[i]]].fill}"></span>`).join('');
  const cellEls = [...board.children];
  function paint(highlight = new Set(), cls = 'wt-hi', also = new Set()) {
    board.classList.toggle('ht-focus', highlight.size + also.size > 0);
    cellEls.forEach((el, i) => {
      const m = marks[i];
      const id = game.veinItems[regions[i]];
      const want = m === DUG ? 'dug' : m === RUBBLE ? 'rubble' : '';
      if (el.dataset.m !== want) {
        el.dataset.m = want;
        el.classList.toggle('dug', m === DUG);
        el.classList.toggle('rubble', m === RUBBLE);
        el.innerHTML = m === DUG ? `<span class="item-icon">${art[id] ? `<img src="${art[id]}" alt="" />` : ITEM_BY_ID[id].icon}</span>` : m === RUBBLE ? `<span class="rubble-icon">${RUBBLE_ICON}</span>` : '';
      }
      el.classList.toggle('wt-hi', (cls === 'wt-hi' && highlight.has(i)) || also.has(i));
      el.classList.toggle('wt-warn', cls === 'wt-warn' && highlight.has(i));
    });
  }

  const rowOf = (i) => Math.floor(i / size);
  const colOf = (i) => i % size;
  const cells = (fn) => new Set([...Array(size * size).keys()].filter(fn));
  const veinSize = (v) => regions.filter((r) => r === v).length;
  const smallestVein = [...new Set(regions)].sort((a, b) => veinSize(a) - veinSize(b))[0];
  const first = solution.find((i) => regions[i] === smallestVein);
  const around = (i) => cells((j) => j !== i && (rowOf(j) === rowOf(i) || colOf(j) === colOf(i) || regions[j] === regions[i] || (Math.abs(rowOf(j) - rowOf(i)) <= 1 && Math.abs(colOf(j) - colOf(i)) <= 1)));
  // Three boxes to cross that the later "clear around it" step won't touch.
  const empties = [...cells((i) => !solution.includes(i) && !around(first).has(i))].slice(-3);

  // The finger glides to a box and taps it (twice for a dig).
  function point(i) {
    const el = cellEls[i];
    if (!el) return;
    const wrap = finger.parentElement.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    finger.style.transform = `translate(${r.left - wrap.left + r.width * 0.5}px, ${r.top - wrap.top + r.height * 0.55}px)`;
    finger.classList.add('show');
  }
  const hideFinger = () => finger.classList.remove('show');
  async function tap(i, mark, times = 1) {
    point(i);
    await wait(460);
    for (let t = 0; t < times; t++) {
      finger.classList.remove('press');
      void finger.offsetWidth;
      finger.classList.add('press');
      await wait(times > 1 ? 150 : 200);
    }
    marks[i] = mark;
    paint();
  }

  const lineSweep = (pick) => async (alive) => {
    for (let k = 0; k < size && alive(); k++) {
      paint(cells((i) => pick(i) === k));
      await wait(360);
    }
    paint();
  };

  const steps = [
    {
      kicker: 'Rule 1',
      clips: [1],
      head: 'One per colour',
      sub: 'Each colour hides exactly one treasure',
      say: 'Welcome to MineDoku. Every mine is a grid of coloured boxes, and each colour hides exactly one treasure.',
      run: async (alive) => {
        for (const v of new Set(regions)) {
          if (!alive()) return;
          paint(cells((i) => regions[i] === v));
          await wait(480);
        }
        paint();
      },
    },
    {
      kicker: 'Rule 2',
      head: 'One per row and column',
      sub: 'Every row and every column holds one',
      say: ['Each row holds exactly one treasure.', 'And so does each column.'],
      clips: [2, 3],
      run: async (alive) => {
        await lineSweep(rowOf)(alive);
        await lineSweep(colOf)(alive);
      },
    },
    {
      kicker: 'Rule 3',
      clips: [4],
      head: 'Never touching',
      sub: 'Not even at the corners',
      say: 'Treasures never touch each other, not even at the corners.',
      run: async () => paint(cells((j) => j !== first && Math.abs(rowOf(j) - rowOf(first)) <= 1 && Math.abs(colOf(j) - colOf(first)) <= 1), 'wt-warn', new Set([first])),
    },
    {
      kicker: 'Tap',
      clips: [6],
      head: 'Tap to cross',
      sub: 'Mark a box you know is empty',
      say: "Tap a box to tick it with a cross when you're sure nothing is buried there. Tap it again to untick it.",
      run: async (alive) => {
        paint();
        for (const i of empties) {
          if (!alive()) return;
          play('cross');
          await tap(i, RUBBLE);
          await wait(220);
        }
        hideFinger();
      },
      end: () => empties.forEach((i) => (marks[i] = RUBBLE)),
    },
    {
      kicker: 'Double tap',
      clips: [7],
      head: 'Double tap to dig',
      sub: 'Dig where the treasure must be',
      say: 'Double tap to dig. Find a treasure, and get ready to celebrate!',
      run: async () => {
        await tap(first, DUG, 2);
        play('sting');
        cellEls[first]?.classList.add('wt-found');
        await wait(300);
        hideFinger();
      },
      end: () => (marks[first] = DUG),
    },
    {
      kicker: 'Then',
      clips: [8],
      head: 'Clear around it',
      sub: 'Its row, column, colour and 8 neighbours',
      say: 'Once you find one, cross out its row, its column, its colour, and the eight boxes around it. Nothing else can be there.',
      run: async (alive) => {
        const list = [...around(first)].filter((i) => marks[i] === EMPTY);
        for (const i of list) {
          if (!alive()) return;
          marks[i] = RUBBLE;
          paint();
          await wait(70);
        }
      },
      end: () => around(first).forEach((i) => marks[i] === EMPTY && (marks[i] = RUBBLE)),
    },
    {
      kicker: 'Careful',
      clips: [9],
      head: 'Three hearts',
      sub: 'A wrong dig costs a heart',
      say: 'Be careful. Digging an empty box costs a heart, and you only have three.',
      run: async () => {
        extras.dataset.show = 'hearts';
        await wait(700);
        heartsEl.children[2]?.classList.add('lost');
        play('heartbreak');
      },
      end: () => heartsEl.children[2]?.classList.add('lost'),
    },
    {
      kicker: 'Stuck?',
      clips: [10],
      head: 'Compass and Map',
      sub: 'A hint, or one treasure revealed',
      say: "Stuck? A Compass shows your next move, and a Treasure Map reveals where one colour's treasure is hiding.",
      run: async () => (extras.dataset.show = 'tools'),
    },
    {
      kicker: 'Goal',
      clips: [11],
      head: 'Clear the mine',
      sub: 'Find them all, then blast to the next level',
      say: 'Keep going until every treasure is found. Then the dynamite blasts you through to the next level. Good luck, miner!',
      run: async (alive) => {
        for (const i of solution) {
          if (!alive()) return;
          if (marks[i] === DUG) continue;
          marks.forEach((m, j) => {
            if (m === EMPTY && around(i).has(j)) marks[j] = RUBBLE;
          });
          marks[i] = DUG;
          paint();
          play('find');
          await wait(420);
        }
        marks.forEach((m, j) => m === EMPTY && (marks[j] = RUBBLE));
        paint();
      },
    },
  ];

  segs.innerHTML = steps.map(() => '<li><span></span></li>').join('');
  const segEls = [...segs.children];

  // Puts the board in the state it has at the start of step k, instantly.
  function setTo(k) {
    marks.fill(EMPTY);
    extras.dataset.show = '';
    heartsEl.querySelectorAll('.heart').forEach((h) => h.classList.remove('lost'));
    cellEls.forEach((c) => c.classList.remove('wt-found'));
    for (let j = 0; j < k; j++) steps[j].end?.();
    hideFinger();
    paint();
  }

  let token = 0;
  let current = 0;
  let playing = false;

  function showStep(k) {
    const s = steps[k];
    kicker.textContent = s.kicker;
    head.textContent = s.head;
    sub.textContent = s.sub;
    const last = k === steps.length - 1;
    goBtn.classList.toggle('show', last);
    goBtn.tabIndex = last ? 0 : -1;
    const title = root.querySelector('.ht-title');
    title.classList.remove('swap');
    void title.offsetWidth;
    title.classList.add('swap');
    segEls.forEach((li, j) => {
      const bar = li.firstElementChild;
      bar.style.transition = 'none';
      bar.style.transform = `scaleX(${j < k ? 1 : 0})`;
    });
  }

  async function runFrom(k) {
    const my = ++token;
    const alive = () => my === token;
    stopNarration();
    playing = true;
    syncToggle();
    for (current = k; current < steps.length; current++) {
      if (!alive()) return;
      setTo(current);
      showStep(current);
      const step = steps[current];
      // The bar fills over roughly how long the voice takes.
      const lines = [].concat(step.say);
      const est = Math.max(2600, lines.join(' ').length * 62);
      const bar = segEls[current].firstElementChild;
      requestAnimationFrame(() => {
        if (!alive()) return;
        bar.style.transition = `transform ${est}ms linear`;
        bar.style.transform = 'scaleX(1)';
      });
      await Promise.all([
        (async () => {
          for (let j = 0; j < lines.length && alive(); j++) {
            await narrate(lines[j], { enabled: voice, clip: `tut-${String(step.clips[j]).padStart(2, '0')}.mp3` });
          }
        })(),
        step.run(alive),
        voice ? null : wait(est),
      ]);
      if (!alive()) return;
      bar.style.transition = 'transform 0.2s ease';
      bar.style.transform = 'scaleX(1)';
      await wait(450);
    }
    if (!alive()) return;
    current = steps.length - 1;
    playing = false;
    syncToggle(true);
  }

  function stop() {
    token++;
    playing = false;
    stopNarration();
  }

  function syncToggle(ended = false) {
    toggleBtn.innerHTML = playing ? ICONS.pause : ended ? ICONS.replay : ICONS.play;
    toggleBtn.setAttribute('aria-label', playing ? 'Pause' : ended ? 'Watch again' : 'Play');
    voiceBtn.innerHTML = voice ? ICONS.voiceOn : ICONS.voiceOff;
    voiceBtn.setAttribute('aria-pressed', String(voice));
  }

  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-wt]');
    if (!b) return;
    play('tap');
    switch (b.dataset.wt) {
      case 'toggle':
        if (playing) {
          stop();
          // Freeze the bar where it is.
          const bar = segEls[current].firstElementChild;
          bar.style.transform = getComputedStyle(bar).transform;
          bar.style.transition = 'none';
          syncToggle();
        } else runFrom(toggleBtn.getAttribute('aria-label') === 'Watch again' ? 0 : current);
        return;
      case 'prev':
        return runFrom(Math.max(0, current - 1));
      case 'next':
        if (current >= steps.length - 1) return;
        return runFrom(current + 1);
      case 'voice':
        voice = !voice;
        if (!voice) stopNarration();
        syncToggle(!playing && current === steps.length - 1);
        return;
    }
  });

  setTo(0);
  showStep(0);
  syncToggle();
  // Start once the sheet has slid in.
  setTimeout(() => root.open && runFrom(0), 450);
  return { stop };
}
