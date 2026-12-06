import { DIFFICULTIES, UNLOCK_AT, levelInfo, firstLevelOfSize } from '../core/schedule.js';
import { EMPTY, RUBBLE, DUG, loadLevel, findConflicts, isSolved, hintFor, treasureOfVein } from '../core/game.js';
import {
  PRICES,
  STARTER_PACK,
  AD_LIMITS,
  completeLevel,
  canAfford,
  buy,
  usePowerUp,
  claimDaily,
  adsLeft,
  rewardAdWatched,
  shouldShowInterstitial,
  describeReward,
  blastLoot,
  lootValue,
  addReward,
  LIVES_PER_LEVEL,
  CONTINUE_PRICE,
} from '../core/economy.js';
import { ITEMS, ITEM_BY_ID, VEIN_COLOURS, RUBBLE_ICON, COMPASS_ICON, MAP_ICON, UI } from './items.js';
import { MINER_SCENE } from './miner.js';
import { RARE_BY_SIZE } from '../core/treasures.js';
import { loadPlayer, savePlayer } from '../services/progress.js';
import { getCurrentUser } from '../services/auth.js';
import { adsEnabled, showRewarded, showInterstitial, mountBanner } from '../services/ads.js';
import { play, initSound } from '../services/sound.js';
import { getSetting, setSetting } from '../services/settings.js';

const app = document.getElementById('app');
const howto = document.getElementById('howto');
const modal = document.getElementById('win');
const SEEN_HOWTO = 'minedoku.seenHowto';
const GOLD_ICON = ITEM_BY_ID.gold.icon;
const DIAMOND_ICON = ITEM_BY_ID.diamond.icon;

let player = null;
let session = null; // the level being played

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const formatTime = (sec) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
const today = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD in the player's time zone
const save = () => savePlayer(player);

// ---------- Level loading (built in a worker, cached) ----------

const levelCache = new Map();
let worker = null;
const waiting = new Map();

// Levels are cached per player, because every player has their own mines.
const cacheKey = (level) => `minedoku.level.${player.mineKey}.${level}`;

function getWorker() {
  if (worker) return worker;
  try {
    worker = new Worker(new URL('../core/worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = (e) => {
      const { level, data, error } = e.data;
      const cbs = waiting.get(level) || [];
      waiting.delete(level);
      if (data) {
        levelCache.set(level, data);
        try {
          localStorage.setItem(cacheKey(level), JSON.stringify(data));
        } catch {}
      }
      cbs.forEach(([resolve, reject]) => (data ? resolve(data) : reject(new Error(error))));
    };
  } catch {
    worker = null;
  }
  return worker;
}

function fetchLevel(level) {
  if (levelCache.has(level)) return Promise.resolve(levelCache.get(level));
  const stored = localStorage.getItem(cacheKey(level));
  if (stored) {
    try {
      const data = JSON.parse(stored);
      levelCache.set(level, data);
      return Promise.resolve(data);
    } catch {}
  }
  return new Promise((resolve, reject) => {
    const w = getWorker();
    if (!w) {
      // No worker support: build on the main thread.
      import('../core/build-level.js').then(({ buildLevel }) => {
        const data = buildLevel(level, player.mineKey);
        levelCache.set(level, data);
        resolve(data);
      }, reject);
      return;
    }
    if (!waiting.has(level)) {
      waiting.set(level, []);
      w.postMessage({ level, key: player.mineKey });
    }
    waiting.get(level).push([resolve, reject]);
  });
}

// Drops cached mines from older versions and from levels already cleared.
function pruneLevelCache() {
  const keep = `minedoku.level.${player.mineKey}.`;
  for (let k = localStorage.length - 1; k >= 0; k--) {
    const name = localStorage.key(k);
    if (!name?.startsWith('minedoku.level.')) continue;
    const level = Number(name.slice(keep.length));
    if (!name.startsWith(keep) || level < player.level - 1) localStorage.removeItem(name);
  }
}

// ---------- Shared bits ----------

function walletHtml() {
  return `
    <div class="wallet" aria-label="Your treasure">
      <span class="pill" title="Gold"><span class="item-icon">${GOLD_ICON}</span><b id="w-gold">${player.gold}</b></span>
      <span class="pill" title="Diamonds"><span class="item-icon">${DIAMOND_ICON}</span><b id="w-diamonds">${player.diamonds}</b></span>
    </div>`;
}

function refreshWallet() {
  const set = (id, v) => {
    const el = document.getElementById(id);
    if (el) el.textContent = v;
  };
  set('w-gold', player.gold);
  set('w-diamonds', player.diamonds);
  set('c-count', player.compasses);
  set('m-count', player.maps);
  set('h-compasses', player.compasses);
  set('h-maps', player.maps);
}

function toast(text) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = text;
  document.body.appendChild(el);
  setTimeout(() => el.classList.add('out'), 2200);
  setTimeout(() => el.remove(), 2700);
}

