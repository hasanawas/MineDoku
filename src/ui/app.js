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
  claimBreakthrough,
  SHOP,
  SHOP_BY_ID,
  canBuy,
  buyShopItem,
  equip,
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
import { commentate, stopNarration, preloadVoice } from '../services/voice.js';
import { howToHtml, mountWalkthrough } from './tutorial.js';

const app = document.getElementById('app');
const howto = document.getElementById('howto');
const modal = document.getElementById('win');
const SEEN_HOWTO = 'minedoku.seenHowto';
let GOLD_ICON = ITEM_BY_ID.gold.icon;
let DIAMOND_ICON = ITEM_BY_ID.diamond.icon;
let COMPASS = COMPASS_ICON;
let MAP = MAP_ICON;
const ART = {}; // item id -> 3D render (data URL), when WebGL is available
let mine = null; // the 3D mine on the landing page
let threeOk = true;

// Renders extra 3D pictures (shop items) the first time they are needed.
async function ensureArt(ids) {
  const missing = ids.filter((id) => !ART[id]);
  if (!missing.length || !threeOk) return;
  try {
    const { renderArt } = await import('../three/art.js');
    Object.assign(ART, renderArt(missing));
  } catch {}
}

// Renders every treasure as a 3D object and swaps the flat icons for them.
async function loadArt() {
  try {
    const { renderArt } = await import('../three/art.js');
    Object.assign(ART, renderArt([...ITEMS.map((i) => i.id), 'compass', 'map', 'heart']));
  } catch (err) {
    threeOk = false;
    console.warn('3D art unavailable, using flat icons', err);
    return;
  }
  const img = (id, alt = '') => `<img src="${ART[id]}" alt="${alt}" draggable="false" />`;
  for (const item of ITEMS) if (ART[item.id]) item.icon = img(item.id);
  GOLD_ICON = ITEM_BY_ID.gold.icon;
  DIAMOND_ICON = ITEM_BY_ID.diamond.icon;
  if (ART.compass) COMPASS = img('compass');
  if (ART.map) MAP = img('map');
  const mark = document.querySelector('.brand-mark');
  if (mark && ART.diamond) mark.outerHTML = `<img class="brand-mark" src="${ART.diamond}" alt="" />`;
}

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

// The three rules as tiny pictures, so no reading is needed.
const PIC_GEM = (x, y) => `<g transform="translate(${x} ${y})"><path d="M0 -4.2 3.6 -1.2 0 4.4 -3.6 -1.2Z" fill="#7fd3ff" stroke="#123049" stroke-width="1"/><path d="M-3.6 -1.2H3.6" stroke="#123049" stroke-width=".7"/></g>`;
const PIC_X = (x, y) => `<path d="M${x - 2.6} ${y - 2.6}l5.2 5.2m0-5.2-5.2 5.2" stroke="#3a2412" stroke-width="1.6" stroke-linecap="round" opacity=".75"/>`;
const picGrid = (fill) => {
  let out = '';
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) out += `<rect x="${2 + c * 11}" y="${2 + r * 11}" width="10" height="10" rx="2.2" fill="${fill(r, c)}"/>`;
  return out;
};
const RULE_PICS = {
  // One colour (green, an L shape) holds a single treasure; the rest of it is crossed.
  colour: `<svg viewBox="0 0 48 48">${picGrid((r, c) => ((c === 1 && r <= 2) || (r === 2 && c <= 2) ? '#86D9A0' : '#4a3a2e'))}${PIC_GEM(18, 7)}${PIC_X(18, 18)}${PIC_X(18, 29)}${PIC_X(7, 29)}${PIC_X(29, 29)}</svg>`,
  // A row and a column, each with one treasure where they cross.
  line: `<svg viewBox="0 0 48 48">${picGrid((r, c) => (r === 2 || c === 1 ? '#FFD25A' : '#4a3a2e'))}${PIC_GEM(18, 29)}${[0, 2, 3].map((c) => PIC_X(7 + 11 * c, 29)).join('')}${[0, 1, 3].map((r) => PIC_X(18, 7 + 11 * r)).join('')}</svg>`,
  // A find: all 8 boxes around it are crossed out.
  around: `<svg viewBox="0 0 48 48">${picGrid((r, c) => (r >= 0 && r <= 2 && c >= 0 && c <= 2 ? (r === 1 && c === 1 ? '#FFD25A' : '#6b5a4c') : '#4a3a2e'))}${PIC_GEM(18, 18)}${[0, 1, 2].flatMap((r) => [0, 1, 2].filter((c) => r !== 1 || c !== 1).map((c) => PIC_X(7 + 11 * c, 7 + 11 * r))).join('')}</svg>`,
  // Two treasures side by side are not allowed.
  touch: `<svg viewBox="0 0 48 48">${picGrid((r, c) => (r >= 1 && r <= 2 && c >= 1 && c <= 2 ? '#86D9A0' : '#4a3a2e'))}${PIC_GEM(18, 18)}${PIC_GEM(29, 29)}<circle cx="24" cy="24" r="16" fill="none" stroke="#e5484d" stroke-width="2.6"/><path d="M12.7 35.3 35.3 12.7" stroke="#e5484d" stroke-width="2.6"/></svg>`,
};
const UNDO_ICON = `<svg viewBox="0 0 24 24"><path d="M9 14 4 9l5-5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>`;

