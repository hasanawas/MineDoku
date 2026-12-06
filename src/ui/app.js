import { LEVELS } from '../core/levels.data.js';
import { AREAS } from '../core/levels.js';
import { EMPTY, RUBBLE, DUG, loadLevel, findConflicts, isSolved, hintFor } from '../core/game.js';
import { ITEMS, VEIN_COLOURS, RUBBLE_ICON } from './items.js';
import { loadProgress, saveLevelResult } from '../services/progress.js';
import { getCurrentUser } from '../services/auth.js';

const app = document.getElementById('app');
const howto = document.getElementById('howto');
const winDialog = document.getElementById('win');
const SEEN_HOWTO = 'minedoku.seenHowto';
const AUTO_CLEAR = 'minedoku.autoClear';

let progress = { levels: {} };
let session = null; // the level being played

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const formatTime = (sec) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
const isDone = (id) => Boolean(progress.levels[id]);
const isUnlocked = (id) => id === 1 || isDone(id - 1);
const levelTitle = (level) => {
  const area = AREAS.find((a) => a.id === level.area);
  const n = LEVELS.filter((l) => l.area === level.area).indexOf(level) + 1;
  return `${area.name} ${n}`;
};

// ---------- Home ----------

function itemsFound() {
  const counts = new Array(ITEMS.length).fill(0);
  for (const level of LEVELS) {
    if (!isDone(level.id)) continue;
    for (let i = 0; i < level.size; i++) counts[i]++;
  }
  return counts;
}

function renderHome() {
  session?.stopTimer?.();
  session = null;
  const counts = itemsFound();
  const nextLevel = LEVELS.find((l) => !isDone(l.id)) ?? LEVELS[LEVELS.length - 1];
  const done = LEVELS.filter((l) => isDone(l.id)).length;

  app.innerHTML = `
    <section class="hero">
      <div>
        <h1>Dig with logic,<br />not luck.</h1>
        <p>Each mine hides one treasure per row, column and vein. Work out where, and dig them up.</p>
        <button class="primary big" data-play="${nextLevel.id}">${done ? 'Keep digging' : 'Start your first dig'}</button>
        <p class="muted">${done} of ${LEVELS.length} mines cleared</p>
      </div>
      <div class="collection" aria-label="Your finds">
        <h2>Your finds</h2>
        <ul>
          ${ITEMS.map(
            (item, i) => `
            <li class="${counts[i] ? '' : 'undiscovered'}" title="${counts[i] ? esc(item.name) : 'Not found yet'}">
              <span class="item-icon">${item.icon}</span>
              <span class="item-name">${counts[i] ? esc(item.name) : '???'}</span>
              <span class="item-count">${counts[i] ? `×${counts[i]}` : ''}</span>
            </li>`
          ).join('')}
        </ul>
      </div>
    </section>
    <section class="areas">
      ${AREAS.map((area) => {
        const levels = LEVELS.filter((l) => l.area === area.id);
        const open = isUnlocked(levels[0].id);
        const cleared = levels.filter((l) => isDone(l.id)).length;
        return `
          <article class="area ${open ? '' : 'locked'}" data-area="${area.id}">
            <header>
              <h3>${esc(area.name)}</h3>
              <span class="muted">${open ? `${cleared}/${levels.length}` : 'Locked'}</span>
            </header>
            <p class="muted">${esc(area.blurb)}</p>
            <div class="level-row">
              ${levels
                .map((l, idx) => {
                  const unlocked = isUnlocked(l.id);
                  const res = progress.levels[l.id];
                  return `<button class="level ${res ? 'done' : ''}" data-play="${l.id}" ${unlocked ? '' : 'disabled'}
                    aria-label="${esc(area.name)} level ${idx + 1}${res ? ', cleared' : unlocked ? '' : ', locked'}">
                    <span class="level-num">${idx + 1}</span>
                    <span class="level-meta">${l.size}×${l.size}</span>
                  </button>`;
                })
                .join('')}
            </div>
          </article>`;
      }).join('')}
    </section>
  `;
}

// ---------- Game ----------

function startLevel(id) {
  const level = LEVELS.find((l) => l.id === id);
  if (!level || !isUnlocked(id)) return renderHome();
  session?.stopTimer?.();
  const game = loadLevel(level, ITEMS.length);
  const n = game.size * game.size;
  session = {
    level,
    game,
    marks: new Array(n).fill(EMPTY),
    history: [],
    hintsUsed: 0,
    hint: null,
    elapsed: 0,
    solved: false,
    autoClear: localStorage.getItem(AUTO_CLEAR) === '1',
  };
  const timer = setInterval(() => {
    if (document.hidden || session.solved) return;
    session.elapsed++;
    const el = document.getElementById('timer');
    if (el) el.textContent = formatTime(session.elapsed);
  }, 1000);
  session.stopTimer = () => clearInterval(timer);
  renderGame();
}