function openModal(html) {
  modal.innerHTML = html;
  if (!modal.open) modal.showModal();
}

// ---------- Home ----------

// The landing page: one scene and one action.
function renderHome() {
  session?.stopTimer?.();
  session = null;
  document.body.classList.add('on-landing');
  const level = player.level;

  app.innerHTML = `
    <section class="landing">
      <div class="scene">${MINER_SCENE}</div>
      <div class="landing-copy">
        <h1>Something is buried down here</h1>
        <p>One treasure in every row, column and colour. Work out where, then dig.</p>
        <div class="landing-actions">
          <button class="primary big" data-play="${level}">
            <span class="ui-icon">${UI.play}</span>${player.cleared ? `Continue level ${level}` : 'Start digging'}
          </button>
        </div>
        <div class="landing-wallet">${walletHtml()}</div>
      </div>
    </section>
  `;
}

// The daily chest opens itself the first time a player starts a level each day.
function openDailyChest() {
  const got = claimDaily(player, today());
  if (!got) return;
  save();
  play('reward');
  toast(`Daily chest, day ${got.day} of 7: ${describeReward(got.reward)}`);
}

function openSettings() {
  const row = (key, label, note) => `
    <label class="setting">
      <span><strong>${label}</strong><span class="muted">${note}</span></span>
      <input type="checkbox" class="switch" data-setting="${key}" ${getSetting(key) ? 'checked' : ''} />
    </label>`;
  openModal(`
    <h2>Settings</h2>
    <div class="settings">
      ${row('sound', 'Sound effects', 'Digs, finds and blasts')}
      ${row('music', 'Music', 'Quiet background music')}
      ${row('autoCross', 'Auto-cross around finds', 'Crosses out the row, column, colour and 8 boxes around each find')}
    </div>
    <h3 class="settings-sub">Your finds</h3>
    <ul class="finds-strip">
      ${ITEMS.map((item) => {
        const n = player.finds[item.id] || 0;
        return `<li class="${n ? '' : 'undiscovered'}" title="${n ? esc(item.name) : 'Not found yet'}"><span class="item-icon">${item.icon}</span><span>${n}</span></li>`;
      }).join('')}
    </ul>
    <div class="win-actions">
      <button class="ghost" data-action="howto">How to play</button>
      <button class="primary" data-action="close-modal">Done</button>
    </div>`);
}

document.addEventListener('change', (e) => {
  const key = e.target.dataset?.setting;
  if (!key) return;
  setSetting(key, e.target.checked);
  if (key === 'sound' && e.target.checked) play('tap');
});

function welcome() {
  openModal(`
    <h2>Your starter kit</h2>
    <p class="muted">Everything you need for your first mines.</p>
    <ul class="finds">
      <li><span class="item-icon">${COMPASS_ICON}</span>${STARTER_PACK.compasses} Compasses</li>
      <li><span class="item-icon">${MAP_ICON}</span>${STARTER_PACK.maps} Treasure Map</li>
    </ul>
    <p class="muted">Clear mines to earn gold and diamonds, open the daily chest, and unlock deeper layers.</p>
    <div class="win-actions"><button class="primary" data-action="close-modal">Start</button></div>`);
}

// ---------- Game ----------

