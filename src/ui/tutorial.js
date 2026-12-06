// "How to play": a narrated walkthrough that plays a real mine step by step,
// like a short video with a voice-over. No reading needed.
import { buildLevel } from '../core/build-level.js';
import { loadLevel, RUBBLE, DUG, EMPTY } from '../core/game.js';
import { VEIN_COLOURS, ITEM_BY_ID, RUBBLE_ICON, UI } from './items.js';
import { narrate, stopNarration } from '../services/voice.js';
import { play } from '../services/sound.js';
import { getSetting } from '../services/settings.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export function howToHtml(art) {
  return `
    <div class="howto">
      <header class="howto-head">
        <h2>How to play</h2>
        <button class="ghost icon-close" data-action="close-howto" aria-label="Close">&times;</button>
      </header>

      <section class="walkthrough" id="walkthrough">
        <div class="wt-stage">
          <div class="wt-board board" id="wt-board"></div>
          <div class="wt-side">
            <div class="wt-hearts" id="wt-hearts">${[0, 1, 2].map(() => `<span class="heart">${UI.heart}</span>`).join('')}</div>
            <div class="wt-tools" id="wt-tools">
              <span class="item-icon">${art.compass ? `<img src="${art.compass}" alt="" />` : ''}</span>
              <span class="item-icon">${art.map ? `<img src="${art.map}" alt="" />` : ''}</span>
            </div>
          </div>
          <div class="wt-cover" id="wt-cover">
            <button class="wt-play" data-wt="play" aria-label="Play the walkthrough"><span class="ui-icon">${UI.play}</span></button>
          </div>
        </div>
        <div class="wt-step-head"><span class="wt-step-no" id="wt-step-no"></span><p class="wt-caption" id="wt-caption" aria-live="polite"></p></div>
        <div class="wt-controls">
          <ol class="wt-steps" id="wt-steps" aria-label="Steps"></ol>
          <label class="wt-voice"><input type="checkbox" id="wt-voice" ${getSetting('voice') !== false ? 'checked' : ''} /> Voice</label>
        </div>
      </section>

      <div class="win-actions"><button class="primary" data-action="close-howto">Start digging</button></div>
    </div>`;
}