function renderGame() {
  const { level, game } = session;
  const levelItems = game.veinItems.map((itemIndex, vein) => ({ vein, item: ITEMS[itemIndex], colour: VEIN_COLOURS[itemIndex] }));
  // The first mine of a new size introduces a rarer treasure.
  const firstOfSize = LEVELS.find((l) => l.size === level.size) === level;
  const newFind = level.size > 5 && firstOfSize ? ITEMS[level.size - 1] : null;

  app.innerHTML = `
    <section class="game">
      <div class="game-head">
        <button class="ghost" data-action="home" aria-label="Back to mines">← Mines</button>
        <div class="game-title">
          <h2>${esc(levelTitle(level))}</h2>
          <span class="muted">${game.size}×${game.size} · ${'◆'.repeat(level.tier)}${'◇'.repeat(4 - level.tier)}</span>
        </div>
        <span class="timer" id="timer" aria-label="Time">${formatTime(session.elapsed)}</span>
      </div>

      <div class="board-wrap">
        <div class="board" id="board" role="grid" aria-label="Mine grid" style="--n:${game.size}"></div>
      </div>

      <div class="hint-box" id="hint" aria-live="polite" hidden></div>

      <div class="controls">
        <button data-action="undo">Undo</button>
        <button data-action="hint">Hint</button>
        <button data-action="restart">Restart</button>
        <label class="toggle"><input type="checkbox" id="auto-clear" ${session.autoClear ? 'checked' : ''}/> Auto-rubble around digs</label>
      </div>

      <div class="legend" aria-label="What each vein hides">
        ${levelItems
          .map(
            ({ vein, item, colour }) => `
          <div class="legend-item" data-vein="${vein}" style="--vein:${colour.fill}">
            <span class="swatch"></span>
            <span class="item-icon">${item.icon}</span>
            <span>${esc(item.name)}</span>
          </div>`
          )
          .join('')}
      </div>
      ${newFind ? `<p class="new-find"><span class="item-icon">${newFind.icon}</span><span>A new treasure is buried in this mine: <strong>${esc(newFind.name)}</strong></span></p>` : ''}
    </section>
  `;
  buildBoard();
  bindBoard();
}

function buildBoard() {
  const { game } = session;
  const board = document.getElementById('board');
  const { size, regions } = game;
  const html = [];
  for (let i = 0; i < size * size; i++) {
    const r = Math.floor(i / size);
    const c = i % size;
    const v = regions[i];
    const colour = VEIN_COLOURS[game.veinItems[v]].fill;
    const edges = [
      r === 0 || regions[i - size] !== v ? 'bt' : '',
      r === size - 1 || regions[i + size] !== v ? 'bb' : '',
      c === 0 || regions[i - 1] !== v ? 'bl' : '',
      c === size - 1 || regions[i + 1] !== v ? 'br' : '',
    ].join(' ');
    html.push(
      `<button class="cell ${edges}" data-cell="${i}" role="gridcell" style="--vein:${colour}" aria-label="Row ${r + 1}, column ${c + 1}"></button>`
    );
  }
  board.innerHTML = html.join('');
  paintBoard();
}

function paintBoard() {
  const { game, marks, hint, solved } = session;
  const { bad, blocked } = findConflicts(game, marks);
  const focus = new Set(hint?.focus ?? []);
  const toClear = new Set(hint?.clear ?? []);
  const toPlace = new Set(hint?.place ?? []);
  document.querySelectorAll('#board .cell').forEach((el) => {
    const i = Number(el.dataset.cell);
    const m = marks[i];
    const item = ITEMS[game.veinItems[game.regions[i]]];
    el.classList.toggle('rubble', m === RUBBLE);
    el.classList.toggle('dug', m === DUG);
    el.classList.toggle('bad', bad.has(i));
    el.classList.toggle('blocked', blocked.has(i));
    el.classList.toggle('focus', focus.has(i));
    el.classList.toggle('suggest-clear', toClear.has(i));
    el.classList.toggle('suggest-dig', toPlace.has(i));
    el.innerHTML = m === DUG ? `<span class="item-icon">${item.icon}</span>` : m === RUBBLE ? `<span class="rubble-icon">${RUBBLE_ICON}</span>` : '';
    const r = Math.floor(i / game.size) + 1;
    const c = (i % game.size) + 1;
    el.setAttribute('aria-label', `Row ${r}, column ${c}, ${m === DUG ? item.name + ' dug' : m === RUBBLE ? 'rubble' : 'unknown'}`);
    el.disabled = solved;
  });
}