async function startLevel(levelNumber) {
  if (levelNumber > player.level) levelNumber = player.level;
  document.body.classList.remove('on-landing');
  openDailyChest();
  session?.stopTimer?.();
  session = null;
  const info = levelInfo(levelNumber);
  app.innerHTML = `<section class="loading"><p>Preparing level ${levelNumber}</p><span class="loading-bar"><span></span></span></section>`;
  let data;
  try {
    data = await fetchLevel(levelNumber);
  } catch (err) {
    app.innerHTML = `<section class="loading"><p>Couldn't build this mine. ${esc(err.message)}</p><button data-action="home">Back</button></section>`;
    return;
  }
  const game = loadLevel(data);
  const n = game.size * game.size;
  session = {
    levelNumber,
    info,
    game,
    marks: new Array(n).fill(EMPTY),
    revealed: new Set(),
    history: [],
    usedPowerUps: 0,
    lives: LIVES_PER_LEVEL,
    hint: null,
    mapMode: false,
    elapsed: 0,
    solved: false,
  };
  const timer = setInterval(() => {
    if (document.hidden || !session || session.solved) return;
    session.elapsed++;
    const el = document.getElementById('timer');
    if (el) el.textContent = formatTime(session.elapsed);
  }, 1000);
  session.stopTimer = () => clearInterval(timer);
  renderGame();
  // Get the next mine ready in the background.
  fetchLevel(levelNumber + 1).catch(() => {});
}

function renderGame() {
  const { levelNumber, info, game } = session;
  const levelItems = game.veinItems.map((id, vein) => ({ vein, item: ITEM_BY_ID[id], colour: VEIN_COLOURS[game.veinColours[vein]] }));
  const newFind = RARE_BY_SIZE[game.size] && firstLevelOfSize(game.size, levelNumber) === levelNumber ? ITEM_BY_ID[RARE_BY_SIZE[game.size]] : null;

  app.innerHTML = `
    <section class="game">
      <div class="game-head">
        <button class="round" data-action="home" aria-label="Back to home"><span class="ui-icon">${UI.back}</span></button>
        <div class="stat"><span class="muted">Level</span><b>${levelNumber}</b></div>
        <div class="stat"><span class="muted">Layer</span><b class="diff diff-${DIFFICULTIES.indexOf(info.difficulty)}">${esc(info.difficulty.name)}</b></div>
        <div class="stat"><span class="muted">Time</span><b id="timer">${formatTime(session.elapsed)}</b></div>
      </div>
      <div class="status-bar">
        <span class="lives" id="lives" aria-label="Lives">${livesHtml()}</span>
        ${walletHtml()}
      </div>

      <div class="rule-chips" aria-label="Rules">
        <span>1 treasure per colour</span>
        <span>1 per row and column</span>
        <span>Treasures never touch</span>
      </div>

      <div class="board-wrap">
        <div class="board" id="board" role="grid" aria-label="Mine grid" style="--n:${game.size}"></div>
      </div>

      <div class="hint-box" id="hint" aria-live="polite" hidden></div>

      <div class="powerups">
        <button class="powerup" data-action="compass" aria-label="Use a Compass">
          <span class="item-icon">${COMPASS_ICON}</span><span>Compass</span><span class="badge" id="h-compasses">${player.compasses}</span>
        </button>
        <button class="powerup" data-action="map" aria-label="Use a Treasure Map">
          <span class="item-icon">${MAP_ICON}</span><span>Treasure Map</span><span class="badge" id="h-maps">${player.maps}</span>
        </button>
      </div>

      <div class="controls">
        <button data-action="undo">Undo</button>
        <button data-action="restart">Restart</button>
      </div>

      <div class="legend" aria-label="What each colour hides">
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
      <div class="banner-slot" id="banner"></div>
    </section>
  `;
  buildBoard();
  bindBoard();
  mountBanner(document.getElementById('banner'));
}

function buildBoard() {
  const { game } = session;
  const board = document.getElementById('board');
  const { size, regions } = game;
  const html = [];
  for (let i = 0; i < size * size; i++) {
    const r = Math.floor(i / size);
    const c = i % size;
    const colour = VEIN_COLOURS[game.veinColours[regions[i]]].fill;
    html.push(
      `<button class="cell" data-cell="${i}" role="gridcell" style="--vein:${colour}" aria-label="Row ${r + 1}, column ${c + 1}"></button>`
    );
  }
  board.innerHTML = html.join('');
  paintBoard();
}