function walletHtml() {
  return `
    <button class="wallet" data-action="shop" aria-label="Your treasure. Open the shop">
      <span class="pill" title="Gold"><span class="item-icon">${GOLD_ICON}</span><b id="w-gold">${player.gold}</b></span>
      <span class="pill" title="Diamonds"><span class="item-icon">${DIAMOND_ICON}</span><b id="w-diamonds">${player.diamonds}</b></span>
      <span class="pill shop-pill"><span class="ui-icon">${UI.bag}</span>Shop</span>
    </button>`;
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

// The landing page: the 3D mine with a station for every level.
function renderHome() {
  saveSession();
  session?.stopTimer?.();
  session = null;
  document.body.classList.add('on-landing');
  const level = player.level;

  app.innerHTML = `
    <section class="landing">
      <canvas class="mine-canvas" id="mine" aria-label="Your mine. Drag to look along the track, double tap to play."></canvas>
      <p class="tap-hint" id="tap-hint" aria-label="Double tap to play">
        <span class="tap-finger" aria-hidden="true"><svg viewBox="0 0 32 32"><path d="M13 4.5a2.5 2.5 0 0 1 5 0V14l5.6 1.2a3 3 0 0 1 2.3 3.4l-1.2 7.6A3 3 0 0 1 21.7 29h-7.2a3 3 0 0 1-2.4-1.2L6.6 20.6a2.2 2.2 0 0 1 3.2-3l3.2 2.6z" fill="#fff4dd" stroke="#3a2412" stroke-width="2" stroke-linejoin="round"/></svg><i></i><i></i></span>
        <span class="tap-words">Double tap!</span>
      </p>
      <div class="landing-bar">
        ${walletHtml()}
        <div class="station-picker">
          <button class="ghost" data-action="track-back" aria-label="Earlier levels"><span class="ui-icon">${UI.back}</span></button>
          <button class="ghost station-label" data-action="track-home" id="station-label"></button>
          <button class="ghost" data-action="track-forward" aria-label="Later levels"><span class="ui-icon flip">${UI.back}</span></button>
        </div>
        <button class="primary play-button" id="play-button" data-play="${level}"><span class="ui-icon">${UI.play}</span><span id="play-text">Play</span></button>
      </div>
    </section>
  `;
  selectStation(level);
  mountMine();
}

let selectedStation = 1;
let introPlayed = false;

// Points the play button at a station: your level, or an earlier one to replay.
function selectStation(lv) {
  lv = Math.max(1, Math.min(player.level, lv));
  selectedStation = lv;
  const label = document.getElementById('station-label');
  const button = document.getElementById('play-button');
  if (!label || !button) return;
  const saved = loadSession(lv);
  const replay = lv < player.level;
  label.innerHTML = `<span class="muted">${replay ? 'Replay' : 'Level'}</span><b>${lv}</b>`;
  document.getElementById('play-text').textContent = saved ? 'Resume' : replay ? 'Replay' : 'Play';
  button.dataset.play = lv;
}

function startSelected() {
  if (modal.open || howto.open) return;
  play('tap');
  startLevel(selectedStation);
}

async function mountMine() {
  let canvas = document.getElementById('mine');
  if (!canvas) return;
  if (mine) {
    // A canvas can't be reused once its 3D context is released, so swap in a fresh one.
    disposeMine();
    const fresh = canvas.cloneNode(false);
    canvas.replaceWith(fresh);
    canvas = fresh;
  }
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  try {
    if (!threeOk) throw new Error('no WebGL');
    const { createMine } = await import('../three/mine.js');
    if (!canvas.isConnected) return;
    mine = createMine(canvas, {
      level: player.level,
      layerOf: (lv) => DIFFICULTIES.indexOf(levelInfo(Math.min(lv, player.level)).difficulty),
      onSelect: (lv) => selectStation(lv),
      reduceMotion,
      helmet: player.equipped?.helmet,
      cartStyle: player.equipped?.cart,
      intro: !introPlayed,
      onDoubleTap: startSelected,
    });
    if (!introPlayed) play('roll');
    introPlayed = true;
  } catch (err) {
    console.warn('3D mine unavailable, showing the drawing', err);
    canvas.outerHTML = `<div class="scene">${MINER_SCENE}</div>`;
    document.querySelector('.landing .scene')?.addEventListener('dblclick', startSelected);
  }
}

function disposeMine() {
  mine?.dispose();
  mine = null;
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
      ${row('voice', 'Voice', 'Cheers like "Impressive" and "Fantastic" when you find a treasure')}
      ${row('autoCross', 'Auto-cross around finds', 'Crosses out the row, column, colour and 8 boxes around each find')}
    </div>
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
  if (key === 'voice' && e.target.checked) commentate('find');
});