// Runs the walkthrough inside the How to play dialog.
export function mountWalkthrough(root, art) {
  const data = buildLevel(1, 0);
  const game = loadLevel(data);
  const { size, regions, solution } = game;
  const board = root.querySelector('#wt-board');
  const caption = root.querySelector('#wt-caption');
  const stepsEl = root.querySelector('#wt-steps');
  const stepNo = root.querySelector('#wt-step-no');
  const cover = root.querySelector('#wt-cover');
  const voiceBox = root.querySelector('#wt-voice');
  board.style.setProperty('--n', size);
  const marks = new Array(size * size).fill(EMPTY);

  function paint(highlight = new Set(), cls = 'wt-hi') {
    board.innerHTML = marks
      .map((m, i) => {
        const vein = VEIN_COLOURS[game.veinColours[regions[i]]].fill;
        const id = game.veinItems[regions[i]];
        const icon = m === DUG ? `<span class="item-icon">${art[id] ? `<img src="${art[id]}" alt="" />` : ITEM_BY_ID[id].icon}</span>` : m === RUBBLE ? `<span class="rubble-icon">${RUBBLE_ICON}</span>` : '';
        return `<span class="cell ${m === DUG ? 'dug' : m === RUBBLE ? 'rubble' : ''} ${highlight.has(i) ? cls : ''}" style="--vein:${vein}">${icon}</span>`;
      })
      .join('');
  }

  const rowOf = (i) => Math.floor(i / size);
  const colOf = (i) => i % size;
  const cells = (fn) => new Set([...Array(size * size).keys()].filter(fn));
  const veinSize = (v) => regions.filter((r) => r === v).length;
  const smallestVein = [...new Set(regions)].sort((a, b) => veinSize(a) - veinSize(b))[0];
  const first = solution.find((i) => regions[i] === smallestVein);
  const around = (i) => cells((j) => j !== i && (rowOf(j) === rowOf(i) || colOf(j) === colOf(i) || regions[j] === regions[i] || (Math.abs(rowOf(j) - rowOf(i)) <= 1 && Math.abs(colOf(j) - colOf(i)) <= 1)));

  async function tap(i, mark) {
    const el = board.children[i];
    el?.classList.add('wt-tap');
    await wait(220);
    marks[i] = mark;
    paint();
  }

  const steps = [
    {
      say: 'Welcome to MineDoku. Every mine is a grid of coloured boxes, and each colour hides exactly one treasure.',
      run: async () => {
        for (const v of new Set(regions)) {
          paint(cells((i) => regions[i] === v));
          await wait(450);
        }
        paint();
      },
    },
    {
      say: 'Each row holds exactly one treasure.',
      run: async () => {
        for (let r = 0; r < size; r++) {
          paint(cells((i) => rowOf(i) === r));
          await wait(380);
        }
        paint();
      },
    },
    {
      say: 'And so does each column.',
      run: async () => {
        for (let c = 0; c < size; c++) {
          paint(cells((i) => colOf(i) === c));
          await wait(380);
        }
        paint();
      },
    },
    {
      say: 'Treasures never touch each other, not even at the corners.',
      run: async () => paint(cells((j) => Math.abs(rowOf(j) - rowOf(first)) <= 1 && Math.abs(colOf(j) - colOf(first)) <= 1), 'wt-warn'),
    },
    {
      say: 'Start with the colour that has the fewest boxes. Its treasure has to be in one of them.',
      run: async () => paint(cells((i) => regions[i] === smallestVein)),
    },
    {
      say: "Tap a box to tick it with a cross when you're sure nothing is buried there. Tap it again to untick it.",
      run: async () => {
        paint();
        const empties = [...cells((i) => regions[i] === smallestVein && i !== first)].slice(0, 3);
        for (const i of empties) {
          play('cross');
          await tap(i, RUBBLE);
          await wait(250);
        }
      },
    },
    {
      say: 'Double tap to dig. Find a treasure, and get ready to celebrate!',
      run: async () => {
        await tap(first, DUG);
        play('sting');
        board.children[first]?.classList.add('wt-found');
      },
    },
    {
      say: 'Once you find one, cross out its row, its column, its colour, and the eight boxes around it. Nothing else can be there.',
      run: async () => {
        const list = [...around(first)].filter((i) => marks[i] === EMPTY);
        for (const i of list) {
          marks[i] = RUBBLE;
          paint();
          await wait(70);
        }
      },
    },
    {
      say: 'Be careful. Digging an empty box costs a heart, and you only have three.',
      run: async () => {
        const hearts = root.querySelectorAll('#wt-hearts .heart');
        root.querySelector('#wt-hearts').classList.add('show');
        await wait(700);
        hearts[2]?.classList.add('lost', 'wt-pop');
        play('heartbreak');
      },
    },
    {
      say: "Stuck? A Compass shows your next move, and a Treasure Map reveals where one colour's treasure is hiding.",
      run: async () => root.querySelector('#wt-tools').classList.add('show'),
    },
    {
      say: 'Keep going until every treasure is found. Then the dynamite blasts you through to the next level. Good luck, miner!',
      run: async () => {
        for (const i of solution) {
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

  let token = 0;
  async function start() {
    const my = ++token;
    cover.hidden = true;
    marks.fill(EMPTY);
    root.querySelector('#wt-hearts').classList.remove('show');
    root.querySelectorAll('#wt-hearts .heart').forEach((h) => h.classList.remove('lost', 'wt-pop'));
    root.querySelector('#wt-tools').classList.remove('show');
    paint();
    for (let k = 0; k < steps.length; k++) {
      if (my !== token) return;
      const step = steps[k];
      caption.textContent = step.say;
      stepNo.textContent = `${k + 1}`;
      [...stepsEl.children].forEach((d, j) => (d.className = j < k ? 'done' : j === k ? 'on' : ''));
      await Promise.all([narrate(step.say, { enabled: voiceBox.checked, clip: `tut-${String(k + 1).padStart(2, '0')}.mp3` }), step.run()]);
      if (my !== token) return;
      await wait(250);
    }
    if (my !== token) return;
    cover.hidden = false;
    cover.classList.add('again');
  }

  function stop() {
    token++;
    stopNarration();
  }

  stepsEl.innerHTML = steps.map((_, k) => `<li><span class="sr-only">Step ${k + 1}</span></li>`).join('');
  paint();
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-wt]');
    if (!b) return;
    if (b.dataset.wt === 'play') {
      stop();
      start();
    }
  });
  voiceBox.addEventListener('change', () => !voiceBox.checked && stopNarration());
  return { stop };
}