function paintBoard() {
  const { game, marks, hint, solved, revealed, mapMode } = session;
  const { bad, blocked } = findConflicts(game, marks);
  const focus = new Set(hint?.focus ?? []);
  const toClear = new Set(hint?.clear ?? []);
  const toPlace = new Set(hint?.place ?? []);
  document.getElementById('board')?.classList.toggle('map-mode', mapMode);
  document.querySelectorAll('#board .cell').forEach((el) => {
    const i = Number(el.dataset.cell);
    const m = marks[i];
    const item = ITEM_BY_ID[game.veinItems[game.regions[i]]];
    el.classList.toggle('rubble', m === RUBBLE);
    el.classList.toggle('dug', m === DUG);
    el.classList.toggle('revealed', revealed.has(i));
    el.classList.toggle('bad', bad.has(i));
    el.classList.toggle('blocked', blocked.has(i));
    el.classList.toggle('focus', focus.has(i));
    el.classList.toggle('suggest-clear', toClear.has(i));
    el.classList.toggle('suggest-dig', toPlace.has(i));
    el.innerHTML = m === DUG ? `<span class="item-icon">${item.icon}</span>` : m === RUBBLE ? `<span class="rubble-icon">${RUBBLE_ICON}</span>` : '';
    const r = Math.floor(i / game.size) + 1;
    const c = (i % game.size) + 1;
    el.setAttribute('aria-label', `Row ${r}, column ${c}, ${m === DUG ? item.name + ' found' : m === RUBBLE ? 'crossed out' : 'unknown'}`);
    el.disabled = solved;
  });
}

function setMarks(changes) {
  const { marks } = session;
  const real = changes.filter(([i, m]) => marks[i] !== m && !(session.revealed.has(i) && m !== DUG));
  if (!real.length) return;
  session.history.push(real.map(([i]) => [i, marks[i]]));
  for (const [i, m] of real) marks[i] = m;
  session.hint = null;
  showHint();
  paintBoard();
  checkWin();
}

const cycle = (m) => (m === EMPTY ? RUBBLE : m === RUBBLE ? DUG : EMPTY);

// When a treasure is found, its row, column, colour and the 8 boxes around it can be crossed out.
function crossAround(i) {
  const { game, marks } = session;
  const { size, regions } = game;
  const r = Math.floor(i / size);
  const c = i % size;
  const changes = [];
  for (let j = 0; j < size * size; j++) {
    if (j === i || marks[j] !== EMPTY) continue;
    const rr = Math.floor(j / size);
    const cc = j % size;
    if (rr === r || cc === c || regions[j] === regions[i] || (Math.abs(rr - r) <= 1 && Math.abs(cc - c) <= 1)) {
      changes.push([j, RUBBLE]);
    }
  }
  return changes;
}

function livesHtml() {
  const lives = session?.lives ?? LIVES_PER_LEVEL;
  return Array.from({ length: LIVES_PER_LEVEL }, (_, k) => `<span class="heart ${k < lives ? '' : 'lost'}">${UI.heart}</span>`).join('');
}

// A dig the player makes by hand. Digging where there is no treasure costs a life.
function dig(i, next) {
  if (next === DUG && !session.game.solution.includes(i)) return wrongDig(i);
  setMarks(changesFor(i, next));
  if (next === DUG) celebrate(i);
  else if (next === RUBBLE) play('cross');
  else play('tap');
}

// Encouraging words when a treasure is found.
const CHEERS = ['Nice find', 'Impressive', 'Great eye', 'Fantastic', 'Sharp thinking', 'Spot on', 'Brilliant', 'Well read'];
let cheerIndex = 0;

function celebrate(i) {
  if (session.solved) return;
  const { game } = session;
  const id = game.veinItems[game.regions[i]];
  const rare = id === 'diamond' || id === 'ruby' || id === 'fossil';
  play(rare ? 'rare' : 'find');
  const found = game.solution.filter((j) => session.marks[j] === DUG).length;
  const text = rare ? `Rare find: ${ITEM_BY_ID[id].name}` : found === game.size - 1 ? 'One left' : CHEERS[cheerIndex++ % CHEERS.length];
  const cell = document.querySelector(`#board [data-cell="${i}"]`);
  const wrap = document.querySelector('.board-wrap');
  if (!cell || !wrap) return;
  const a = cell.getBoundingClientRect();
  const b = wrap.getBoundingClientRect();
  const tag = document.createElement('span');
  tag.className = 'cheer';
  tag.textContent = text;
  tag.style.left = `${a.left - b.left + a.width / 2}px`;
  tag.style.top = `${a.top - b.top}px`;
  wrap.appendChild(tag);
  setTimeout(() => tag.remove(), 1300);
}