function welcome() {
  openModal(`
    <h2>Your starter kit</h2>
    <p class="muted">Everything you need for your first mines.</p>
    <ul class="finds">
      <li><span class="item-icon">${COMPASS}</span>${STARTER_PACK.compasses} Compasses</li>
      <li><span class="item-icon">${MAP}</span>${STARTER_PACK.maps} Treasure Map</li>
    </ul>
    <p class="muted">Clear mines to earn gold and diamonds, open the daily chest, and unlock deeper layers.</p>
    <div class="win-actions"><button class="primary" data-action="close-modal">Start</button></div>`);
}

// ---------- Shop ----------

const SHOP_TABS = [
  { id: 'powerup', name: 'Power-ups' },
  { id: 'helmet', name: 'Helmets' },
  { id: 'cart', name: 'Carts' },
];
let shopTab = 'powerup';

function priceHtml(price) {
  return Object.entries(price)
    .map(([k, v]) => `<span class="price"><span class="item-icon">${k === 'gold' ? GOLD_ICON : DIAMOND_ICON}</span>${v}</span>`)
    .join('');
}

async function openShop(tab = shopTab) {
  shopTab = tab;
  const items = SHOP.filter((x) => x.kind === tab);
  const ids = items.map((x) => x.id);
  if (tab !== 'powerup') ids.push(`${tab}-${tab === 'helmet' ? 'classic' : 'timber'}`);
  await ensureArt(ids);
  const base = tab === 'helmet' ? { id: 'helmet-classic', name: 'Classic helmet', note: 'The one you started with', style: 'classic', kind: 'helmet' } : tab === 'cart' ? { id: 'cart-timber', name: 'Timber cart', note: 'The one you started with', style: 'timber', kind: 'cart' } : null;
  const list = base ? [base, ...items] : items;
  const owned = (it) => it.kind !== 'powerup' && player.owned?.[it.id];
  const equipped = (it) => it.kind !== 'powerup' && player.equipped?.[it.kind] === it.style;
  const count = (it) => ({ compass: player.compasses, map: player.maps, heart: player.spareHearts || 0 })[it.id];
  openModal(`
    <div class="shop">
      <header class="shop-head">
        <h2>Shop</h2>
        ${walletHtml().replace('data-action="shop"', 'data-action="none" tabindex="-1"')}
      </header>
      <nav class="shop-tabs" role="tablist">
        ${SHOP_TABS.map((t) => `<button role="tab" class="${t.id === tab ? 'active' : ''}" aria-selected="${t.id === tab}" data-action="shop-tab" data-tab="${t.id}">${t.name}</button>`).join('')}
      </nav>
      <ul class="shop-grid">
        ${list
          .map((it) => {
            const art = ART[it.id] ? `<img src="${ART[it.id]}" alt="" />` : '';
            let action;
            if (equipped(it)) action = `<span class="tag">In use</span>`;
            else if (owned(it)) action = `<button class="small" data-action="shop-equip" data-item="${it.id}">Use</button>`;
            else action = `<button class="small ${canBuy(player, it.id) ? 'primary' : ''}" data-action="shop-buy" data-item="${it.id}" ${canBuy(player, it.id) ? '' : 'disabled'}>${priceHtml(it.price)}</button>`;
            const have = count(it);
            return `<li class="shop-card ${equipped(it) ? 'equipped' : ''}">
              <div class="shop-art">${art}</div>
              <strong>${esc(it.name)}</strong>
              <span class="muted small">${esc(it.note)}${have !== undefined ? ` · You have ${have}` : ''}</span>
              ${action}
            </li>`;
          })
          .join('')}
      </ul>
      <p class="muted small shop-foot">Earn gold and diamonds by clearing mines, blasting through, and opening the daily chest.</p>
      <div class="win-actions"><button class="primary" data-action="close-modal">Done</button></div>
    </div>`);
}

async function shopBuy(id) {
  if (!buyShopItem(player, id)) return;
  await save();
  play('reward');
  refreshWallet();
  const it = SHOP_BY_ID[id];
  toast(it.kind === 'powerup' ? `${it.name} added` : `${it.name} is now on your miner`);
  if (it.kind !== 'powerup' && document.body.classList.contains('on-landing')) mountMine();
  openShop(shopTab);
}