function setMarks(changes) {
  const { marks } = session;
  const real = changes.filter(([i, m]) => marks[i] !== m);
  if (!real.length) return;
  session.history.push(real.map(([i]) => [i, marks[i]]));
  for (const [i, m] of real) marks[i] = m;
  session.hint = null;
  showHint();
  paintBoard();
  checkWin();
}

function cycle(m) {
  return m === EMPTY ? RUBBLE : m === RUBBLE ? DUG : EMPTY;
}

function changesFor(i, next) {
  const changes = [[i, next]];
  if (next === DUG && session.autoClear) {
    const { game, marks } = session;
    const { size, regions } = game;
    const r = Math.floor(i / size);
    const c = i % size;
    for (let j = 0; j < size * size; j++) {
      if (j === i || marks[j] !== EMPTY) continue;
      const rr = Math.floor(j / size);
      const cc = j % size;
      if (rr === r || cc === c || regions[j] === regions[i] || (Math.abs(rr - r) <= 1 && Math.abs(cc - c) <= 1)) {
        changes.push([j, RUBBLE]);
      }
    }
  }
  return changes;
}

function bindBoard() {
  const board = document.getElementById('board');
  let drag = null; // { value, touched:Set }

  const cellAt = (x, y) => {
    const el = document.elementFromPoint(x, y)?.closest?.('.cell');
    return el && board.contains(el) ? Number(el.dataset.cell) : null;
  };

  board.addEventListener('pointerdown', (e) => {
    const i = cellAt(e.clientX, e.clientY);
    if (i === null || session.solved) return;
    e.preventDefault();
    const next = cycle(session.marks[i]);
    if (next === DUG) {
      setMarks(changesFor(i, next));
      return;
    }
    // Rubble or clear: start a drag that paints the same mark.
    drag = { value: next, touched: new Set([i]), changes: [[i, next]] };
    applyDragPreview(i, next);
    board.setPointerCapture(e.pointerId);
  });

  board.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const i = cellAt(e.clientX, e.clientY);
    if (i === null || drag.touched.has(i)) return;
    drag.touched.add(i);
    const current = session.marks[i];
    // Drags only move between empty and rubble; digs are left alone.
    if (current === DUG) return;
    if (drag.value === RUBBLE && current !== EMPTY) return;
    if (drag.value === EMPTY && current !== RUBBLE) return;
    drag.changes.push([i, drag.value]);
    applyDragPreview(i, drag.value);
  });

  const finish = () => {
    if (!drag) return;
    const { changes } = drag;
    drag = null;
    setMarks(changes);
  };
  board.addEventListener('pointerup', finish);
  board.addEventListener('pointercancel', finish);

  // Keyboard: Enter/Space cycles, R marks rubble, D digs, arrows move.
  board.addEventListener('keydown', (e) => {
    const el = e.target.closest('.cell');
    if (!el) return;
    const i = Number(el.dataset.cell);
    const n = session.game.size;
    const move = { ArrowUp: -n, ArrowDown: n, ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (move !== undefined) {
      const j = i + move;
      if (j >= 0 && j < n * n && !(move === -1 && i % n === 0) && !(move === 1 && i % n === n - 1)) {
        board.querySelector(`[data-cell="${j}"]`).focus();
      }
      e.preventDefault();
      return;
    }
    let next = null;
    if (e.key === 'Enter' || e.key === ' ') next = cycle(session.marks[i]);
    if (e.key === 'r' || e.key === 'x') next = session.marks[i] === RUBBLE ? EMPTY : RUBBLE;
    if (e.key === 'd') next = session.marks[i] === DUG ? EMPTY : DUG;
    if (e.key === 'Backspace' || e.key === 'Delete') next = EMPTY;
    if (next !== null) {
      e.preventDefault();
      setMarks(changesFor(i, next));
    }
  });
  // Mouse clicks are handled on pointerdown; stop the button's click from doing anything else.
  board.addEventListener('click', (e) => e.preventDefault());

  document.getElementById('auto-clear').addEventListener('change', (e) => {
    session.autoClear = e.target.checked;
    localStorage.setItem(AUTO_CLEAR, e.target.checked ? '1' : '0');
  });
}

function applyDragPreview(i, value) {
  const el = document.querySelector(`#board [data-cell="${i}"]`);
  if (!el) return;
  el.classList.toggle('rubble', value === RUBBLE);
  el.innerHTML = value === RUBBLE ? `<span class="rubble-icon">${RUBBLE_ICON}</span>` : '';
}