function wrongDig(i) {
  play('wrong');
  session.lives--;
  session.history = session.history.filter((step) => !step.some(([j]) => j === i));
  session.marks[i] = RUBBLE;
  session.hint = null;
  showHint();
  paintBoard();
  const el = document.querySelector(`#board [data-cell="${i}"]`);
  el?.classList.add('miss');
  setTimeout(() => el?.classList.remove('miss'), 500);
  const lives = document.getElementById('lives');
  if (lives) lives.innerHTML = livesHtml();
  if (session.lives <= 0) setTimeout(outOfLives, 450);
  else toast(`Nothing buried there. ${session.lives} ${session.lives === 1 ? 'life' : 'lives'} left`);
}

function outOfLives() {
  const left = adsLeft(player, today());
  const canPay = player.diamonds >= CONTINUE_PRICE.diamonds;
  openModal(`
    <h2>Out of lives</h2>
    <p class="muted">Three wrong digs on this level. Keep your progress with one more life, or start the level again.</p>
    <div class="win-actions column">
      ${adsEnabled() && left.life > 0 ? '<button class="primary" data-action="ad-life">Watch an ad for 1 life</button>' : ''}
      <button ${adsEnabled() && left.life > 0 ? '' : 'class="primary"'} data-action="buy-life" ${canPay ? '' : 'disabled'}>
        Use ${CONTINUE_PRICE.diamonds} diamond for 1 life
      </button>
      <button class="ghost" data-action="retry">Restart level</button>
    </div>`);
}

function addLife() {
  session.lives = Math.min(LIVES_PER_LEVEL, session.lives + 1);
  const lives = document.getElementById('lives');
  if (lives) lives.innerHTML = livesHtml();
}

function changesFor(i, next) {
  const changes = [[i, next]];
  if (next === DUG && getSetting('autoCross')) changes.push(...crossAround(i));
  return changes;
}

function bindBoard() {
  const board = document.getElementById('board');
  let drag = null;

  const cellAt = (x, y) => {
    const el = document.elementFromPoint(x, y)?.closest?.('.cell');
    return el && board.contains(el) ? Number(el.dataset.cell) : null;
  };

  board.addEventListener('pointerdown', (e) => {
    const i = cellAt(e.clientX, e.clientY);
    if (i === null || session.solved) return;
    e.preventDefault();
    if (session.mapMode) {
      useMapOn(i);
      return;
    }
    if (session.revealed.has(i)) return;
    if (session.lives <= 0) return outOfLives();
    const next = cycle(session.marks[i]);
    if (next === DUG) {
      dig(i, next);
      return;
    }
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
    if (session.mapMode && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      useMapOn(i);
      return;
    }
    if (session.revealed.has(i)) return;
    let next = null;
    if (e.key === 'Enter' || e.key === ' ') next = cycle(session.marks[i]);
    if (e.key === 'r' || e.key === 'x') next = session.marks[i] === RUBBLE ? EMPTY : RUBBLE;
    if (e.key === 'd') next = session.marks[i] === DUG ? EMPTY : DUG;
    if (e.key === 'Backspace' || e.key === 'Delete') next = EMPTY;
    if (next !== null) {
      e.preventDefault();
      if (session.lives <= 0) return outOfLives();
      dig(i, next);
    }
  });
  board.addEventListener('click', (e) => e.preventDefault());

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
  for (const [i, m] of last) if (!session.revealed.has(i)) session.marks[i] = m;
  session.hint = null;
  showHint();
  paintBoard();
}

function restart() {
  const keep = (i) => session.revealed.has(i);
  if (!session.marks.some((m, i) => m !== EMPTY && !keep(i))) return;
  session.history.push(session.marks.map((m, i) => [i, m]).filter(([i, m]) => m !== EMPTY && !keep(i)));
  session.marks = session.marks.map((m, i) => (keep(i) ? m : EMPTY));
  session.hint = null;
  showHint();
  paintBoard();
}

// ---------- Power-ups ----------