async function shopEquip(id) {
  if (!equip(player, id)) return;
  await save();
  play('tap');
  if (document.body.classList.contains('on-landing')) mountMine();
  openShop(shopTab);
}

// ---------- Saving a level in progress ----------
// The level being played is saved as the player goes, so leaving and coming back
// finds every cross, find, life and second exactly as it was.
const sessionKey = (lv) => `minedoku.inprogress.${player.mineKey}.${lv}`;

function saveSession() {
  if (!session || session.solved) return;
  const { levelNumber, marks, revealed, lives, elapsed, usedPowerUps } = session;
  if (!marks.some((m) => m !== EMPTY) && elapsed < 5) return;
  try {
    localStorage.setItem(sessionKey(levelNumber), JSON.stringify({ marks, revealed: [...revealed], lives, elapsed, usedPowerUps }));
  } catch {}
}

function loadSession(lv) {
  try {
    return JSON.parse(localStorage.getItem(sessionKey(lv)));
  } catch {
    return null;
  }
}

function clearSession(lv) {
  localStorage.removeItem(sessionKey(lv));
}

addEventListener('pagehide', () => saveSession());
document.addEventListener('visibilitychange', () => document.hidden && saveSession());

// ---------- Game ----------

async function startLevel(levelNumber) {
  if (levelNumber > player.level) levelNumber = player.level;
  saveSession();
  disposeMine();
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
  const saved = loadSession(levelNumber);
  if (saved && saved.marks?.length === n && saved.lives > 0) {
    session.marks = saved.marks;
    session.revealed = new Set(saved.revealed || []);
    session.lives = Math.max(1, saved.lives ?? LIVES_PER_LEVEL);
    session.elapsed = saved.elapsed || 0;
    session.usedPowerUps = saved.usedPowerUps || 0;
  }
  const timer = setInterval(() => {
    if (document.hidden || !session || session.solved || session.intro) return;
    session.elapsed++;
    if (session.elapsed % 5 === 0) saveSession();
    const el = document.getElementById('timer');
    if (el) el.textContent = formatTime(session.elapsed);
  }, 1000);
  session.stopTimer = () => clearInterval(timer);
  renderGame();
  levelIntro(session.info.difficulty.name, DIFFICULTIES.indexOf(session.info.difficulty));
  // Get the next mine ready in the background.
  fetchLevel(levelNumber + 1).catch(() => {});
}