function undo() {
  const last = session.history.pop();
  if (!last) return;
  for (const [i, m] of last) session.marks[i] = m;
  session.hint = null;
  showHint();
  paintBoard();
}

function restart() {
  if (!session.marks.some((m) => m !== EMPTY)) return;
  session.history.push(session.marks.map((m, i) => [i, m]).filter(([, m]) => m !== EMPTY));
  session.marks.fill(EMPTY);
  session.hint = null;
  showHint();
  paintBoard();
}

function hint() {
  if (session.solved) return;
  const h = hintFor(session.game, session.marks);
  if (!h) return;
  session.hintsUsed++;
  session.hint = h;
  showHint();
  paintBoard();
}

function showHint() {
  const box = document.getElementById('hint');
  if (!box) return;
  const h = session.hint;
  if (!h) {
    box.hidden = true;
    box.innerHTML = '';
    return;
  }
  const canApply = h.fix || h.clear.length || h.place.length;
  box.hidden = false;
  box.className = `hint-box ${h.kind}`;
  box.innerHTML = `
    <p>${esc(h.text)}</p>
    <div class="hint-actions">
      ${canApply ? '<button class="primary small" data-action="apply-hint">Do it for me</button>' : ''}
      <button class="ghost small" data-action="dismiss-hint">Got it</button>
    </div>`;
}

function applyHint() {
  const h = session.hint;
  if (!h) return;
  const changes = [];
  if (h.fix) changes.push([h.fix.cell, h.fix.mark]);
  for (const i of h.clear) changes.push([i, RUBBLE]);
  for (const i of h.place) changes.push([i, DUG]);
  setMarks(changes);
}

async function checkWin() {
  if (session.solved || !isSolved(session.game, session.marks)) return;
  session.solved = true;
  session.stopTimer();
  const { level, game, elapsed, hintsUsed } = session;
  // Everything that isn't treasure turns to rubble, then the finds pop out.
  session.marks = session.marks.map((m) => (m === DUG ? DUG : RUBBLE));
  paintBoard();
  document.getElementById('board').classList.add('solved');
  progress = await saveLevelResult(level.id, { time: elapsed, hintsUsed });

  const finds = game.solution.map((i) => ITEMS[game.veinItems[game.regions[i]]]);
  const next = LEVELS.find((l) => l.id === level.id + 1);
  const areaDone = !next || next.area !== level.area;
  winDialog.innerHTML = `
    <h2>Mine cleared!</h2>
    <p class="muted">${esc(levelTitle(level))} · ${formatTime(elapsed)} · ${hintsUsed ? `${hintsUsed} hint${hintsUsed > 1 ? 's' : ''}` : 'no hints'}</p>
    <ul class="finds">
      ${finds.map((item, k) => `<li style="--d:${k * 90}ms"><span class="item-icon">${item.icon}</span>${esc(item.name)}</li>`).join('')}
    </ul>
    ${areaDone && next ? `<p class="unlock">New area unlocked: <strong>${esc(AREAS.find((a) => a.id === next.area).name)}</strong></p>` : ''}
    ${!next ? '<p class="unlock">You cleared every mine. Legendary digging.</p>' : ''}
    <div class="win-actions">
      <button class="ghost" data-action="home">Back to mines</button>
      ${next ? `<button class="primary" data-play="${next.id}">Next mine</button>` : ''}
    </div>`;
  setTimeout(() => winDialog.showModal(), 650);
}

// ---------- Wiring ----------

document.addEventListener('click', (e) => {
  const target = e.target.closest('[data-action], [data-play]');
  if (!target) return;
  if (target.dataset.play) {
    if (winDialog.open) winDialog.close();
    startLevel(Number(target.dataset.play));
    return;
  }
  const action = target.dataset.action;
  if (action === 'home') {
    if (winDialog.open) winDialog.close();
    renderHome();
  }
  if (action === 'howto') howto.showModal();
  if (!session) return;
  if (action === 'undo') undo();
  if (action === 'restart') restart();
  if (action === 'hint') hint();
  if (action === 'apply-hint') applyHint();
  if (action === 'dismiss-hint') {
    session.hint = null;
    showHint();
    paintBoard();
  }
});

document.addEventListener('keydown', (e) => {
  if (!session || e.target.closest('dialog')) return;
  if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
    e.preventDefault();
    undo();
  }
});

howto.addEventListener('close', () => localStorage.setItem(SEEN_HOWTO, '1'));

async function init() {
  document.getElementById('player-name').textContent = getCurrentUser().username;
  progress = await loadProgress();
  renderHome();
  if (!localStorage.getItem(SEEN_HOWTO)) howto.showModal();
}

init();