function outOf(kind) {
  const isCompass = kind === 'compass';
  const left = adsLeft(player, today());
  const affordable = canAfford(player, kind);
  const price = isCompass ? `${PRICES.compass.gold} gold` : `${PRICES.map.diamonds} diamonds`;
  openModal(`
    <h2>Out of ${isCompass ? 'Compasses' : 'Treasure Maps'}</h2>
    <p class="muted">${
      isCompass
        ? 'A Compass shows your next move and explains it.'
        : "A Treasure Map shows where one colour's treasure is buried. They're rare, so save them for tough mines."
    }</p>
    <div class="win-actions column">
      <button class="primary" data-action="buy-${kind}-use" ${affordable ? '' : 'disabled'}>Buy one for ${price}</button>
      ${
        isCompass && adsEnabled() && left.compass > 0
          ? `<button data-action="ad-compass-use">Watch an ad for a free one (${left.compass} left today)</button>`
          : ''
      }
      ${affordable ? '' : `<p class="muted small">You have ${player.gold} gold and ${player.diamonds} diamonds. Clear more mines to earn more.</p>`}
      <button class="ghost" data-action="close-modal">Not now</button>
    </div>`);
}

function useCompass() {
  if (session.solved) return;
  const h = hintFor(session.game, session.marks);
  if (!h) return;
  if (!usePowerUp(player, 'compass')) return outOf('compass');
  save();
  refreshWallet();
  session.usedPowerUps++;
  play('hint');
  session.hint = h;
  showHint();
  paintBoard();
}

function startMap() {
  if (session.solved) return;
  if (session.mapMode) {
    session.mapMode = false;
    session.hint = null;
    showHint();
    paintBoard();
    return;
  }
  if (player.maps <= 0) return outOf('map');
  session.mapMode = true;
  session.hint = { kind: 'map', text: 'Tap any colour to reveal where its treasure is buried.', focus: [], clear: [], place: [] };
  showHint();
  paintBoard();
}