function renderGame() {
  const { levelNumber, info, game } = session;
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

      <div class="rule-pics" aria-label="Rules">
        <span class="rule-pic" title="One treasure in each colour" aria-label="One treasure in each colour">${RULE_PICS.colour}</span>
        <span class="rule-pic" title="One treasure in each row and column" aria-label="One treasure in each row and column">${RULE_PICS.line}</span>
        <span class="rule-pic" title="Treasures never touch, not even at corners" aria-label="Treasures never touch">${RULE_PICS.touch}</span>
        <span class="rule-pic" title="Around a find, all 8 boxes are empty" aria-label="Around a find, all 8 boxes are empty">${RULE_PICS.around}</span>
      </div>

      <div class="board-wrap">
        <div class="board" id="board" role="grid" aria-label="Mine grid" style="--n:${game.size}"></div>
      </div>

      <div class="hint-box" id="hint" aria-live="polite" hidden></div>

      <div class="tool-row">
        <button class="tool-btn undo" data-action="undo" aria-label="Undo"><span class="ui-icon">${UNDO_ICON}</span></button>
        <button class="tool-btn compass" data-action="compass" aria-label="Use a Compass">
          <span class="item-icon">${COMPASS}</span><span class="badge" id="h-compasses">${player.compasses}</span>
        </button>
        <button class="tool-btn map" data-action="map" aria-label="Use a Treasure Map">
          <span class="item-icon">${MAP}</span><span class="badge" id="h-maps">${player.maps}</span>
        </button>
      </div>

      ${newFind ? `<p class="new-find"><span class="mystery">?</span><span>Something you have never seen before is buried in this mine.</span></p>` : ''}
      <div class="banner-slot" id="banner"></div>
    </section>
  `;
  window.scrollTo(0, 0);
  buildBoard();
  bindBoard();
  mountBanner(document.getElementById('banner'));
}

// Before each level: the layer's name fills the screen with a drum hit, then
// the board drops in and play starts.
function levelIntro(layer, tier) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  session.intro = true;
  const el = document.createElement('div');
  el.className = 'level-intro';
  el.innerHTML = `<div class="li-inner li-tier-${tier}">${esc(layer)
    .split(' ')
    .map((w) => `<span class="li-word">${w}</span>`)
    .join('')}</div>`;
  document.body.appendChild(el);
  play('levelStart');
  const me = session;
  setTimeout(() => el.classList.add('out'), reduce ? 500 : 1500);
  setTimeout(() => {
    el.remove();
    me.intro = false;
    document.getElementById('board')?.classList.add('drop-in');
  }, reduce ? 700 : 1900);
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
  document.querySelector('.tool-btn.map')?.setAttribute('aria-pressed', String(!!mapMode));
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
  saveSession();
}


function setMarks(changes) {
  const { marks } = session;
  const real = changes.filter(([i, m]) => marks[i] !== m && !(session.revealed.has(i) && m !== DUG));
  if (!real.length) return;
  session.history.push(real.map(([i]) => [i, marks[i]]));
  for (const [i, m] of real) marks[i] = m;
  session.hint = null;
  saveSession();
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
  else if (next === RUBBLE) {
    play('cross');
    navigator.vibrate?.(8);
  } else play('untick');
}

// Encouraging words when a treasure is found: the treasure rises out of the
// ground in 3D, the word appears, and a voice says it.
const CHEERS = ['What a find', 'Impressive', 'Fantastic', 'Magnificent', 'Unbelievable', 'Brilliant', 'Superb', 'Outstanding', 'What a moment', 'Spot on'];
let cheerIndex = Math.floor(Math.random() * CHEERS.length);

function celebrate(i) {
  if (session.solved) return;
  const { game } = session;
  const id = game.veinItems[game.regions[i]];
  const item = ITEM_BY_ID[id];
  const rare = id === 'diamond' || id === 'ruby' || id === 'fossil';
  play(rare ? 'rare' : 'find');
  const found = game.solution.filter((j) => session.marks[j] === DUG).length;
  const last = found === game.size;
  const word = rare ? 'Incredible' : found === game.size - 1 ? 'One more to go' : last ? 'Mine cleared' : CHEERS[cheerIndex++ % CHEERS.length];
  commentate(last ? 'last' : rare ? 'rare' : 'find', { item: item.name });
  if (last) return; // the win sequence takes over

  document.querySelector('.find-burst')?.remove();
  const burst = document.createElement('div');
  burst.className = 'find-burst';
  burst.setAttribute('aria-live', 'polite');
  const sparks = Array.from({ length: 14 }, (_, k) => {
    const a = (k / 14) * Math.PI * 2;
    const d = 90 + (k % 3) * 30;
    return `<span class="spark" style="--x:${Math.round(Math.cos(a) * d)}px;--y:${Math.round(Math.sin(a) * d)}px;animation-delay:${0.08 + (k % 4) * 0.03}s"></span>`;
  }).join('');
  burst.innerHTML = `
    <div class="stage">
      <span class="rays"></span><span class="glow"></span>${sparks}
      ${ART[id] ? `<img src="${ART[id]}" alt="" />` : `<span class="item-icon big-icon">${item.icon}</span>`}
      <span class="word">${esc(word)}</span>
      <span class="sub">${rare ? `Rare find: ${esc(item.name)}` : `You found the ${esc(item.name)}`}</span>
    </div>`;
  document.body.appendChild(burst);
  setTimeout(() => burst.remove(), 1800);
}

function wrongDig(i) {
  play('heartbreak');
  play('sad');
  commentate('miss');
  session.lives--;
  session.history = session.history.filter((step) => !step.some(([j]) => j === i));
  session.marks[i] = RUBBLE;
  session.hint = null;
  showHint();
  paintBoard();
  const el = document.querySelector(`#board [data-cell="${i}"]`);
  el?.classList.add('miss');
  setTimeout(() => el?.classList.remove('miss'), 500);
  breakHeart();
  if (session.lives <= 0 && player.spareHearts > 0) {
    // A spare heart from the shop steps in.
    player.spareHearts--;
    save();
    setTimeout(() => {
      addLife();
      toast(`Spare heart used. ${player.spareHearts} left`);
    }, 1100);
    return;
  }
  if (session.lives <= 0) setTimeout(outOfLives, 1100);
  else toast(`Nothing buried there. ${session.lives} ${session.lives === 1 ? 'life' : 'lives'} left`);
}