function useMapOn(i) {
  const { game, marks } = session;
  const vein = game.regions[i];
  const spot = treasureOfVein(game, vein);
  session.mapMode = false;
  if (marks[spot] === DUG) {
    session.hint = { kind: 'map', text: "You've already found this colour's treasure. Pick another colour.", focus: [], clear: [], place: [] };
    session.mapMode = true;
    showHint();
    paintBoard();
    return;
  }
  if (!usePowerUp(player, 'map')) return outOf('map');
  save();
  refreshWallet();
  session.usedPowerUps++;
  session.revealed.add(spot);
  session.hint = null;
  setMarks([[spot, DUG], ...(getSetting('autoCross') ? crossAround(spot) : [])]);
  celebrate(spot);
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
  const canApply = h.kind !== 'map' && (h.fix || h.clear.length || h.place.length);
  box.hidden = false;
  box.className = `hint-box ${h.kind}`;
  box.innerHTML = `
    <p>${esc(h.text)}</p>
    <div class="hint-actions">
      ${canApply ? '<button class="primary small" data-action="apply-hint">Do it for me</button>' : ''}
      <button class="ghost small" data-action="dismiss-hint">${h.kind === 'map' ? 'Cancel' : 'Got it'}</button>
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
  if (h.place.length) celebrate(h.place[0]);
  else play('cross');
}

// ---------- Winning ----------

async function checkWin() {
  if (session.solved || !isSolved(session.game, session.marks)) return;
  session.solved = true;
  session.mapMode = false;
  session.stopTimer();
  const { levelNumber, info, game, elapsed, usedPowerUps } = session;
  session.marks = session.marks.map((m) => (m === DUG ? DUG : RUBBLE));
  paintBoard();
  document.getElementById('board').classList.add('solved');

  const finds = game.solution.map((i) => ITEM_BY_ID[game.veinItems[game.regions[i]]]);
  const { reward, gift } = completeLevel(player, {
    level: levelNumber,
    time: elapsed,
    usedPowerUps: usedPowerUps > 0,
    items: finds.map((f) => f.id),
  });
  // The Dynamite blows up and collects any loose gold or gems in the 8 boxes around it.
  const dynamiteCell = game.solution.find((i) => game.veinItems[game.regions[i]] === 'dynamite');
  const loot = blastLoot(levelNumber, game.size, dynamiteCell, player.mineKey);
  const lootTotal = lootValue(loot);
  addReward(player, lootTotal);
  await save();
  refreshWallet();
  session.reward = reward;
  const blastDone = playDynamite(dynamiteCell, loot);

  const nextNumber = levelNumber + 1;
  const nextInfo = levelInfo(nextNumber);
  const newLayer = nextInfo.difficulty !== info.difficulty && UNLOCK_AT.includes(nextNumber) ? nextInfo.difficulty : null;
  const left = adsLeft(player, today());

  await blastDone;
  play('win');
  setTimeout(
    () =>
      openModal(`
    <h2>Mine cleared</h2>
    <p class="muted">Level ${levelNumber} · ${esc(info.difficulty.name)} · ${formatTime(elapsed)}</p>
    <ul class="finds">
      ${finds.map((item, k) => `<li style="--d:${k * 90}ms"><span class="item-icon">${item.icon}</span>${esc(item.name)}</li>`).join('')}
    </ul>
    <div class="earned">
      <span class="pill big"><span class="item-icon">${GOLD_ICON}</span>+<b id="earned-gold">${reward.gold}</b></span>
      ${reward.diamonds ? `<span class="pill big"><span class="item-icon">${DIAMOND_ICON}</span>+${reward.diamonds}</span>` : ''}
    </div>
    ${reward.perfect ? '<p class="small muted">Includes a bonus for clearing it without power-ups.</p>' : ''}
    <p class="loot-note"><span class="item-icon">${ITEM_BY_ID.dynamite.icon}</span>${
      loot.length
        ? `Blast yield: <strong>${esc(describeReward(lootTotal).replace('diamond', 'gem'))}</strong> from around the Dynamite`
        : 'Blast yield: nothing loose around the Dynamite this time'
    }</p>
    ${gift ? `<p class="unlock">Level gift: <strong>${esc(describeReward(gift))}</strong></p>` : ''}
    ${newLayer ? `<p class="unlock">New layer reached: <strong>${esc(newLayer.name)}</strong></p>` : ''}
    <div class="win-actions column">
      <button class="primary blast-button" data-action="next"><span class="item-icon">${ITEM_BY_ID.dynamite.icon}</span>Blast through to level ${nextNumber}</button>
      ${
        adsEnabled() && left.doubleGold > 0
          ? `<button data-action="ad-double" id="ad-double">Watch an ad to double your gold</button>`
          : ''
      }
      <button class="ghost" data-action="home">Home</button>
    </div>`),
    300
  );
}

// Blows up the Dynamite on the board and pops out any loot around it.
function playDynamite(cell, loot) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const board = document.getElementById('board');
  const at = (i) => board?.querySelector(`[data-cell="${i}"]`);
  return new Promise((resolve) => {
    setTimeout(() => {
      at(cell)?.classList.add('exploding');
      play('blast');
      setTimeout(() => {
        if (loot.length) play('coin');
        loot.forEach(({ cell: i, kind }, k) => {
          const el = at(i);
          if (!el) return;
          el.classList.add('loot');
          el.style.setProperty('--d', `${k * 120}ms`);
          el.innerHTML = `<span class="item-icon">${kind === 'gem' ? DIAMOND_ICON : GOLD_ICON}</span><span class="loot-amount">${
            kind === 'gem' ? '+1' : '+5'
          }</span>`;
          el.setAttribute('aria-label', kind === 'gem' ? 'Loose gem, +1 diamond' : 'Gold nugget, +5 gold');
        });
        setTimeout(resolve, reduce ? 200 : 900 + loot.length * 120);
      }, reduce ? 100 : 450);
    }, reduce ? 100 : 500);
  });
}

// Dynamite blast that opens the way to the next level: a flash of light,
// a shake, dust settling, then the next level's name.
function blast(levelNumber) {
  return new Promise((resolve) => {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const info = levelInfo(levelNumber);
    const overlay = document.createElement('div');
    overlay.className = 'blast';
    const dust = Array.from({ length: 18 }, (_, k) => {
      const angle = (k / 18) * Math.PI * 2 + (k % 2) * 0.17;
      const dist = 90 + (k % 4) * 45;
      return `<span class="dust" style="--x:${Math.round(Math.cos(angle) * dist)}px;--y:${Math.round(Math.sin(angle) * dist)}px;--s:${(0.5 + (k % 3) * 0.35).toFixed(2)}"></span>`;
    }).join('');
    overlay.innerHTML = `
      <div class="flash"></div>
      ${dust}
      <div class="blast-title">
        <span class="muted-light">${esc(info.difficulty.name)}</span>
        <strong>Level ${levelNumber}</strong>
      </div>`;
    document.body.appendChild(overlay);
    document.querySelector('main')?.classList.add('shake');
    setTimeout(() => document.querySelector('main')?.classList.remove('shake'), 500);
    setTimeout(() => {
      overlay.classList.add('out');
      setTimeout(() => {
        overlay.remove();
        resolve();
      }, 250);
    }, reduce ? 300 : 1300);
  });
}

async function goNext() {
  if (modal.open) modal.close();
  const next = player.level;
  fetchLevel(next).catch(() => {});
  play('blast');
  await blast(next);
  if (shouldShowInterstitial(player, next)) {
    player.lastInterstitialLevel = next;
    save();
    await showInterstitial();
  }
  startLevel(next);
}

// ---------- Wiring ----------

async function onAction(action, target) {
  switch (action) {
    case 'home':
      if (modal.open) modal.close();
      return renderHome();
    case 'howto':
      if (modal.open) modal.close();
      return howto.showModal();
    case 'settings':
      return openSettings();
    case 'close-modal':
      return modal.close();
    case 'buy-compass-use':
    case 'buy-map-use': {
      const kind = action === 'buy-compass-use' ? 'compass' : 'map';
      if (!buy(player, kind)) return;
      await save();
      modal.close();
      refreshWallet();
      return kind === 'compass' ? useCompass() : startMap();
    }
    case 'ad-compass-use': {
      if (modal.open) modal.close();
      const watched = await showRewarded('compass');
      if (watched && rewardAdWatched(player, today(), 'compass')) {
        await save();
        toast('Free Compass added');
      }
      if (!session) return renderHome();
      refreshWallet();
      if (watched) useCompass();
      return;
    }
    case 'ad-double': {
      target.disabled = true;
      const amount = session?.reward?.gold || 0;
      modal.close();
      const watched = await showRewarded('doubleGold');
      if (watched && rewardAdWatched(player, today(), 'doubleGold', amount)) {
        await save();
        toast(`+${amount} more gold`);
        document.getElementById('ad-double')?.remove();
        const el = document.getElementById('earned-gold');
        if (el) el.textContent = amount * 2;
      }
      if (modal.innerHTML) modal.showModal();
      return;
    }
    case 'next':
      return goNext();
    case 'ad-life': {
      modal.close();
      const watched = await showRewarded('life');
      if (watched && rewardAdWatched(player, today(), 'life')) {
        await save();
        addLife();
        toast('1 life added');
      } else if (session && session.lives <= 0) outOfLives();
      return;
    }
    case 'buy-life': {
      if (player.diamonds < CONTINUE_PRICE.diamonds) return;
      player.diamonds -= CONTINUE_PRICE.diamonds;
      await save();
      refreshWallet();
      modal.close();
      addLife();
      return;
    }
    case 'retry':
      if (modal.open) modal.close();
      return startLevel(session?.levelNumber ?? player.level);
  }
  if (!session) return;
  switch (action) {
    case 'undo':
      return undo();
    case 'restart':
      return restart();
    case 'compass':
      return useCompass();
    case 'map':
      return startMap();
    case 'apply-hint':
      return applyHint();
    case 'dismiss-hint':
      session.hint = null;
      session.mapMode = false;
      showHint();
      return paintBoard();
  }
}

document.addEventListener('click', (e) => {
  const target = e.target.closest('[data-action], [data-play]');
  if (!target || target.disabled) return;
  if (target.dataset.play) {
    if (modal.open) modal.close();
    startLevel(Number(target.dataset.play));
    return;
  }
  onAction(target.dataset.action, target);
});

document.addEventListener('keydown', (e) => {
  if (!session || e.target.closest('dialog')) return;
  if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
    e.preventDefault();
    undo();
  }
  if (e.key === 'Escape' && session.mapMode) {
    session.mapMode = false;
    session.hint = null;
    showHint();
    paintBoard();
  }
});

howto.addEventListener('close', () => {
  localStorage.setItem(SEEN_HOWTO, '1');
  if (player.isNew) {
    player.isNew = false;
    welcome();
  }
});

async function init() {
  initSound();
  document.getElementById('player-name').textContent = getCurrentUser().username;
  player = await loadPlayer();
  await save(); // also stores the mine key for players from before it existed
  pruneLevelCache();
  renderHome();
  // Start building the next mine straight away.
  fetchLevel(player.level).catch(() => {});
  if (!localStorage.getItem(SEEN_HOWTO)) howto.showModal();
  else if (player.isNew) {
    player.isNew = false;
    welcome();
  }
}

init();