// The lost heart cracks, splits in two and falls away; the screen flushes red.
function breakHeart() {
  const lives = document.getElementById('lives');
  const heart = lives?.querySelectorAll('.heart')[session.lives];
  const hurt = document.createElement('div');
  hurt.className = 'hurt';
  document.body.appendChild(hurt);
  setTimeout(() => hurt.remove(), 900);
  document.querySelector('.board-wrap')?.classList.add('jolt');
  setTimeout(() => document.querySelector('.board-wrap')?.classList.remove('jolt'), 450);
  if (!heart) return;
  heart.classList.add('breaking');
  heart.innerHTML = `<span class="half left">${UI.heart}</span><span class="half right">${UI.heart}</span><span class="minus">-1</span>`;
  setTimeout(() => {
    if (lives.isConnected) lives.innerHTML = livesHtml();
  }, 1000);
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

  // One tap ticks a box (crosses it out), the next tap unticks it.
  // A quick double tap digs.
  let lastTap = null;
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
    const now = performance.now();
    const current = session.marks[i];
    if (lastTap && lastTap.i === i && now - lastTap.t < 360 && current !== DUG) {
      // Second tap of a double tap: take back the tick from the first tap, then dig.
      if (lastTap.changed) {
        session.history.pop();
        session.marks[i] = lastTap.before;
      }
      lastTap = null;
      dig(i, DUG);
      return;
    }
    if (current === DUG) {
      lastTap = null;
      return; // a found treasure stays found (Undo can still take it back)
    }
    const next = current === RUBBLE ? EMPTY : RUBBLE;
    lastTap = { i, t: now, before: current, changed: true };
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
    if (changes.length > 1) lastTap = null; // a drag is never half of a double tap
    setMarks(changes);
    play(changes[0][1] === RUBBLE ? 'cross' : 'tap');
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
    if (e.key === 'Enter' || e.key === ' ') next = session.marks[i] === RUBBLE ? EMPTY : session.marks[i] === EMPTY ? RUBBLE : null;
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

// The Compass opens its own screen: a small copy of the board showing the
// move it suggests, and an Apply button that makes it for you.
function useCompass() {
  if (session.solved) return;
  const h = hintFor(session.game, session.marks);
  if (!h) return;
  if (player.compasses <= 0) return outOf('compass');
  play('hint');
  session.pendingCompass = h;
  const canApply = h.fix || h.clear.length || h.place.length;
  openModal(`
    <div class="compass-sheet">
      <div class="compass-head"><span class="item-icon">${COMPASS}</span><h2>Compass</h2></div>
      <div class="board mini-board" style="--n:${session.game.size}">${miniBoard(h)}</div>
      <p class="compass-text">${esc(h.text)}</p>
      <div class="compass-key">
        ${h.clear.length ? `<span><i class="key-x">${RUBBLE_ICON}</i>${h.clear.length}</span>` : ''}
        ${h.place.length ? `<span><i class="key-dig"></i>${h.place.length}</span>` : ''}
      </div>
      <div class="win-actions column">
        <button class="primary apply-button" data-action="compass-apply">${canApply ? 'Apply' : 'Got it'}<span class="cost"><span class="item-icon">${COMPASS}</span>1</span></button>
        <button class="ghost" data-action="close-modal">Not now</button>
      </div>
    </div>`);
}

function miniBoard(h) {
  const { game, marks } = session;
  const clear = new Set(h.clear);
  const place = new Set(h.place);
  const focus = new Set(h.focus || []);
  if (h.fix) focus.add(h.fix.cell);
  return marks
    .map((m, i) => {
      const colour = VEIN_COLOURS[game.veinColours[game.regions[i]]].fill;
      const item = ITEM_BY_ID[game.veinItems[game.regions[i]]];
      const cls = [m === DUG ? 'dug' : m === RUBBLE ? 'rubble' : '', clear.has(i) ? 'will-cross' : '', place.has(i) ? 'will-dig' : '', focus.has(i) ? 'focus' : ''].join(' ');
      const inner = m === DUG ? `<span class="item-icon">${item.icon}</span>` : m === RUBBLE || clear.has(i) ? `<span class="rubble-icon">${RUBBLE_ICON}</span>` : '';
      return `<span class="cell ${cls}" style="--vein:${colour}">${inner}</span>`;
    })
    .join('');
}

function applyCompass() {
  const h = session?.pendingCompass;
  session.pendingCompass = null;
  modal.close();
  if (!h || session.solved) return;
  if (!usePowerUp(player, 'compass')) return outOf('compass');
  save();
  refreshWallet();
  session.usedPowerUps++;
  session.hint = h;
  applyHint();
  session.hint = null;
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
  clearSession(session.levelNumber);
  const wasReplay = session.levelNumber < player.level;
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
  const loot = wasReplay ? [] : blastLoot(levelNumber, game.size, dynamiteCell, player.mineKey);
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
  commentate('last');
  openReward({
    title: wasReplay ? 'Replay complete' : 'Mine cleared',
    meta: `Level ${levelNumber} · ${esc(info.difficulty.name)} · ${formatTime(elapsed)}`,
    finds: finds.map((f) => f.id),
    gold: wasReplay ? 0 : reward.gold + lootTotal.gold,
    gems: wasReplay ? 0 : (reward.diamonds || 0) + lootTotal.diamonds,
    notes: [
      wasReplay ? 'Replays are practice, so there are no rewards this time.' : '',
      reward.perfect ? 'Cleared without power-ups: bonus gold in the chest.' : '',
      gift ? 'A level gift has been added to your kit.' : '',
      newLayer ? `You have reached a new layer: <strong>${esc(newLayer.name)}</strong>` : '',
    ].filter(Boolean),
    actions: `
      <button class="primary blast-button" data-action="next"><span class="item-icon">${ITEM_BY_ID.dynamite.icon}</span>${wasReplay ? `Back to level ${player.level}` : `Blast through to level ${nextNumber}`}</button>
      ${!wasReplay && adsEnabled() && left.doubleGold > 0 ? `<button data-action="ad-double" id="ad-double">Watch an ad to double your gold</button>` : ''}
      <button class="ghost" data-action="home">Home</button>`,
  });
}

// The cleared-mine screen: a 3D chest fills with what was earned.
let reward3d = null;
async function openReward({ title, meta, finds, gold, gems, notes, actions }) {
  closeReward();
  const el = document.createElement('div');
  el.className = 'reward';
  el.id = 'reward';
  el.innerHTML = `
    <canvas class="reward-canvas"></canvas>
    ${gold || gems ? `<div class="tally" id="tally">
      ${gold ? `<div class="tally-row"><span class="tally-icon">${ITEM_BY_ID.gold.icon}</span><b data-to="${gold}">0</b></div>` : ''}
      ${gems ? `<div class="tally-row gems"><span class="tally-icon">${ITEM_BY_ID.diamond.icon}</span><b data-to="${gems}">0</b></div>` : ''}
    </div>` : ''}
    <div class="reward-panel${gold || gems ? ' wait' : ''}">
      <h2>${title}</h2>
      <p class="muted">${meta}</p>
      ${notes.map((n) => `<p class="reward-note">${n}</p>`).join('')}
      <div class="win-actions column">${actions}</div>
    </div>`;
  document.body.appendChild(el);
  el.querySelector('.blast-button')?.focus();
  if (gold || gems) runTally(el);
  try {
    if (!threeOk) throw new Error('no WebGL');
    const { createHaul } = await import('../three/haul.js');
    if (!el.isConnected) return;
    reward3d = createHaul(el.querySelector('canvas'), { gold, gems, finds, reduceMotion: matchMedia('(prefers-reduced-motion: reduce)').matches });
    let lastClink = 0;
    reward3d.onLand((gem) => {
      const now = performance.now();
      if (now - lastClink < 70) return;
      lastClink = now;
      play(gem ? 'reward' : 'coin');
    });
  } catch {
    // No WebGL: show the treasures as pictures instead.
    el.querySelector('canvas').outerHTML = `<ul class="finds reward-fallback">${finds.map((id) => `<li><span class="item-icon">${ITEM_BY_ID[id].icon}</span></li>`).join('')}</ul>`;
  }
}

// The earned gold and diamonds count up in big game numbers, hold for a few
// seconds, then tuck up to the top so the buttons can come in.
function runTally(root) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const tally = root.querySelector('#tally');
  const panel = root.querySelector('.reward-panel');
  const nums = [...tally.querySelectorAll('b[data-to]')];
  const start = reduce ? 0 : 1100;
  const dur = reduce ? 0 : 1600;
  setTimeout(() => {
    if (!root.isConnected) return;
    tally.classList.add('show');
    const t0 = performance.now();
    let lastTick = 0;
    const step = (now) => {
      if (!root.isConnected) return;
      const k = dur ? Math.min(1, (now - t0) / dur) : 1;
      const e = 1 - Math.pow(1 - k, 3);
      nums.forEach((b) => (b.textContent = `+${Math.round(Number(b.dataset.to) * e)}`));
      if (now - lastTick > 90 && k < 1) {
        lastTick = now;
        play('coin');
      }
      if (k < 1) requestAnimationFrame(step);
      else {
        tally.classList.add('done');
        play('reward');
      }
    };
    requestAnimationFrame(step);
  }, start);
  setTimeout(() => {
    if (!root.isConnected) return;
    tally.classList.add('tucked');
    panel.classList.remove('wait');
    root.querySelector('.blast-button')?.focus();
  }, reduce ? 300 : start + dur + 2600);
}

function closeReward() {
  reward3d?.dispose();
  reward3d = null;
  document.getElementById('reward')?.remove();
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
          el.innerHTML = `<span class="item-icon">${kind === 'gem' ? DIAMOND_ICON : GOLD_ICON}</span>`;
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

// The miner rides his cart down the track, the Dynamite blows the boards off
// the next station, and the next mine begins.
async function rideToNext(from, to, bonus) {
  const overlay = document.createElement('div');
  overlay.className = 'ride';
  const info = levelInfo(to);
  const haul = bonus && (bonus.gold || bonus.diamonds)
    ? `<span class="haul">${bonus.gold ? `<span class="pill big"><span class="item-icon">${GOLD_ICON}</span>+${bonus.gold}</span>` : ''}${
        bonus.diamonds ? `<span class="pill big"><span class="item-icon">${DIAMOND_ICON}</span>+${bonus.diamonds}</span>` : ''
      }</span>`
    : '';
  overlay.innerHTML = `<canvas></canvas>
    <div class="blast-title"><span class="muted-light">${esc(info.difficulty.name)}</span><strong>Level ${to}</strong>${haul}</div>`;
  document.body.appendChild(overlay);
  let ride = null;
  try {
    if (!threeOk) throw new Error('no WebGL');
    const { createMine } = await import('../three/mine.js');
    ride = createMine(overlay.querySelector('canvas'), {
      level: from,
      layerOf: (lv) => DIFFICULTIES.indexOf(levelInfo(Math.min(lv, to)).difficulty),
      interactive: false,
      reduceMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
      helmet: player.equipped?.helmet,
      cartStyle: player.equipped?.cart,
    });
    setTimeout(() => play('blast'), 1700);
    if (haul) setTimeout(() => (play('coin'), play('reward')), 2100);
    await ride.rideTo(to, bonus);
    overlay.classList.add('arrived');
    await new Promise((r) => setTimeout(r, 700));
  } catch (err) {
    console.warn('3D ride unavailable', err);
    overlay.remove();
    play('blast');
    if (haul) toast(`Blast haul: ${describeReward(bonus).replace('diamond', 'gem')}`);
    return blast(to);
  }
  overlay.classList.add('out');
  await new Promise((r) => setTimeout(r, 300));
  ride?.dispose();
  overlay.remove();
}

async function goNext() {
  if (modal.open) modal.close();
  closeReward();
  const next = player.level;
  const from = session?.levelNumber ?? next - 1;
  fetchLevel(next).catch(() => {});
  if (from === next - 1) {
    // Gold and gems fly out of the rock as the cart blasts through.
    const bonus = claimBreakthrough(player, next);
    if (bonus) await save();
    await rideToNext(from, next, bonus);
    refreshWallet();
  }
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
      closeReward();
      return renderHome();
    case 'howto':
      if (modal.open) modal.close();
      return openHowTo();
    case 'close-howto':
      return howto.close();
    case 'shop':
      return openShop();
    case 'shop-buy':
      return shopBuy(target.dataset.item);
    case 'shop-equip':
      return shopEquip(target.dataset.item);
    case 'shop-tab':
      return openShop(target.dataset.tab);
    case 'settings':
      return openSettings();
    case 'track-back':
    case 'track-forward': {
      const lv = Math.max(1, Math.min(player.level, selectedStation + (action === 'track-back' ? -1 : 1)));
      mine?.focus(lv);
      return selectStation(lv);
    }
    case 'track-home':
      mine?.focus(player.level);
      return selectStation(player.level);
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
      const watched = await showRewarded('doubleGold');
      if (watched && rewardAdWatched(player, today(), 'doubleGold', amount)) {
        await save();
        refreshWallet();
        play('reward');
        toast('Your gold has been doubled');
        document.getElementById('ad-double')?.remove();
      } else target.disabled = false;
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
      clearSession(session?.levelNumber ?? player.level);
      if (session) session.solved = true; // so leaving doesn't save the lost attempt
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
    case 'compass-apply':
      return applyCompass();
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

let walkthrough = null;
async function openHowTo() {
  await ensureArt(['compass', 'map']);
  howto.innerHTML = howToHtml(ART);
  walkthrough?.stop();
  walkthrough = mountWalkthrough(howto, ART);
  howto.showModal();
}

howto.addEventListener('close', () => {
  walkthrough?.stop();
  stopNarration();
  localStorage.setItem(SEEN_HOWTO, '1');
  if (player.isNew) {
    player.isNew = false;
    welcome();
  }
});

async function init() {
  initSound();
  await loadArt();
  document.getElementById('player-name').textContent = getCurrentUser().username;
  player = await loadPlayer();
  await save(); // also stores the mine key for players from before it existed
  pruneLevelCache();
  renderHome();
  // Start building the next mine straight away.
  fetchLevel(player.level).catch(() => {});
  if (!localStorage.getItem(SEEN_HOWTO)) openHowTo();
  else if (player.isNew) {
    player.isNew = false;
    welcome();
  }
}

init();

// Fetch the commentator's clips after the first touch, so the first shout is instant.
if (typeof window !== 'undefined') window.addEventListener('pointerdown', () => preloadVoice(), { once: true });
