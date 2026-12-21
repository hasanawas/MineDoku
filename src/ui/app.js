import { DIFFICULTIES, UNLOCK_AT, levelInfo } from '../core/schedule.js';
import { EMPTY, RUBBLE, DUG, loadLevel, findConflicts, isSolved, hintFor, treasureOfVein, isSmartCross } from '../core/game.js';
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
  freeGoldFor,
  mythicalPayFor,
  starsFor,
  STAR_NAMES,
  SETS,
  setProgress,
  blastLoot,
  lootValue,
  addReward,
  clearReward,
  LIVES_PER_LEVEL,
  CONTINUE_PRICE,
  noteAdForChest,
  AD_REWARDS,
  MINER_CHEST,
  roundProgress,
  mythRound,
  roundBonusFor,
} from '../core/economy.js';
import { ITEMS, ITEM_BY_ID, VEIN_COLOURS, RUBBLE_ICON, COMPASS_ICON, MAP_ICON, UI } from './items.js';
import { MINER_SCENE } from './miner.js';
import { newAt, isRare, isMythical, isFragment, mythicalOf, veinColourOf, nextMythical, seasonMythical, lightLamp, fragmentId, MYTHICALS, TREASURES, FRAGMENTS_TO_COMPLETE, TREASURE_BY_ID } from '../core/treasures.js';
import { loadPlayer, savePlayer } from '../services/progress.js';
import { setupGrowth, inviteHtml, onShare, afterLevel, collectInvites, shouldAskRating, askRating, rateYes, rateNo, checkForUpdate, updateNow } from './growth.js';
import { getCurrentUser, initAuth, accountsEnabled, displayName, setName, cleanName, NAME_MAX, deleteAccount } from '../services/auth.js';
import { adsEnabled, showRewarded, showInterstitial, mountBanner, initAds, privacyChoicesAvailable, showPrivacyChoices, onRewardWatched } from '../services/ads.js';
import { play, initSound, setMusicScene } from '../services/sound.js';
import { getSetting, setSetting } from '../services/settings.js';
import { commentate, preloadVoice } from '../services/voice.js';
import { howToHtml, mountWalkthrough } from './tutorial.js';
import { practiceHtml, mountPractice } from './practice.js';
import { cover, reveal, transition, curtainNote, curtainCovered } from './curtain.js';
import { setupExtras, railsHtml, refreshRails, placeRails, extrasAction, maybeDailyWelcome, payLastWeek, scheduleMystery, watchExtraAd } from './extras.js';
import {
  dayKey, weekKey, isWeekend, GOLD_RUSH, recordClear, record, earnChest, completeSpecial, startBossTry, bossTriesLeft,
  specialTreasureLevel, extraAdsLeft, addTokens, isOpen, weekState, currentEvent,
  streakMissed, dailyDigPlan, bossPlan,
} from '../core/challenges.js';
import { submitWeek } from '../services/leaderboard.js';
import { stageOf, goldBonus, warns } from '../core/pet.js';
import { setupPet, openPet, petAction } from './pet-ui.js';
import { setupReveal, revealReward } from './reveal.js';
import { setupHelp, openHelp, helpEvents } from './help.js';
import { createVault, preloadVault } from './vault.js';
import { VERSION } from '../version.js';

const app = document.getElementById('app');
const howto = document.getElementById('howto');
const practiceSheet = document.getElementById('practice');
const modal = document.getElementById('win');
const SEEN_HOWTO = 'minedoku.seenHowto';
let GOLD_ICON = ITEM_BY_ID.gold.icon;
let DIAMOND_ICON = ITEM_BY_ID.diamond.icon;
let COMPASS = COMPASS_ICON;
let MAP = MAP_ICON;
let HEART = UI.heart;
const ART = {}; // item id -> 3D render (data URL), when WebGL is available
let mine = null; // the 3D mine on the landing page
let threeOk = true;

// The 3D pictures of every treasure, power-up and shop item are rendered ahead
// of time (scripts/render-art.cjs) into src/assets/art, so the phone never has
// to draw them while the game loads.
const ART_IDS = ['cur-gold', 'cur-gem', 'dynamite', 'silver', 'gold', 'garnet', 'topaz', 'fossil', 'platinum', 'emerald', 'sapphire', 'ruby', 'diamond', 'ancient-chest', 'pharaoh-mask', 'dragon-egg', 'mountain-crown', 'ancient-chest-piece', 'pharaoh-mask-piece', 'dragon-egg-piece', 'mountain-crown-piece', 'compass', 'map', 'heart', 'chest', 'pack', 'helmet-classic', 'helmet-ember', 'helmet-cobalt', 'helmet-frost', 'helmet-golden', 'helmet-gemstone', 'cart-timber', 'cart-iron', 'cart-copper', 'cart-golden', 'cart-mythic'];
const artUrl = (id) => `src/assets/art/${mythicalOf(id) || id}.webp`;
async function ensureArt(ids) {
  for (const id of ids) if (!ART[id] && ART_IDS.includes(id)) ART[id] = artUrl(id);
}

// Swaps the flat icons for the 3D pictures, decoding them off the main thread
// while the loader is still up, so they show at once later.
async function loadArt() {
  localStorage.removeItem('minedoku.art.v4'); // the old in-browser renders
  const ids = [...ITEMS.map((i) => i.id), 'compass', 'map', 'heart', 'cur-gold', 'cur-gem'];
  await Promise.all(
    ids.map((id) => {
      const im = new Image();
      im.src = artUrl(id);
      return im.decode().then(() => (ART[id] = artUrl(id)), () => {});
    })
  );
  const img = (id, alt = '') => `<img src="${ART[id]}" alt="${alt}" draggable="false" />`;
  for (const item of ITEMS) if (ART[item.id]) item.icon = img(item.id);
  // Money has its own pictures (minted coins, a bright aqua diamond), not the treasures'.
  GOLD_ICON = ART['cur-gold'] ? img('cur-gold') : ITEM_BY_ID.gold.icon;
  DIAMOND_ICON = ART['cur-gem'] ? img('cur-gem') : ITEM_BY_ID.diamond.icon;
  if (ART.compass) COMPASS = img('compass');
  if (ART.map) MAP = img('map');
  if (ART.heart) HEART = img('heart');
}

let player = null;
// How the pet canary flies beside the miner: 'hover', 'glide', 'circle' or 'shoulder'.
const PET_FLY = 'glide';
let session = null; // the level being played

// A found treasure keeps its real colour, with a soft halo in its own colour
// behind it (a ruby glows charm red, an emerald green). The vein's colour shows
// as the thin ring around the hole, so the board stays easy to read.
function tintedIcon(item) {
  const src = ART[item.id];
  if (!src) return item.icon;
  const tc = TREASURE_BY_ID[item.id]?.color || '#FFE7A0';
  // A Mythical fragment shows as a broken shard of the Mythical.
  return `<i class="vglow" style="--glow:${tc}"></i><img src="${src}" alt="" draggable="false"${isFragment(item.id) ? ' class="shard"' : ''} />`;
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const formatTime = (sec) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
// YYYY-MM-DD in the player's time zone (built by hand: the first date
// formatting call loads the whole locale library, a visible pause as a level opens)
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const save = () => savePlayer(player);

// ---------- Level loading (built in a worker, cached) ----------

const levelCache = new Map();
let worker = null;
const waiting = new Map();

// Levels are cached per player, because every player has their own mines.
// v2: levels after the layer mix change (a cached mine from before may have the old layer)
// v3 (2026-12-15): harder levels. A mine already built under v2 for the level
// the player is on is still used, so a level in progress keeps its board.
const cacheKey = (level) => `minedoku.level.v3.${player.mineKey}.${level}`;
const legacyKey = (level) => `minedoku.level.v2.${player.mineKey}.${level}`;

// If the worker can't build a mine (it failed to load, crashed, or is taking far
// too long), the mine is built on the page instead, so Play never hangs.
const WORKER_PATIENCE_MS = 60000;
function buildHere(name, level, key) {
  return import('../core/build-level.js').then(({ buildLevel }) => {
    const data = buildLevel(level, key);
    levelCache.set(name, data);
    try {
      localStorage.setItem(cacheKey(name), JSON.stringify(data));
    } catch {}
    return data;
  });
}
function rescueWaiting(reason) {
  try {
    worker?.terminate();
  } catch {}
  worker = null;
  const jobs = [...waiting.entries()];
  waiting.clear();
  jobs.forEach(([name, { level, key, cbs }]) =>
    buildHere(name, level, key).then(
      (data) => cbs.forEach(([resolve]) => resolve(data)),
      (err) => cbs.forEach(([, reject]) => reject(err || new Error(reason))),
    ),
  );
}

function getWorker() {
  if (worker) return worker;
  try {
    worker = new Worker(new URL('../core/worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = (e) => {
      const { level, id, data, error } = e.data;
      const name = id ?? level;
      const job = waiting.get(name);
      waiting.delete(name);
      if (!job) return;
      clearTimeout(job.timer);
      if (data) {
        levelCache.set(name, data);
        try {
          localStorage.setItem(cacheKey(name), JSON.stringify(data));
        } catch {}
        job.cbs.forEach(([resolve]) => resolve(data));
      } else {
        // the worker gave up: try once more on the page
        buildHere(name, job.level, job.key).then(
          (d) => job.cbs.forEach(([resolve]) => resolve(d)),
          () => job.cbs.forEach(([, reject]) => reject(new Error(error))),
        );
      }
    };
    worker.onerror = () => rescueWaiting('worker failed');
    worker.onmessageerror = () => rescueWaiting('worker message failed');
  } catch {
    worker = null;
  }
  return worker;
}

// Asks the worker for a mine (or builds it here if there's no worker).
function requestBuild(name, level, key, message) {
  return new Promise((resolve, reject) => {
    const w = getWorker();
    if (!w) {
      buildHere(name, level, key).then(resolve, reject);
      return;
    }
    if (!waiting.has(name)) {
      const job = { level, key, cbs: [] };
      job.timer = setTimeout(() => {
        if (waiting.get(name) === job) rescueWaiting('worker too slow');
      }, WORKER_PATIENCE_MS);
      waiting.set(name, job);
      w.postMessage(message);
    }
    waiting.get(name).cbs.push([resolve, reject]);
  });
}

function fetchLevel(level) {
  if (levelCache.has(level)) return Promise.resolve(levelCache.get(level));
  const stored = localStorage.getItem(cacheKey(level)) || (level === player.level ? localStorage.getItem(legacyKey(level)) : null);
  if (stored) {
    try {
      const data = JSON.parse(stored);
      levelCache.set(level, data);
      return Promise.resolve(data);
    } catch {}
  }
  return requestBuild(level, level, player.mineKey, { level, key: player.mineKey });
}

// A Daily Dig or boss mine: the same puzzle for everyone (see challenges.js).
function fetchSpecial(plan) {
  const name = plan.id;
  if (levelCache.has(name)) return Promise.resolve(levelCache.get(name));
  const stored = localStorage.getItem(cacheKey(name));
  if (stored) {
    try {
      const data = JSON.parse(stored);
      levelCache.set(name, data);
      return Promise.resolve(data);
    } catch {}
  }
  return requestBuild(name, plan.level, plan.key, { level: plan.level, key: plan.key, id: name });
}

// Drops cached mines from older versions and from levels already cleared.
function pruneLevelCache() {
  const keep = `minedoku.level.v3.${player.mineKey}.`;
  const current = legacyKey(player.level);
  for (let k = localStorage.length - 1; k >= 0; k--) {
    const name = localStorage.key(k);
    if (!name?.startsWith('minedoku.level.') || name === current) continue;
    const level = Number(name.slice(keep.length));
    const special = name.slice(keep.length);
    if (/^(daily|boss)-/.test(special)) {
      // keep only today's Daily Dig and this week's boss
      if (special !== `daily-${dayKey()}` && special !== `boss-${weekKey()}`) localStorage.removeItem(name);
      continue;
    }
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
const CLOCK_ICON = `<svg viewBox="0 0 24 24"><circle cx="12" cy="13" r="8" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M12 9v4l2.5 2M9.5 2.5h5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const GEAR_ICON = `<svg viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></g></svg>`;
const TAP_ICON = `<svg viewBox="0 0 24 24"><path d="M9 11.5V5a1.6 1.6 0 0 1 3.2 0v5.2l.4-.1a1.6 1.6 0 0 1 3 .4l.2-.1a1.6 1.6 0 0 1 2.9.6l.2-.1a1.5 1.5 0 0 1 2.1 1.4V16a6 6 0 0 1-6 6h-1.4a6 6 0 0 1-4.5-2l-3.6-4.2a1.6 1.6 0 0 1 2.3-2.2z" fill="#fff6e0" stroke="#3a2412" stroke-width="1.4" stroke-linejoin="round"/><path d="M6.5 4.5 5 3M4 8H2M12 1V0" stroke="#fff6e0" stroke-width="1.4" stroke-linecap="round"/></svg>`;
// A compass rose drawn in old ink, on the map scroll under the board.
const MAP_ROSE = `<svg class="map-rose" viewBox="0 0 60 60"><g fill="none" stroke="#6b3d14" stroke-width="1.4"><circle cx="30" cy="30" r="22"/><circle cx="30" cy="30" r="17" stroke-dasharray="2 2"/></g><path d="M30 4 34 30 30 56 26 30Z" fill="#6b3d14"/><path d="M4 30 30 26 56 30 30 34Z" fill="#9a6a38"/><path d="M30 4 34 30H26Z" fill="#c8402e"/><text x="30" y="3.5" text-anchor="middle" font-size="7" fill="#6b3d14" font-family="serif" font-weight="700">N</text></svg>`;
const HOME_ICON = `<svg viewBox="0 0 24 24"><path d="M3.5 11 12 4l8.5 7M6 9.5V20h4.5v-5.5h3V20H18V9.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const UNDO_ICON = `<svg viewBox="0 0 24 24"><path d="M9 14 4 9l5-5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>`;

function walletHtml({ shop = true } = {}) {
  return `
    <button class="wallet" data-action="shop" aria-label="Your treasure. Open the shop">
      <span class="pill money gold-pill" title="Gold"><span class="item-icon">${GOLD_ICON}</span><b id="w-gold">${player.gold}</b></span>
      <span class="pill money gem-pill" title="Diamonds"><span class="item-icon">${DIAMOND_ICON}</span><b id="w-diamonds">${player.diamonds}</b></span>
      ${shop ? `<span class="pill shop-pill"><span class="ui-icon">${UI.bag}</span><span class="shop-word">Shop</span></span>` : ''}
    </button>`;
}

function refreshWallet() {
  // the same counter can show twice (home badge and the open Shop)
  const set = (id, v) => document.querySelectorAll(`[id="${id}"]`).forEach((el) => (el.textContent = v));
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
  // One box around the content, so the auto-fit can shrink it as a whole.
  if (modal.children.length > 1) {
    const wrap = document.createElement('div');
    wrap.className = 'fit-box';
    wrap.append(...modal.childNodes);
    modal.append(wrap);
  }
  if (!modal.open) modal.showModal();
  fitModal();
  // Pictures and 3D views fill in a moment later and can change the height.
  const box = modal.firstElementChild;
  const again = () => modal.firstElementChild === box && fitModal();
  box?.querySelectorAll('img').forEach((img) => img.addEventListener('load', again, { once: true }));
  setTimeout(again, 350);
  setTimeout(again, 1200);
}

// Hasan: a pop-up that only runs a little past the phone screen must fit it
// exactly, with no scrolling. Long lists (Shop, Book, Trophies...) still scroll.
// We open every inner scroller, measure, and shrink the whole sheet to fit
// when it is at most FIT_MAX taller than the screen.
const FIT_MAX = 1.4;
function fitModal() {
  const box = modal.firstElementChild;
  if (!box || !modal.open) return;
  box.style.zoom = '';
  // Tabbed sheets (Shop, Challenges) keep one fixed size on every tab; only
  // their list scrolls inside (Hasan 2026-12-13).
  if (box.classList.contains('tab-sheet')) return;
  box.classList.add('fit-open');
  const ratio = () => modal.scrollHeight / Math.max(1, modal.clientHeight);
  let r = ratio();
  if (r <= 1.005) return;
  if (r > FIT_MAX) {
    box.classList.remove('fit-open');
    return;
  }
  let z = 1;
  for (let i = 0; i < 6 && r > 1.005; i++) {
    z = Math.max(0.6, z / r - 0.004);
    box.style.zoom = String(z);
    r = ratio();
  }
  modal.scrollTop = 0;
}
// Skip while typing: the phone keyboard shrinks the screen and the form would shrink with it.
addEventListener('resize', () => {
  if (!modal.contains(document.activeElement) || !/^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName)) fitModal();
});
document.fonts?.ready?.then(() => fitModal());

// ---------- Screen changes ----------

// Swaps what's on screen with a soft cross-fade where the browser supports it.
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function screen(update) {
  if (calm() || curtainCovered() || document.getElementById('boot')?.isConnected) {
    update();
    return Promise.resolve();
  }
  return transition(update);
}

// ---------- Home ----------

// The landing page: the 3D mine with a station for every level.
function renderHome() {
  return screen(renderHomeNow);
}
function renderHomeNow() {
  dropPreReward();
  saveSession();
  session?.stopTimer?.();
  session = null;
  setMusicScene(true);
  document.body.classList.add('on-landing');
  window.scrollTo(0, 0);
  document.body.classList.remove('in-game');
  const level = player.level;
  const badge = document.getElementById('top-wallet');
  if (badge) badge.innerHTML = walletHtml({ shop: false });

  app.innerHTML = `
    <section class="landing">
      <canvas class="mine-canvas" id="mine" aria-label="Your mine. Drag to look along the track, double tap to play."></canvas>
      <p class="tap-hint" id="tap-hint" aria-label="Double tap to play">
        <span class="tap-finger" aria-hidden="true"><svg viewBox="0 0 32 32"><path d="M13 4.5a2.5 2.5 0 0 1 5 0V14l5.6 1.2a3 3 0 0 1 2.3 3.4l-1.2 7.6A3 3 0 0 1 21.7 29h-7.2a3 3 0 0 1-2.4-1.2L6.6 20.6a2.2 2.2 0 0 1 3.2-3l3.2 2.6z" fill="#fff4dd" stroke="#3a2412" stroke-width="2" stroke-linejoin="round"/></svg><i></i><i></i></span>
        <span class="tap-words">Double tap!</span>
      </p>
      ${seasonRibbon()}
      <div id="x-rails" class="x-rails">${railsHtml()}</div>
      <div class="landing-bar home-tiles">
        <div class="home-tile tile-level">
          <button class="tile-level-main" data-action="track-home" id="station-label" aria-label="Your level"></button>
          <span class="tile-arrows">
            <button data-action="track-back" aria-label="Earlier levels"><span class="ui-icon">${UI.back}</span></button>
            <button data-action="track-forward" aria-label="Later levels"><span class="ui-icon flip">${UI.back}</span></button>
          </span>
        </div>
        <button class="home-tile tile-shop" data-action="shop" aria-label="Shop"><span class="ui-icon">${UI.bag}</span><span class="tile-word">Shop</span></button>
        <button class="home-tile tile-book" data-action="book" aria-label="Treasure Book"><span class="ui-icon">${UI.book}</span><span class="tile-word">Book</span></button>
        <button class="home-tile tile-play" id="play-button" data-play="${level}"><span class="ui-icon">${UI.play}</span><span class="tile-word" id="play-text">Play</span></button>
      </div>
    </section>
  `;
  requestAnimationFrame(() => (placeRails(), placeOverBar()));
  // The buttons slide in: measure again once they have landed.
  document.querySelector('.landing .home-tiles')?.addEventListener('animationend', () => placeOverBar(), { once: true });
  document.fonts?.ready.then(() => (placeRails(), placeOverBar()));
  selectStation(level);
  mountMine();
  scheduleMystery();
}

// The Double tap! hint and pop-up messages sit just above the home buttons,
// wherever those end up on this screen (they grow on tablets and laptops), so
// they never land on Shop, Book or Level.
function placeOverBar() {
  const bar = document.querySelector('.landing .home-tiles');
  if (!bar) return;
  const top = bar.getBoundingClientRect().top;
  if (top > 0) document.documentElement.style.setProperty('--bar-top', `${Math.round(innerHeight - top)}px`);
  // On tablets and laptops the hint lines up over Shop and Book (the middle of
  // the Level plank), not over the gap next to PLAY.
  const plank = bar.querySelector('.tile-level')?.getBoundingClientRect();
  if (plank?.width) document.documentElement.style.setProperty('--hint-x', `${Math.round((plank.left + plank.right) / 2)}px`);
}
addEventListener('resize', () => placeOverBar());

// This week's Mythical season, as a small ribbon under the top bar.
function seasonRibbon() {
  const id = seasonMythical(player.level);
  if (!id) return '';
  return `<button class="season-ribbon" data-action="book" aria-label="${esc(TREASURE_BY_ID[id].name)} season: double fragments this week. Open the Treasure Book">
    <img src="${artUrl(id)}" alt="" /><span><b>${esc(TREASURE_BY_ID[id].name)}</b> season · fragments ×2</span></button>`;
}

let selectedStation = 1;
let introPlayed = false;

// Shows which station you're looking at. Cleared mines can't be played again,
// so Play always means the player's own level.
function selectStation(lv) {
  lv = Math.max(1, Math.min(player.level, lv));
  selectedStation = lv;
  const label = document.getElementById('station-label');
  const button = document.getElementById('play-button');
  if (!label || !button) return;
  const saved = loadSession(player.level);
  const cleared = lv < player.level;
  label.innerHTML = `<span class="tile-cap">${cleared ? 'Cleared' : 'Level'}</span><b>${lv}</b>`;
  document.getElementById('play-text').textContent = saved ? 'Resume' : 'Play';
  button.dataset.play = player.level;
}

let rolling = false;
async function startSelected() {
  if (modal.open || howto.open || practiceSheet.open || rolling) return;
  play('tap');
  // Looking back at a cleared mine: the cart races forward to the player's level.
  if (selectedStation < player.level && mine?.rushTo) {
    rolling = true;
    play('roll');
    await mine.rushTo(player.level);
    rolling = false;
    selectStation(player.level);
  }
  startLevel(player.level);
}

// Resolves once the landing mine has drawn its first frame (or given up), so the
// loader only goes away when there is something to see behind it.
let mineShown = Promise.resolve();
function mountMine() {
  mineShown = mountMineNow().catch(() => {});
  return mineShown;
}
async function mountMineNow() {
  let canvas = document.getElementById('mine');
  if (!canvas) return;
  const key = mineKeyNow();
  if (mine && mine.key === key && mine.canvas) {
    // Coming back home: the mine was kept, paused, so it is back instantly.
    canvas.replaceWith(mine.canvas);
    mine.focus(player.level);
    mine.resume();
    return;
  }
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
      introDelay: bootLeft() / 1000,
      onDoubleTap: startSelected,
      mythicLevel: nextMythical(player.level)?.unlock || 0,
      trophies: trophiesNow(),
      pet: player.pet ? stageOf(player.pet.level).id : null,
      petStyle: PET_FLY,
    });
    mine.key = key;
    if (document.getElementById('boot')?.isConnected) {
      canvas.classList.add('waking');
      // Drawn while the loader still covers it: shown at once, as the loader fades.
      // (Only if the loader gave up waiting does the mine fade in on its own.)
      mine.ready.then(() =>
        boot?.isConnected && !boot.classList.contains('gone')
          ? canvas.classList.remove('waking')
          : requestAnimationFrame(() => canvas.classList.replace('waking', 'woke')),
      );
    }
    if (!introPlayed) {
      // the cart's roll starts on the mine's first frame, after the loader has gone
      const delay = bootLeft();
      mine.ready.then(() => setTimeout(() => play('roll'), delay));
    }
    introPlayed = true;
    await mine.ready;
  } catch (err) {
    console.warn('3D mine unavailable, showing the drawing', err);
    canvas.outerHTML = `<div class="scene">${MINER_SCENE}</div>`;
    document.querySelector('.landing .scene')?.addEventListener('dblclick', startSelected);
  }
}

// A sheet (Shop, Book, Settings...) over the home screen hides the mine behind a
// dim, blurred backdrop. Redrawing a 3D scene that is under a blur costs the
// phone twice over, so the mine holds still until the sheet closes (it keeps
// its last frame, so nothing visibly changes). A cart that is mid-roll finishes first.
let sheetHold = false;
let sheetTimer = 0;
function syncMineWithSheets() {
  clearTimeout(sheetTimer);
  const covered = !!document.querySelector('dialog[open]') && document.body.classList.contains('on-landing');
  if (!mine) return;
  if (covered && !sheetHold) {
    if (mine.riding?.()) {
      sheetTimer = setTimeout(syncMineWithSheets, 400);
      return;
    }
    sheetHold = true;
    mine.pause();
  } else if (!covered && sheetHold) {
    sheetHold = false;
    if (document.body.classList.contains('on-landing')) mine.resume();
  }
}
new MutationObserver(syncMineWithSheets).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] });

const trophiesNow = () => MYTHICALS.filter((m) => player.mythicals?.[m.id]?.found > 0).map((m) => m.id);
const mineKeyNow = () => `${player.level}|${player.equipped?.helmet}|${player.equipped?.cart}|${trophiesNow().join(',')}|${player.pet ? stageOf(player.pet.level).id : ''}`;
// Leaving home: keep the mine, just stop drawing it.
function parkMine() {
  sheetHold = false;
  mine?.pause();
}
function disposeMine() {
  sheetHold = false;
  mine?.dispose();
  mine = null;
}

// The daily chest opens itself the first time a player starts a level each day.
function openDailyChest() {
  // A missed day can be saved with an ad on the calendar: leave it for the player.
  if (adsEnabled() && streakMissed(player, today()) && extraAdsLeft(player, today(), 'streak') > 0) return;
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
      ${row('voice', 'Voice', 'The commentator cheers every treasure you find')}
    </div>
    ${accountHtml()}
    ${inviteHtml()}
    <div class="settings-links">
      <button class="link-button" data-action="privacy">Privacy policy</button>
      ${privacyChoicesAvailable() ? '<button class="link-button" data-action="ad-privacy">Ad privacy choices</button>' : ''}
      <button class="link-button" data-action="help">Help &amp; report</button>
      <button class="link-button" data-action="delete-data">Delete my data</button>
    </div>
    <p class="muted credits">Miner's face: "Infinite" head scan by Lee Perry-Smith, CC BY 3.0</p>
    <p class="muted credits">Music: "Gem" (Crystal Caverns) by Tsorthan Grove, CC0</p>
    <p class="muted credits">Version ${esc(VERSION)}</p>
    <div class="win-actions">
      <button class="ghost" data-action="howto">How to play</button>
      <button class="primary" data-action="close-modal">Done</button>
    </div>`);
}

// Settings: the player's unique username and a box for their own name.
function accountHtml() {
  if (!accountsEnabled()) return '';
  const me = getCurrentUser();
  if (me.isGuest) {
    return `<div class="account-row"><span><strong>Guest miner</strong><span class="muted">Offline: your progress is saved on this phone</span></span></div>`;
  }
  return `<form class="account-row name-form" data-name-form>
    <label class="name-field"><span class="muted">Your name</span>
      <input name="name" maxlength="${NAME_MAX}" autocomplete="nickname" placeholder="Add your name" value="${esc(me.name)}" /></label>
    <button class="primary small" type="submit">Save</button>
    <span class="muted player-id">Username <b>${esc(me.username)}</b></span>
  </form>`;
}

// "Delete my data" (Google Play requires it): removes the account, its username
// and all progress, online and on this phone. The game then starts fresh.
function confirmDelete() {
  openModal(`
    <h2>Delete my data?</h2>
    <p class="muted">This deletes your username, your name and all your progress: levels, gold, diamonds and the Treasure Book. On this phone and online. It can't be undone.</p>
    <div class="win-actions">
      <button class="ghost" data-action="settings">Keep it</button>
      <button class="primary danger" data-action="delete-data-yes">Delete</button>
    </div>`);
}

async function deleteEverything(button) {
  button.disabled = true;
  try {
    await deleteAccount();
  } catch (err) {
    button.disabled = false;
    toast(err.message);
    return;
  }
  // Everything the game keeps on this phone starts with "minedoku."
  for (let k = localStorage.length - 1; k >= 0; k--) {
    const name = localStorage.key(k);
    if (name?.startsWith('minedoku.')) localStorage.removeItem(name);
  }
  location.reload();
}

document.addEventListener('submit', async (e) => {
  const form = e.target.closest?.('[data-name-form]');
  if (!form) return;
  e.preventDefault();
  const button = form.querySelector('button');
  const input = form.elements.name;
  if (cleanName(input.value) === getCurrentUser().name) return;
  button.disabled = true;
  try {
    await setName(input.value);
    input.value = getCurrentUser().name;
    document.getElementById('player-name').textContent = displayName();
    play('reward');
    toast(getCurrentUser().name ? `Hello, ${getCurrentUser().name}!` : 'Name removed');
  } catch (err) {
    toast(err.message);
  }
  button.disabled = false;
});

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

// ---------- Mythicals ----------

const LAMP_ICON = `<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M10 9h12l-1.5 3h-9z" fill="#5a3a1c" stroke="#2a1807" stroke-width="1.4" stroke-linejoin="round"/><path d="M11.5 12h9l1.5 12h-12z" fill="#ffcf5a" stroke="#2a1807" stroke-width="1.4" stroke-linejoin="round"/><path d="M16 15c2 2 2 4 0 6-2-2-2-4 0-6z" fill="#ff7a2a"/><path d="M9.5 24h13v3h-13z" fill="#5a3a1c" stroke="#2a1807" stroke-width="1.4" stroke-linejoin="round"/><path d="M13 9a3 3 0 0 1 6 0" fill="none" stroke="#2a1807" stroke-width="1.6"/></svg>`;

// The Lucky lamp is offered in mines that hold no Mythical yet, once Mythicals
// are unlocked: watch an ad and a fragment is buried in this mine for sure.
function lampOffer() {
  if (!session || session.lamp || session.special || !adsEnabled()) return false;
  if (!MYTHICALS.some((m) => m.unlock <= session.levelNumber)) return false;
  if (session.game.veinItems.some(mythicalOf)) return false;
  return adsLeft(player, today()).luckyLamp > 0;
}

async function useLamp(button) {
  button.disabled = true;
  const watched = await showRewarded('luckyLamp');
  if (!session || !watched || !rewardAdWatched(player, today(), 'luckyLamp')) {
    button.disabled = false;
    return;
  }
  const { game, marks } = session;
  const found = new Set(game.solution.filter((i) => marks[i] === DUG).map((i) => game.regions[i]));
  const v = lightLamp(game.veinItems, found, session.levelNumber, { next: Math.random }, seasonMythical(session.levelNumber));
  session.lamp = true;
  // The fragment's vein turns to the Mythical colour.
  game.veinColours = game.veinItems.map(veinColourOf);
  buildBoard();
  await save();
  saveSession();
  button.remove();
  if (v >= 0) {
    const name = TREASURE_BY_ID[mythicalOf(game.veinItems[v])].name;
    toast(`Lucky lamp lit: ${/^[AEIOU]/.test(name) ? 'an' : 'a'} ${name} fragment is in this mine`);
    mythicShimmer();
  }
}

// An orange shimmer sweeps across the board: a Mythical is in this mine.
function mythicShimmer() {
  const board = document.getElementById('board');
  if (!board) return;
  board.classList.remove('myth-shimmer');
  void board.offsetWidth;
  board.classList.add('myth-shimmer');
  play('sting');
  setTimeout(() => board.classList.remove('myth-shimmer'), 1900);
}

// The first time a Mythical is completed it spins full-screen in 3D with
// "NEW MYTHICAL!" and the commentator's line. Tap or wait to carry on.
async function trophyMoment(id) {
  const el = document.createElement('div');
  el.className = 'trophy';
  el.innerHTML = `<canvas></canvas>
    <div class="trophy-plaque"><span>NEW MYTHICAL!</span></div>
    <div class="trophy-name">${esc(TREASURE_BY_ID[id].name)}</div>
    <div class="trophy-note">Added to your Treasure Book</div>`;
  document.body.appendChild(el);
  let stop = () => {};
  if (threeOk) {
    try {
      const { createTrophy } = await import('../three/trophy.js');
      stop = createTrophy(el.querySelector('canvas'), id);
    } catch {}
  }
  if (!threeOk || !ART[id]) {
    el.querySelector('canvas').outerHTML = `<img class="trophy-art" src="${artUrl(id)}" alt="" />`;
  }
  play('win');
  commentate('rare', { delay: 0.5 });
  await new Promise((resolve) => {
    const done = () => {
      clearTimeout(t);
      resolve();
    };
    const t = setTimeout(done, 3600);
    el.addEventListener('pointerdown', done, { once: true });
  });
  el.classList.add('out');
  setTimeout(() => {
    stop();
    el.remove();
  }, 400);
}

// The Mythical round: complete every unlocked Mythical once more to finish it.
// Rounds never end, and each one pays a bigger bonus (Hasan 2026-12-11).
function roundHtml() {
  const { round, done, need } = roundProgress(player);
  if (!need) return '';
  const bonus = roundBonusFor(round);
  const pct = Math.round((100 * done) / need);
  return `<div class="bk-round">
    <strong>Round ${round}</strong>
    <span class="x-bar wide"><i style="width:${pct}%"></i><b>${done} / ${need} Mythicals</b></span>
    <span class="bk-round-pay">Finish it for <span class="item-icon">${GOLD_ICON}</span>${bonus.gold} <span class="item-icon">${DIAMOND_ICON}</span>${bonus.diamonds}</span>
  </div>`;
}

// ---------- Treasure Book ----------
// Every treasure as a card: found ones in colour with how many, locked ones as
// a dark outline. Of the Mythicals still locked only the next one names its
// level; the rest are a mystery. Each Mythical shows its fragments and stars.
function openBook() {
  const lv = player.level;
  const season = seasonMythical(lv);
  const next = nextMythical(lv);
  const nextT = TREASURES.find((t) => t.unlock > lv);
  const card = (t) => {
    const n = player.finds?.[t.id] || 0;
    const open = t.unlock <= lv;
    const known = open || n || t === nextT;
    return `<li class="bk-card ${n ? 'found' : open ? 'open' : 'locked'}" style="--tc:${t.color}">
      <div class="bk-art">${known ? `<img src="${artUrl(t.id)}" alt="" />` : '<span class="bk-q">?</span>'}</div>
      <strong>${known ? esc(t.name) : '???'}</strong>
      <span class="bk-rarity r-${t.rarity.toLowerCase()}">${t.rarity}</span>
      <span class="bk-note">${n ? `Found ×${n}` : open ? 'Not found yet' : t === nextT ? `Unlocks at level ${t.unlock}` : 'Keep digging'}</span>
    </li>`;
  };
  const mcard = (m) => {
    const st = player.mythicals?.[m.id] || { found: 0, frags: 0 };
    const open = m.unlock <= lv;
    const known = open || st.found > 0 || m === next;
    const stars = starsFor(st.found);
    const pay = mythicalPayFor(player, m.id);
    return `<li class="bk-card myth ${st.found ? 'found' : open ? 'open' : 'locked'}">
      ${m.id === season && open ? '<span class="bk-season">In season</span>' : ''}
      <div class="bk-art">${known ? `<img src="${artUrl(m.id)}" alt="" />` : '<span class="bk-q">?</span>'}</div>
      <strong>${known ? esc(m.name) : '???'}</strong>
      <span class="bk-stars" aria-label="${stars} stars">${[0, 1, 2].map((k) => `<i class="${k < stars ? `on s${k}` : ''}">★</i>`).join('')}</span>
      ${
        open
          ? `<span class="bk-frags" aria-label="${st.frags} of ${FRAGMENTS_TO_COMPLETE} fragments">${Array.from({ length: FRAGMENTS_TO_COMPLETE }, (_, k) => `<i class="${k < st.frags ? 'on' : ''}"></i>`).join('')}</span>
             <span class="bk-note">${st.found >= mythRound(player) ? '✓ Done this round · ' : st.found ? `Completed ×${st.found} · ` : ''}Pays ${pay.gold} gold + ${pay.diamonds} diamonds</span>`
          : `<span class="bk-note">${m === next ? `Unlocks at level ${m.unlock}` : 'Keep digging'}</span>`
      }
    </li>`;
  };
  const sets = SETS.map((set) => {
    const { have, need } = setProgress(player, set.id);
    const done = player.sets?.[set.id];
    const pct = Math.round((100 * Math.min(have, need)) / need);
    const num = (n) => Number(n).toLocaleString('en-US');
    return `<li class="bk-set ${done ? 'done' : ''}">
      <div class="bk-art small"><img src="${artUrl(set.item)}" alt="" /></div>
      <div class="bk-set-body">
        <strong>${esc(set.name)}</strong>
        <span class="bk-note">${esc(set.note)}</span>
        <span class="x-bar wide bk-set-bar"><i style="width:${pct}%"></i><b>${done ? 'Complete!' : `${have} / ${need}`}</b></span>
        <span class="bk-set-pay"><span class="bk-pay-word">${done ? 'Collected' : 'Reward'}</span>${esc(SHOP_BY_ID[set.item].name)}<span class="bk-pay-item"><span class="item-icon">${GOLD_ICON}</span>${num(set.pay.gold)}</span><span class="bk-pay-item"><span class="item-icon">${DIAMOND_ICON}</span>${num(set.pay.diamonds)}</span></span>
      </div>
    </li>`;
  }).join('');
  openModal(`
    <div class="book">
      <header class="book-head"><h2>Treasure Book</h2></header>
      <div class="book-scroll">
        <h3>Mythicals</h3>
        ${roundHtml()}
        <p class="bk-help">Find a whole one, or ${FRAGMENTS_TO_COMPLETE} fragments, to complete it. Stars: Bronze, Silver and Gold at 1, 3 and 6 completed, each +25% pay. Every round pays 10% more.</p>
        <ul class="bk-grid">${MYTHICALS.map(mcard).join('')}</ul>
        <h3>Treasures</h3>
        <ul class="bk-grid">${TREASURES.map(card).join('')}</ul>
        <h3>Collections</h3>
        <ul class="bk-sets">${sets}</ul>
      </div>
      <div class="win-actions"><button class="primary" data-action="close-modal">Done</button></div>
    </div>`);
}

// ---------- Shop ----------

const SHOP_TABS = [
  { id: 'free', name: 'Free' },
  { id: 'powerup', name: 'Power-ups' },
  { id: 'helmet', name: 'Helmets' },
  { id: 'cart', name: 'Carts' },
];
let shopTab = 'free';

function priceHtml(price) {
  return Object.entries(price)
    .map(([k, v]) => `<span class="price"><span class="item-icon">${k === 'gold' ? GOLD_ICON : DIAMOND_ICON}</span>${v}</span>`)
    .join('');
}

// The Free tab: rewarded ads for gold, diamonds, a Compass, and doubling
// today's daily chest, once a day each. Its cards look like every other tab's
// (Hasan 2026-12-13). The Miner's Chest bar shows how close the next big
// chest is: every ad watched anywhere fills one step.
const AD_REWARD_DIAMONDS = AD_REWARDS.freeDiamond;
function freeCards() {
  const left = adsLeft(player, today());
  const cards = [
    { kind: 'freeGold', art: 'gold', name: `${freeGoldFor(player.level)} gold`, note: 'Watch a short ad', left: left.freeGold },
    { kind: 'freeDiamond', art: 'diamond', name: `${AD_REWARD_DIAMONDS} diamonds`, note: 'Watch a short ad', left: left.freeDiamond },
    { kind: 'compass', art: 'compass', name: 'A Compass', note: 'Watch a short ad', left: left.compass },
    { kind: 'doubleDaily', art: 'chest', name: 'Daily chest ×2', note: "Get today's chest again", left: left.doubleDaily },
  ];
  if (!adsEnabled()) return '<p class="muted small shop-empty">Free rewards come with the app.</p>';
  return cards
    .map(
      (c) => `<li class="shop-card ${c.left > 0 ? '' : 'used'}">
        <div class="shop-art">${ART[c.art] ? `<img src="${ART[c.art]}" alt="" />` : ''}</div>
        <strong>${esc(c.name)}</strong>
        <span class="muted small">${c.left > 0 ? `${esc(c.note)} · once a day` : 'Back tomorrow'}</span>
        ${c.left > 0 ? `<button class="small primary ad-btn" data-action="ad-free" data-kind="${c.kind}"><span class="rw-ad-tag">AD</span>Free</button>` : '<span class="tag">Claimed</span>'}
      </li>`
    )
    .join('');
}

function minerChestHtml() {
  if (!adsEnabled()) return '';
  const n = player.adChest || 0;
  const pct = Math.round((100 * n) / MINER_CHEST.every);
  return `<div class="miner-chest" aria-label="Miner's Chest: ${n} of ${MINER_CHEST.every} ads">
    <span class="mc-ic">${ART.chest ? `<img src="${ART.chest}" alt="" />` : ''}</span>
    <div class="mc-body"><strong>Miner's Chest</strong><span class="x-bar wide"><i style="width:${pct}%"></i><b>${n} / ${MINER_CHEST.every} ads</b></span></div>
  </div>`;
}

async function openShop(tab = shopTab) {
  shopTab = tab;
  const items = tab === 'free' ? [] : SHOP.filter((x) => x.kind === tab);
  const ids = items.map((x) => x.id);
  if (tab === 'helmet' || tab === 'cart') ids.push(`${tab}-${tab === 'helmet' ? 'classic' : 'timber'}`);
  await ensureArt(tab === 'free' ? ['gold', 'diamond', 'compass', 'chest'] : [...ids, 'chest']);
  const base = tab === 'helmet' ? { id: 'helmet-classic', name: 'Classic helmet', note: 'The one you started with', style: 'classic', kind: 'helmet' } : tab === 'cart' ? { id: 'cart-timber', name: 'Timber cart', note: 'The one you started with', style: 'timber', kind: 'cart' } : null;
  const list = base ? [base, ...items] : items;
  const owned = (it) => it.kind !== 'powerup' && player.owned?.[it.id];
  const equipped = (it) => it.kind !== 'powerup' && player.equipped?.[it.kind] === it.style;
  const count = (it) => ({ compass: player.compasses, map: player.maps, heart: player.spareHearts || 0 })[it.id];
  const cards =
    tab === 'free'
      ? freeCards()
      : list
          .map((it) => {
            const art = ART[it.id] ? `<img src="${ART[it.id]}" alt="" />` : '';
            let action;
            if (equipped(it)) action = `<span class="tag">In use</span>`;
            else if (owned(it)) action = `<button class="small" data-action="shop-equip" data-item="${it.id}">Use</button>`;
            else if (it.reward) action = `<button class="small" data-action="book">Treasure Book</button>`;
            else action = `<button class="small ${canBuy(player, it.id) ? 'primary' : ''}" data-action="shop-buy" data-item="${it.id}" ${canBuy(player, it.id) ? '' : 'disabled'}>${priceHtml(it.price)}</button>`;
            const have = count(it);
            return `<li class="shop-card ${equipped(it) ? 'equipped' : ''}">
              <div class="shop-art">${art}</div>
              <strong>${esc(it.name)}</strong>
              <span class="muted small">${esc(it.note)}${have !== undefined ? ` · You have ${have}` : ''}</span>
              ${action}
            </li>`;
          })
          .join('');
  openModal(`
    <div class="shop tab-sheet">
      <header class="shop-head">
        <h2>Shop</h2>
        ${walletHtml().replace('data-action="shop"', 'data-action="none" tabindex="-1"')}
      </header>
      <nav class="shop-tabs" role="tablist">
        ${SHOP_TABS.map((t) => `<button role="tab" class="${t.id === tab ? 'active' : ''}" aria-selected="${t.id === tab}" data-action="shop-tab" data-tab="${t.id}">${t.name}</button>`).join('')}
      </nav>
      ${tab === 'free' ? minerChestHtml() : ''}
      <ul class="shop-grid">${cards}</ul>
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
  if (document.body.classList.contains('on-landing')) mountMine();
  openShop(shopTab);
}

// ---------- Saving a level in progress ----------
// The level being played is saved as the player goes, so leaving and coming back
// finds every cross, find, life and second exactly as it was.
const sessionKey = (lv) => `minedoku.inprogress.${player.mineKey}.${lv}`;

function saveSession() {
  if (!session || session.solved) return;
  const { levelNumber, marks, revealed, lives, elapsed, usedPowerUps, lamp, livesLost, canaryWarned } = session;
  if (!marks.some((m) => m !== EMPTY) && elapsed < 5 && !lamp) return;
  try {
    // The treasures are saved too: the season or a Lucky lamp may have changed them.
    localStorage.setItem(sessionKey(session.special?.id || levelNumber), JSON.stringify({ marks, revealed: [...revealed], lives, elapsed, usedPowerUps, lamp, livesLost, canaryWarned, veinItems: session.game.veinItems }));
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

// Daily Dig and boss mine: played like a level, paid by challenges.js.
// A boss try is used when the mine starts (a saved try in progress carries on).
async function startSpecial(plan) {
  if (plan.kind === 'boss' && !loadSession(plan.id)) {
    if (!startBossTry(player, plan.week)) return toast('No boss tries left this week');
    await save();
  }
  return startLevel(plan.level, plan);
}

// Any failure while opening a mine shows a way out instead of leaving the
// loading screen up: the cached mine is dropped and the player can try again.
// If the player's saved progress in that mine is what breaks it (a save from an
// older version, say), the progress is dropped and the mine opens fresh once, so a
// level can never stay stuck however the app is restarted.
async function startLevel(levelNumber, special = null, retried = false) {
  try {
    return await openLevel(levelNumber, special);
  } catch (err) {
    console.error('startLevel failed', err);
    const name = special ? special.id : player.level;
    levelCache.delete(name);
    try {
      localStorage.removeItem(cacheKey(name));
    } catch {}
    session?.stopTimer?.();
    session = null;
    if (!retried && loadSession(name)) {
      clearSession(name);
      return startLevel(levelNumber, special, true);
    }
    disposeMine();
    document.body.classList.remove('on-landing');
    document.body.classList.add('in-game');
    app.innerHTML = `<section class="loading stuck-mine"><p>This mine caved in while loading.</p><div class="stuck-actions"><button class="primary" data-action="retry-level">Try again</button><button data-action="home">Home</button></div></section>`;
    reveal();
  }
}
async function openLevel(levelNumber, special = null) {
  // Cleared mines can't be played again: it's always the player's own level.
  if (!special) levelNumber = player.level;
  // fetch the treasure vault film while the player thinks, so it's ready at the end
  setTimeout(preloadVault, 3500);
  thumbs = { count: 0, at: -1e9 };
  lastMoveAt = performance.now();
  saveSession();
  session?.stopTimer?.();
  session = null;
  const info = levelInfo(levelNumber);
  // The tiles sweep in straight away while the mine is fetched (it's usually built already).
  const animate = !calm() && !document.getElementById('boot')?.isConnected;
  const building = (special ? fetchSpecial(special) : fetchLevel(levelNumber)).then(
    (d) => ({ d }),
    (err) => ({ err }),
  );
  let slow = 0;
  if (animate) {
    slow = setTimeout(() => curtainNote(special ? (special.kind === 'boss' ? 'Digging out the boss mine' : "Digging today's puzzle") : `Digging level ${levelNumber}`), 900);
    // The mine holds its last frame while the curtain falls, so the phone's
    // full attention goes to a smooth fade.
    parkMine();
    if (!curtainCovered()) await cover();
  }
  // If the mine still isn't ready after 10 s, offer a way out on the loading screen.
  const stuckBtn = setTimeout(() => {
    const b = document.createElement('button');
    b.className = 'stuck-restart primary';
    b.textContent = 'Restart level';
    b.addEventListener('click', () => {
      b.disabled = true;
      levelCache.delete(special ? special.id : levelNumber);
      try {
        localStorage.removeItem(cacheKey(special ? special.id : levelNumber));
      } catch {}
      if (waiting.size) rescueWaiting('player restart');
      else location.reload();
    });
    document.body.appendChild(b);
  }, 10000);
  const { d: data, err } = await building.finally(() => {
    clearTimeout(stuckBtn);
    document.querySelector('.stuck-restart')?.remove();
  });
  clearTimeout(slow);
  if (err) {
    disposeMine();
    document.body.classList.remove('on-landing');
    document.body.classList.add('in-game');
    app.innerHTML = `<section class="loading"><p>Couldn't build this mine. ${esc(err.message)}</p><button data-action="home">Back</button></section>`;
    if (animate) reveal();
    return;
  }
  // The Mythical in season this week drops more fragments. Special mines show
  // only treasures the player has unlocked, never a Mythical.
  const game = special
    ? loadLevel({ ...data, id: specialTreasureLevel(player.level), key: special.key })
    : loadLevel(data, { season: seasonMythical(levelNumber) });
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
    special,
    livesLost: 0,
  };
  const saved = loadSession(special?.id || levelNumber);
  if (saved && saved.marks?.length === n && saved.lives > 0) {
    session.marks = saved.marks;
    session.revealed = new Set(saved.revealed || []);
    session.lives = Math.max(1, saved.lives ?? LIVES_PER_LEVEL);
    session.elapsed = saved.elapsed || 0;
    session.usedPowerUps = saved.usedPowerUps || 0;
    session.lamp = !!saved.lamp;
    session.livesLost = saved.livesLost || 0;
    session.canaryWarned = !!saved.canaryWarned;
    if (saved.veinItems?.length === game.veinItems.length) game.veinItems = saved.veinItems;
  }
  // Each vein wears its treasure's colour (Emerald green, Ruby red, Sapphire blue).
  game.veinColours = game.veinItems.map(veinColourOf);
  const timer = setInterval(() => {
    if (document.hidden || !session || session.solved || session.intro || howto.open) return;
    session.elapsed++;
    if (session.elapsed % 5 === 0) saveSession();
    const el = document.getElementById('timer');
    if (el) el.textContent = formatTime(session.elapsed);
  }, 1000);
  session.stopTimer = () => clearInterval(timer);
  parkMine();
  document.body.classList.remove('on-landing');
  document.body.classList.add('in-game');
  renderGame();
  // the board stays out of sight until the level title fades (see levelIntro)
  if (!calm()) document.getElementById('board')?.classList.add('pre-drop');
  if (animate) {
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    reveal();
    await new Promise((r) => setTimeout(r, 200));
  }
  openDailyChest();
  // The layer is announced only on the two hardest layers; easier mines just show the level.
  const tier = DIFFICULTIES.indexOf(session.info.difficulty);
  levelIntro(special ? (special.kind === 'boss' ? 'Boss mine' : 'Daily Dig') : session.info.boss ? 'Boss Level' : showsLayer(tier) ? session.info.difficulty.name : `Level ${levelNumber}`, tier);
  watchForStuck();
  // A saved mine whose treasures were all dug but whose win never ran (an older
  // version crashed there) finishes now instead of sitting full with nothing to do.
  if (isSolved(game, session.marks)) {
    const me = session;
    const finish = () => (session !== me ? null : me.intro ? setTimeout(finish, 200) : checkWin());
    setTimeout(finish, 400);
  }
  if (special) return;
  // A mine holding a Mythical (or a fragment) shimmers orange as play starts.
  if (game.veinItems.some(mythicalOf)) setTimeout(() => mythicShimmer(), calm() ? 800 : 2100);
  // Get the next mine ready in the background.
  fetchLevel(levelNumber + 1).catch(() => {});
  // Build the Mine cleared chest soon after the board is up, hidden, so
  // winning never freezes. It waits until the board has dropped in, so the
  // board is never held back by it (a blank board at the start, 2026-12-14).
  setTimeout(() => (window.requestIdleCallback ? requestIdleCallback(prepareRewardEarly, { timeout: 1500 }) : prepareRewardEarly()), calm() ? 400 : 2300);
}

// The cleared-mine 3D chest, built early (Hasan 2026-12-09: the screen froze for
// a moment after the last find while the chest and its shaders were built).
let preReward = null; // { level, el, scene }
function dropPreReward() {
  if (!preReward) return;
  preReward.scene?.dispose();
  preReward.el.remove();
  preReward = null;
}
function prepareRewardEarly() {
  if (!session || session.special || session.solved) return;
  const { levelNumber, game } = session;
  if (preReward?.level === levelNumber) return;
  dropPreReward();
  const finds = game.solution.map((i) => game.veinItems[game.regions[i]]);
  const est = clearReward(levelNumber, { usedPowerUps: false });
  const el = document.createElement('div');
  el.className = 'reward preparing full';
  el.innerHTML = '<canvas class="reward-canvas"></canvas><div class="reward-panel"></div>';
  document.body.appendChild(el);
  const entry = { level: levelNumber, el, scene: null };
  preReward = entry;
  try {
    const panel = el.querySelector('.reward-panel');
    entry.scene = createVault(el.querySelector('canvas'), { gold: est.gold || 0, gems: est.diamonds || 0, finds, artUrl, reduceMotion: calm(), bottomInset: () => panel.offsetHeight });
  } catch {
    dropPreReward();
  }
}

function renderGame() {
  setMusicScene(false);
  const { levelNumber, info, game } = session;
  // A treasure or Mythical that unlocks on this level is always buried in it.
  const newFind = !session.special && newAt(levelNumber) && game.veinItems.includes(newAt(levelNumber).id);

  app.innerHTML = `
    <section class="game">
      <div class="hud">
        <div class="hud-top">
          <button class="hud-btn" data-action="home" aria-label="Back to the mine"><span class="ui-icon">${UI.back}</span></button>
          <div class="hud-plaque li-tier-${DIFFICULTIES.indexOf(info.difficulty)}">
            ${session.special ? `<span class="hud-level"><b>${session.special.kind === 'boss' ? 'Boss mine' : 'Daily Dig'}</b></span>` : `<span class="hud-level">Level <b>${levelNumber}</b></span>`}
            ${showsLayer(DIFFICULTIES.indexOf(info.difficulty)) ? `<span class="hud-layer">${esc(info.difficulty.name)}</span>` : ''}
          </div>
          <span class="hud-timer" aria-label="Time"><span class="ui-icon">${CLOCK_ICON}</span><b id="timer">${formatTime(session.elapsed)}</b></span>
          <button class="hud-btn" data-action="settings" aria-label="Settings"><span class="ui-icon">${GEAR_ICON}</span></button>
        </div>
        <div class="hud-bar">
          <span class="lives" id="lives" aria-label="Lives">${livesHtml()}</span>
          <button class="hud-shop" data-action="shop" aria-label="Shop"><span class="ui-icon">${UI.bag}</span><span>Shop</span></button>
        </div>
      </div>

      <div class="rule-pics" aria-label="Rules">
        <span class="rule-pic" title="One treasure in each colour" aria-label="One treasure in each colour">${RULE_PICS.colour}</span>
        <span class="rule-pic" title="One treasure in each row and column" aria-label="One treasure in each row and column">${RULE_PICS.line}</span>
        <span class="rule-pic" title="Treasures never touch, not even at corners" aria-label="Treasures never touch">${RULE_PICS.touch}</span>
        <span class="rule-pic" title="Around a find, all 8 boxes are empty" aria-label="Around a find, all 8 boxes are empty">${RULE_PICS.around}</span>
      </div>

      <div class="board-area">
        <div class="board-wrap">
          <div class="board" id="board" role="grid" aria-label="Mine grid" style="--n:${game.size}"></div>
        </div>
        <div class="hint-box" id="hint" aria-live="polite" hidden></div>
        ${newFind ? `<p class="new-find"><span class="mystery">?</span><span>Something new is buried here</span></p>` : ''}
      </div>

      <div class="vein-shelf" id="vein-shelf" style="--n:${game.size}" aria-label="Treasures still to find"></div>

      <div class="tool-row">
        <button class="tool-btn undo" data-action="undo" aria-label="Undo"><span class="ui-icon">${UNDO_ICON}</span></button>
        <button class="tool-btn compass" data-action="compass" aria-label="Use a Compass">
          <span class="item-icon">${COMPASS}</span><span class="badge" id="h-compasses">${player.compasses}</span>
        </button>
        <button class="tool-btn map" data-action="map" aria-label="Use a Treasure Map">
          <span class="item-icon">${MAP}</span><span class="badge" id="h-maps">${player.maps}</span>
        </button>
        <button class="tool-btn stuck" data-action="stuck-compass" id="stuck-btn" hidden aria-label="Stuck? Watch an ad for a free Compass"><span class="item-icon">${COMPASS}</span><span class="stuck-word">Free</span><span class="badge ad">AD</span></button>
        ${lampOffer() ? `<button class="tool-btn lamp" data-action="lamp" id="lamp-btn" aria-label="Watch an ad to light the Lucky lamp: a Mythical fragment in this mine"><span class="ui-icon">${LAMP_ICON}</span><span class="badge ad">AD</span></button>` : ''}
      </div>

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
// Only Hard Rock and Solid Rock (the two hardest layers) are named on screen.
const showsLayer = (tier) => tier >= DIFFICULTIES.length - 2;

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
  // The board waits out of sight under the title, then drops in as the title
  // fades (it used to show, vanish, then drop: a blink at the start of play).
  const board = document.getElementById('board');
  if (!reduce) board?.classList.add('pre-drop');
  // (the board's own CSS animation drops it in at 1.8 s after it is drawn, see .board.pre-drop)
  setTimeout(() => el.classList.add('out'), reduce ? 500 : 1500);
  setTimeout(() => {
    el.remove();
    me.intro = false;
    if (reduce) board?.classList.add('drop-in');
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
  syncMapSheet();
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
    // Only a box whose contents changed is redrawn. Redrawing every box on
    // every move replayed each cross's and treasure's pop-in, so the whole
    // board flickered a little with each tap.
    const key = m === DUG ? `d${item.id}` : m === RUBBLE ? 'r' : '';
    if (el.dataset.k !== key) {
      el.dataset.k = key;
      el.innerHTML = m === DUG ? `<span class="item-icon tinted">${tintedIcon(item)}</span>` : m === RUBBLE ? `<span class="rubble-icon">${RUBBLE_ICON}</span>` : '';
      const r = Math.floor(i / game.size) + 1;
      const c = (i % game.size) + 1;
      el.setAttribute('aria-label', `Row ${r}, column ${c}, ${m === DUG ? item.name + ' found' : m === RUBBLE ? 'crossed out' : 'unknown'}`);
    }
    if (el.disabled !== solved) el.disabled = solved;
  });
  paintShelf();
  saveSession();
}

// The treasure shelf under the board (Hasan 2026-12-09, option C): one slot per
// colour. A slot fills with its treasure once it is dug up, the treasure flying
// down from its box into the slot. Tapping a slot makes that colour glow.
function veinOrder(game) {
  const seen = [];
  for (const r of game.regions) if (!seen.includes(r)) seen.push(r);
  return seen;
}
function paintShelf() {
  const shelf = document.getElementById('vein-shelf');
  if (!shelf || !session) return;
  const { game, marks } = session;
  const order = veinOrder(game);
  if (shelf.childElementCount !== order.length) {
    shelf.innerHTML = order
      .map((r) => `<button class="vslot" data-action="vein-glow" data-vein="${r}" style="--c:${VEIN_COLOURS[game.veinColours[r]].fill}" aria-label="Show this colour"></button>`)
      .join('');
  }
  order.forEach((r, k) => {
    const slot = shelf.children[k];
    const at = marks.findIndex((m, i) => m === DUG && game.regions[i] === r);
    const found = at >= 0;
    if (slot.classList.contains('found') === found) return;
    slot.classList.toggle('found', found);
    slot.classList.remove('pop');
    if (!found) {
      slot.innerHTML = '';
      slot.setAttribute('aria-label', 'Show this colour');
      return;
    }
    const icon = document.querySelector(`#board .cell[data-cell="${at}"] .item-icon`);
    slot.innerHTML = `<span class="vs-art">${icon ? icon.innerHTML : ''}</span>`;
    slot.setAttribute('aria-label', `${ITEM_BY_ID[game.veinItems[r]].name} found`);
    // Restoring a saved mine fills the shelf quietly; a fresh find flies in.
    if (shelf.dataset.ready) flyToSlot(at, slot);
    else slot.classList.add('settled');
  });
  shelf.dataset.ready = '1';
}
function flyToSlot(cellIndex, slot) {
  const cell = document.querySelector(`#board .cell[data-cell="${cellIndex}"]`);
  const img = cell?.querySelector('img');
  if (!img || calm()) {
    slot.classList.add('pop');
    return;
  }
  slot.classList.add('waiting');
  setTimeout(() => {
    const a = cell.getBoundingClientRect();
    const b = slot.getBoundingClientRect();
    const fly = img.cloneNode();
    fly.className = 'vs-fly';
    const size = Math.min(a.width, a.height) * 0.8;
    Object.assign(fly.style, { left: `${a.left + a.width / 2 - size / 2}px`, top: `${a.top + a.height / 2 - size / 2}px`, width: `${size}px`, height: `${size}px` });
    document.body.appendChild(fly);
    const dx = b.left + b.width / 2 - (a.left + a.width / 2);
    const dy = b.top + b.height / 2 - (a.top + a.height / 2);
    const s = (b.width * 0.8) / size;
    const anim = fly.animate(
      [
        { transform: 'translate(0, 0) scale(1) rotate(0deg)' },
        { transform: `translate(${dx * 0.45}px, ${dy * 0.45 - 60}px) scale(${(1 + s) / 2 + 0.25}) rotate(-12deg)`, offset: 0.45 },
        { transform: `translate(${dx}px, ${dy}px) scale(${s}) rotate(0deg)` },
      ],
      { duration: 650, easing: 'cubic-bezier(0.45, 0, 0.3, 1)' },
    );
    const land = () => {
      fly.remove();
      slot.classList.remove('waiting');
      slot.classList.add('pop');
    };
    anim.onfinish = land;
    anim.oncancel = land;
  }, 380);
}
function glowVein(r) {
  if (!session) return;
  const cells = document.querySelectorAll('#board .cell');
  session.game.regions.forEach((reg, i) => {
    const el = cells[i];
    if (!el || reg !== r) return;
    el.classList.remove('vein-hi');
    void el.offsetWidth;
    el.classList.add('vein-hi');
    setTimeout(() => el.classList.remove('vein-hi'), 1300);
  });
}


// Now and then, a thumbs up for a box crossed out by real thinking: mostly
// after the player has been stuck a while, never often, at most 4 a level.
let thumbs = { count: 0, at: -1e9 };
let lastMoveAt = 0;
function maybeThumbsUp(i, before, idle) {
  const now = performance.now();
  if (thumbs.count >= 4 || now - thumbs.at < 20000) return;
  if (!(idle >= 6000 || Math.random() < 0.18)) return;
  if (!isSmartCross(session.game, before, i)) return;
  // wait out a possible second tap (a double tap digs instead)
  setTimeout(() => {
    if (!session || session.solved || session.marks[i] !== RUBBLE) return;
    const cell = board.querySelector(`[data-cell="${i}"]`);
    if (!cell) return;
    thumbs = { count: thumbs.count + 1, at: performance.now() };
    showThumbsUp(cell);
  }, 380);
}
function showThumbsUp(cell) {
  const r = cell.getBoundingClientRect();
  const el = document.createElement('div');
  el.className = 'thumbs-up';
  el.setAttribute('aria-hidden', 'true');
  el.style.left = `${r.left + r.width / 2}px`;
  el.style.top = `${r.top}px`;
  el.innerHTML = THUMB_SVG;
  document.body.appendChild(el);
  play('nice');
  setTimeout(() => el.remove(), 1200);
}
const THUMB_SVG = `<svg viewBox="0 0 104 104"><defs><linearGradient id="tu-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3b0"/><stop offset=".45" stop-color="#ffc83a"/><stop offset="1" stop-color="#c47a0c"/></linearGradient><radialGradient id="tu-glow"><stop offset="0" stop-color="#ffd76a" stop-opacity=".55"/><stop offset="1" stop-color="#ffd76a" stop-opacity="0"/></radialGradient></defs><circle cx="52" cy="54" r="56" fill="url(#tu-glow)"/><rect x="14" y="42" width="24" height="52" rx="7" fill="url(#tu-gold)" stroke="#3a2008" stroke-width="5"/><path d="M36 46 C44 40 50 30 50 18 C50 9 63 9 64 20 C65 28 63 36 61 42 L80 42 C88 42 91 50 87 56 C92 60 90 67 85 69 C89 73 86 80 80 81 C82 86 78 91 72 91 L44 91 C40 91 36 88 36 84 Z" fill="url(#tu-gold)" stroke="#3a2008" stroke-width="5" stroke-linejoin="round"/><path d="M66 56 H86 M66 69 H84 M66 81 H79" stroke="#000" stroke-opacity=".35" stroke-width="3" stroke-linecap="round" fill="none"/><path d="M53 17 C54 13 59 13 60 19" stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none" opacity=".85"/><path class="tu-star s1" transform="translate(92 14) scale(1.1)" d="M0-10 C1-3 3-1 10 0 C3 1 1 3 0 10 C-1 3-3 1-10 0 C-3-1-1-3 0-10Z" fill="#fff6c8"/><path class="tu-star s2" transform="translate(10 26) scale(0.8)" d="M0-10 C1-3 3-1 10 0 C3 1 1 3 0 10 C-1 3-3 1-10 0 C-3-1-1-3 0-10Z" fill="#ffe27a"/><path class="tu-star s3" transform="translate(96 88) scale(0.6)" d="M0-10 C1-3 3-1 10 0 C3 1 1 3 0 10 C-1 3-3 1-10 0 C-3-1-1-3 0-10Z" fill="#fff"/></svg>`;

function setMarks(changes) {
  const { marks } = session;
  const real = changes.filter(([i, m]) => marks[i] !== m && !(session.revealed.has(i) && m !== DUG));
  if (!real.length) return;
  session.history.push(real.map(([i]) => [i, marks[i]]));
  const crosses = real.filter(([i, m]) => m === RUBBLE && marks[i] === EMPTY).length;
  if (crosses) noteTasks(record(player, 'cross', crosses));
  for (const [i, m] of real) marks[i] = m;
  session.lastChangeAt = performance.now();
  hideStuck();
  session.hint = null;
  saveSession();
  showHint();
  paintBoard();
  checkWin();
}

const cycle = (m) => (m === EMPTY ? RUBBLE : m === RUBBLE ? DUG : EMPTY);

function livesHtml() {
  const lives = session?.lives ?? LIVES_PER_LEVEL;
  return Array.from({ length: LIVES_PER_LEVEL }, (_, k) => `<span class="heart ${k < lives ? '' : 'lost'}">${HEART}</span>`).join('');
}

// A dig the player makes by hand. Digging where there is no treasure costs a life.
function dig(i, next) {
  lastMoveAt = performance.now();
  if (next === DUG && !session.game.solution.includes(i)) return wrongDig(i);
  setMarks(changesFor(i, next));
  if (next === DUG) celebrate(i);
  else if (next === RUBBLE) {
    play('cross');
    navigator.vibrate?.(8);
  } else play('untick');
}

// Encouraging words when a treasure is found: the treasure rises out of the
// ground in 3D, the word appears, and a voice says the same word.
let lastFindAt = 0;

function celebrate(i) {
  // The winning dig solves the board first, so it is still cheered here.
  if (session.victoryWord) return;
  const { game } = session;
  const id = game.veinItems[game.regions[i]];
  const item = ITEM_BY_ID[id];
  const rare = isRare(id);
  const mythical = !!mythicalOf(id);
  const piece = isFragment(id);
  play(rare ? 'rare' : 'find');
  if (mythical) play('bigSting');
  const found = game.solution.filter((j) => session.marks[j] === DUG).length;
  const last = found === game.size;
  const now = performance.now();
  const quick = now - lastFindAt < 7000 && found > 1;
  lastFindAt = now;
  // Every treasure gets a cheer, the last one included.
  const kind = last ? 'last' : rare ? 'rare' : found === game.size - 1 ? 'almost' : quick ? 'streak' : 'find';
  // The last treasure's line rides on the victory fanfare instead of the chime.
  const word = commentate(kind, last ? { chime: false, delay: 0.55 } : {});
  // The last treasure: the victory treasure rain shows this line (see checkWin).
  if (last) {
    session.victoryWord = word;
    return;
  }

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
      ${ART[id] ? `<span class="item-icon tinted burst-art">${tintedIcon(item)}</span>` : `<span class="item-icon big-icon">${item.icon}</span>`}
      <span class="word">${esc(word)}</span>
      <span class="sub">${mythical ? mythicalSub(id) : rare ? `${esc(TREASURE_BY_ID[id]?.rarity || 'Rare')} find: ${esc(item.name)}` : `You found the ${esc(item.name)}`}</span>
    </div>`;
  if (mythical) {
    burst.classList.add('mythical');
    burst.querySelector('.stage').insertAdjacentHTML('afterbegin', `<span class="myth-tag">${piece ? 'FRAGMENT!' : 'MYTHICAL!'}</span>`);
  }
  document.body.appendChild(burst);
  setTimeout(() => burst.remove(), mythical ? 2600 : 1800);
}

// What a Mythical find says under the cheer: a fragment's count towards the
// five, or the payout of a whole one (with its stars).
function mythicalSub(id) {
  const m = mythicalOf(id);
  const name = TREASURE_BY_ID[m].name;
  const st = player.mythicals?.[m] || { found: 0, frags: 0 };
  if (isFragment(id)) {
    const n = st.frags + 1;
    return n >= FRAGMENTS_TO_COMPLETE ? `${esc(name)} complete!` : `${esc(name)} fragment ${n} of ${FRAGMENTS_TO_COMPLETE}`;
  }
  const pay = mythicalPayFor(player, m);
  return `${esc(name)}: +${pay.gold} gold, +${pay.diamonds} diamonds`;
}

function wrongDig(i) {
  // A Lantern Canary (pet level 10+) chirps a warning: the first wrong dig in
  // each mine costs no heart.
  if (warns(player) && !session.canaryWarned) {
    session.canaryWarned = true;
    play('chirp');
    session.history = session.history.filter((step) => !step.some(([j]) => j === i));
    session.marks[i] = RUBBLE;
    paintBoard();
    saveSession();
    toast('Your canary chirped a warning! Nothing buried there, and no heart lost');
    return;
  }
  play('sad');
  session.lives--;
  session.livesLost = (session.livesLost || 0) + 1;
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
  // The heart lifts out of its socket, cracks, and flies off spinning,
  // shedding ruby shards. The socket stays empty.
  const r = heart.getBoundingClientRect();
  const fly = document.createElement('div');
  fly.className = 'heart-fly';
  fly.style.left = `${r.left + r.width / 2}px`;
  fly.style.top = `${r.top + r.height / 2}px`;
  fly.style.setProperty('--s', `${r.width}px`);
  const shards = Array.from({ length: 9 }, (_, k) => {
    const a = (k / 9) * Math.PI * 2 + 0.3;
    const d = 34 + (k % 3) * 16;
    return `<i class="shard" style="--x:${Math.round(Math.cos(a) * d)}px;--y:${Math.round(Math.sin(a) * d)}px;--r:${k * 47}deg"></i>`;
  }).join('');
  fly.innerHTML = `<span class="hf-heart">${HEART}<span class="hf-crack"></span></span>${shards}`;
  document.body.appendChild(fly);
  heart.classList.add('lost', 'emptied');
  play('heartfly');
  setTimeout(() => fly.remove(), 1500);
  setTimeout(() => {
    if (lives.isConnected) lives.innerHTML = livesHtml();
  }, 1500);
}

// The ad for one more life is offered once per level (Hasan 2026-12-12), even
// if the level is restarted, so running out of hearts still matters.
const adLifeOffer = (left) => adsEnabled() && left.life > 0 && !session?.special && player.adLifeLevel !== session?.levelNumber;

function outOfLives() {
  const left = adsLeft(player, today());
  const canPay = player.diamonds >= CONTINUE_PRICE.diamonds;
  openModal(`
    <h2>Out of lives</h2>
    <p class="muted">Three wrong digs on this level. Keep your progress with one more life, or start the level again.</p>
    <div class="win-actions column">
      ${adLifeOffer(left) ? '<button class="primary" data-action="ad-life">Watch an ad for 1 life</button>' : ''}
      <button ${adLifeOffer(left) ? '' : 'class="primary"'} data-action="buy-life" ${canPay ? '' : 'disabled'}>
        Use ${CONTINUE_PRICE.diamonds} diamonds for 1 life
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
    play(next === RUBBLE ? 'cross' : 'untick', 0);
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
    // a click for every box the swipe crosses, the first one included
    const k = drag.changes.length - 1;
    play(drag.value === RUBBLE ? 'cross' : 'untick', k);
    navigator.vibrate?.(6);
  });

  const finish = () => {
    if (!drag) return;
    const { changes } = drag;
    drag = null;
    if (changes.length > 1) lastTap = null; // a drag is never half of a double tap
    const before = session.marks.slice();
    const idle = performance.now() - lastMoveAt;
    lastMoveAt = performance.now();
    setMarks(changes);
    if (changes.length === 1 && changes[0][1] === RUBBLE) maybeThumbsUp(changes[0][0], before, idle);
    // every box already clicked as the finger reached it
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
  const key = value === RUBBLE ? 'r' : '';
  if (el.dataset.k === key) return;
  el.dataset.k = key;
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
  noteTasks(record(player, 'compass'));
  session.hint = h;
  applyHint();
  session.hint = null;
  showHint();
  paintBoard();
}

function startMap() {
  if (session.solved || session.mapBusy) return;
  if (session.mapMode) return closeMap();
  if (player.maps <= 0) return outOf('map');
  session.mapMode = true;
  session.hint = null;
  showHint();
  paintBoard();
  play('paper');
}

function closeMap() {
  session.mapMode = false;
  session.hint = null;
  showHint();
  paintBoard();
}

// While the map is out the board turns into an old parchment map. The scroll
// with the tapping finger and the close button sits in the tool bar under the
// board (its buttons aren't needed then), so it never covers a box.
function syncMapSheet() {
  const area = document.querySelector('.board-area');
  const tools = document.querySelector('.tool-row');
  if (!area) return;
  const sheet = area.querySelector('.map-sheet');
  if (session.mapMode && !sheet) {
    const el = document.createElement('div');
    el.className = 'map-sheet';
    el.innerHTML = `<div class="map-frame" aria-hidden="true"></div>`;
    area.appendChild(el);
    if (tools) {
      const scroll = document.createElement('div');
      scroll.className = 'map-scroll';
      scroll.setAttribute('role', 'status');
      scroll.setAttribute('aria-label', 'Tap any box to reveal the treasure of its colour');
      scroll.innerHTML = `
        <span class="map-scroll-rose" aria-hidden="true">${MAP_ROSE}</span>
        <span class="map-scroll-art">${MAP}</span>
        <span class="map-scroll-hint" aria-hidden="true">${TAP_ICON}<span class="map-x">✕</span></span>
        <button class="map-close" data-action="map-cancel" aria-label="Put the map away">✕</button>`;
      tools.classList.add('map-on');
      tools.appendChild(scroll);
    }
  } else if (!session.mapMode && sheet && !sheet.classList.contains('leaving')) {
    sheet.classList.add('leaving');
    const scroll = tools?.querySelector('.map-scroll');
    scroll?.classList.add('leaving');
    setTimeout(() => {
      sheet.remove();
      scroll?.remove();
      tools?.classList.remove('map-on');
    }, 300);
  }
}

let mapMsgTimer = 0;
function mapMessage(title, sub) {
  const scroll = document.querySelector('.tool-row .map-scroll');
  if (!scroll) return toast(`${title} ${sub}`);
  scroll.querySelector('.map-msg')?.remove();
  const el = document.createElement('div');
  el.className = 'map-msg';
  el.setAttribute('role', 'alert');
  el.innerHTML = `<strong>${esc(title)}</strong><span>${esc(sub)}</span>`;
  scroll.appendChild(el);
  clearTimeout(mapMsgTimer);
  mapMsgTimer = setTimeout(() => {
    el.classList.add('out');
    setTimeout(() => el.remove(), 300);
  }, 2200);
}

function useMapOn(i) {
  if (session.mapBusy) return;
  const { game, marks } = session;
  const vein = game.regions[i];
  const spot = treasureOfVein(game, vein);
  if (marks[spot] === DUG) {
    // This colour's treasure is already out: wiggle that colour, say so on the
    // map scroll (under the board, never over it), charge nothing and keep the map open.
    const cells = [...document.querySelectorAll('#board .cell')].filter((c) => game.regions[Number(c.dataset.cell)] === vein);
    cells.forEach((c) => c.classList.add('map-nope'));
    setTimeout(() => cells.forEach((c) => c.classList.remove('map-nope')), 450);
    mapMessage('Treasure already found!', 'Pick a different colour');
    play('untick');
    return;
  }
  if (!usePowerUp(player, 'map')) return outOf('map');
  save();
  refreshWallet();
  session.usedPowerUps++;
  session.mapBusy = true;
  // Light up the whole colour, draw a dotted trail to the spot and stamp a red X.
  const area = document.querySelector('.board-area');
  const board = document.getElementById('board');
  board.querySelectorAll('.cell').forEach((c) => {
    const j = Number(c.dataset.cell);
    c.classList.toggle('map-vein', game.regions[j] === vein);
  });
  const A = area.getBoundingClientRect();
  const centre = (j) => {
    const r = board.querySelector(`[data-cell="${j}"]`).getBoundingClientRect();
    return [r.left + r.width / 2 - A.left, r.top + r.height / 2 - A.top, r.width];
  };
  const [x1, y1] = centre(i);
  const [x2, y2, w] = centre(spot);
  const mx = (x1 + x2) / 2 + (y2 - y1) * 0.25;
  const my = (y1 + y2) / 2 - (x2 - x1) * 0.25 - 20;
  const trail = document.createElement('div');
  trail.className = 'map-trail';
  trail.innerHTML = `
    <svg width="${A.width}" height="${A.height}" viewBox="0 0 ${A.width} ${A.height}">
      ${i === spot ? '' : `<path d="M${x1} ${y1} Q${mx} ${my} ${x2} ${y2}" pathLength="100" />`}
    </svg>
    <span class="map-stamp" style="left:${x2}px;top:${y2}px;--w:${w}px;animation-delay:${i === spot ? 0.1 : 0.6}s">✕</span>`;
  area.appendChild(trail);
  play('paper');
  setTimeout(() => play('stamp'), i === spot ? 150 : 650);
  setTimeout(() => {
    trail.classList.add('done');
    setTimeout(() => trail.remove(), 400);
    board.querySelectorAll('.map-vein').forEach((c) => c.classList.remove('map-vein'));
    session.mapBusy = false;
    session.mapMode = false;
    session.revealed.add(spot);
    session.hint = null;
    setMarks([[spot, DUG]]);
    celebrate(spot);
    showHint();
    paintBoard();
  }, i === spot ? 700 : 1250);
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

// Victory: gold, gems and confetti rain down the screen with a VICTORY plaque
// and the commentator's line, then the dynamite blows. Transform and opacity
// only, so it stays smooth on phones.
const RAIN_ITEMS = ['gold', 'gold', 'gold', 'diamond', 'ruby', 'emerald', 'silver', 'gold', 'sapphire', 'topaz'];
const RAIN_COLOURS = ['#ffd84a', '#ff7fa8', '#7fe0b0', '#a98bff', '#7fc8ff', '#ffffff'];
const RAIN_MS = 2700;
function victoryRain(word, mythical = null, holdUntil = null) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const el = document.createElement('div');
  el.className = 'victory';
  el.setAttribute('aria-live', 'polite');
  const rnd = (a, b) => a + Math.random() * (b - a);
  let drops = '';
  if (!reduce) {
    // A mine with a Mythical gets a bigger rain, with the Mythical in it.
    const count = mythical ? 52 : 34;
    for (let k = 0; k < count; k++) {
      const id = mythical && k % 5 === 0 ? mythical : RAIN_ITEMS[k % RAIN_ITEMS.length];
      drops += `<img class="v-drop" src="${artUrl(id)}" alt="" style="--x:${rnd(-4, 96).toFixed(1)}vw;--s:${rnd(30, 58).toFixed(0)}px;--d:${rnd(0, 1.1).toFixed(2)}s;--t:${rnd(1.2, 1.7).toFixed(2)}s;--r:${rnd(-540, 540).toFixed(0)}deg" />`;
    }
    for (let k = 0; k < 56; k++) {
      drops += `<i class="v-conf" style="--x:${rnd(0, 100).toFixed(1)}vw;--c:${RAIN_COLOURS[k % RAIN_COLOURS.length]};--d:${rnd(0, 1.2).toFixed(2)}s;--t:${rnd(1.4, 2.1).toFixed(2)}s;--r:${rnd(-900, 900).toFixed(0)}deg;--w:${rnd(-30, 30).toFixed(0)}px"></i>`;
    }
  }
  el.innerHTML = `<div class="v-dim"></div>${drops}
    <div class="v-plaque${mythical ? ' myth' : ''}"><span>VICTORY!</span></div>
    ${word ? `<div class="v-say">${esc(word)}</div>` : ''}`;
  document.body.appendChild(el);
  play('win');
  play('rain');
  navigator.vibrate?.([30, 60, 30]);
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve();
      // With holdUntil, the rain (and its dimmed backdrop) stays until the next
      // screen is up, so the board never shows again in between.
      const leave = () => {
        el.classList.add('out');
        setTimeout(() => el.remove(), 450);
      };
      if (holdUntil) Promise.race([holdUntil, new Promise((r) => setTimeout(r, 5000))]).then(leave);
      else leave();
    }, RAIN_MS);
  });
}

// Hasan (2026-12-09, option B): after the last find the other boxes dim and
// every treasure lifts off the board, swirls round in a ring and gathers into
// one burst of gold light, then the VICTORY rain begins. Transforms and
// opacity only, so it runs on the graphics chip. About 1.2 s.
const GATHER_MS = 1200;
function gatherTreasures(game) {
  const board = document.getElementById('board');
  if (!board || calm()) return Promise.resolve();
  const cells = game.solution.map((i) => board.querySelector(`.cell[data-cell="${i}"]`)).filter((c) => c?.querySelector('img'));
  if (!cells.length) return Promise.resolve();
  board.classList.add('gathering');
  const box = board.getBoundingClientRect();
  const cx = box.left + box.width / 2;
  const cy = box.top + box.height / 2;
  const ring = box.width * 0.3;
  const glow = document.createElement('div');
  glow.className = 'gx-glow';
  Object.assign(glow.style, { left: `${cx}px`, top: `${cy}px` });
  document.body.appendChild(glow);
  glow.animate(
    [
      { opacity: 0, transform: 'translate(-50%, -50%) scale(0.2)' },
      { opacity: 0.55, transform: 'translate(-50%, -50%) scale(0.9)', offset: 0.55 },
      { opacity: 1, transform: 'translate(-50%, -50%) scale(1.6)', offset: 0.85 },
      { opacity: 0, transform: 'translate(-50%, -50%) scale(2.4)' },
    ],
    { duration: GATHER_MS + 350, easing: 'ease-out', fill: 'forwards' },
  ).onfinish = () => glow.remove();
  const flies = cells.map((cell, k) => {
    const img = cell.querySelector('img');
    const a = cell.getBoundingClientRect();
    const size = Math.min(a.width, a.height) * 0.85;
    const fly = img.cloneNode();
    fly.removeAttribute('class');
    fly.className = 'gx-fly';
    Object.assign(fly.style, { left: `${a.left + a.width / 2 - size / 2}px`, top: `${a.top + a.height / 2 - size / 2}px`, width: `${size}px`, height: `${size}px` });
    document.body.appendChild(fly);
    img.style.opacity = '0.2';
    const ox = a.left + a.width / 2;
    const oy = a.top + a.height / 2;
    const ang = (k / cells.length) * Math.PI * 2 - Math.PI / 2;
    const at = (turn, r) => [cx + Math.cos(ang + turn) * r - ox, cy + Math.sin(ang + turn) * r - oy];
    const [x1, y1] = at(0, ring);
    const [x2, y2] = at(Math.PI / 3, ring * 0.85);
    const [x3, y3] = at((Math.PI * 2) / 3, ring * 0.45);
    fly.animate(
      [
        { transform: 'translate(0, 0) scale(1) rotate(0deg)', opacity: 1 },
        { transform: `translate(${x1 * 0.4}px, ${y1 * 0.4 - 18}px) scale(1.35) rotate(-10deg)`, opacity: 1, offset: 0.18 },
        { transform: `translate(${x1}px, ${y1}px) scale(1.2) rotate(0deg)`, opacity: 1, offset: 0.45 },
        { transform: `translate(${x2}px, ${y2}px) scale(1.05) rotate(30deg)`, opacity: 1, offset: 0.65 },
        { transform: `translate(${x3}px, ${y3}px) scale(0.8) rotate(60deg)`, opacity: 1, offset: 0.82 },
        { transform: `translate(${cx - ox}px, ${cy - oy}px) scale(0.3) rotate(90deg)`, opacity: 0 },
      ],
      { duration: GATHER_MS, delay: k * 35, easing: 'cubic-bezier(0.4, 0, 0.3, 1)', fill: 'forwards' },
    );
    return fly;
  });
  play('nice');
  setTimeout(() => play('reward'), GATHER_MS * 0.8);
  navigator.vibrate?.(20);
  return new Promise((resolve) =>
    setTimeout(() => {
      flies.forEach((f) => f.remove());
      resolve();
    }, GATHER_MS + cells.length * 35),
  );
}

function blastCell(game) {
  const mid = (game.size - 1) / 2;
  const d = (i) => Math.hypot(Math.floor(i / game.size) - mid, (i % game.size) - mid);
  return game.solution.reduce((best, i) => (d(i) < d(best) ? i : best), game.solution[0]);
}

// A finished Daily Dig or boss mine: the treasure rain, then a reward screen
// with its own payout. No ride: Home goes back to the mine.
async function winSpecial() {
  const plan = session.special;
  clearSession(plan.id);
  session.marks = session.marks.map((m) => (m === DUG ? DUG : RUBBLE));
  paintBoard();
  document.getElementById('board').classList.add('solved');
  const pay = completeSpecial(player, plan) || { gold: 0, diamonds: 0 };
  const tokensBefore = player.event?.tokens || 0;
  const ev = plan.kind === 'boss' ? 'boss' : 'dailyDig';
  noteTasks(record(player, ev));
  const tokens = (player.event?.tokens || 0) - tokensBefore;
  await save();
  refreshWallet();
  session.specialPay = pay;
  session.collected = true;
  const { game, elapsed } = session;
  const finds = game.solution.map((i) => ITEM_BY_ID[game.veinItems[game.regions[i]]]);
  await gatherTreasures(game);
  await victoryRain(session.victoryWord, null);
  // The prize: a treasure chest (a royal purple one for the boss) drops in,
  // bursts open and the gold and diamonds pop out, with an AD to double them.
  const isBoss = plan.kind === 'boss';
  if (pay.gold || pay.diamonds) {
    await revealReward({
      title: isBoss ? 'Boss beaten!' : 'Daily Dig done!',
      box: isBoss ? 'boss' : 'chest',
      pay: { ...pay },
      double:
        extraAdsLeft(player, today(), 'special2x') > 0
          ? async () => {
              if (!(await watchExtraAd('special2x'))) return false;
              addReward(player, pay);
              await save();
              return true;
            }
          : null,
    });
  } else toast('Done! Today\'s reward was already collected');
  if (tokens) toast(`+${tokens} ${currentEvent().token}s for the ${currentEvent().name}`);
  session.rewardShown = true;
  // Back to the mine, under the curtain.
  if (!calm()) await cover();
  await renderHome();
  await Promise.race([mineShown, new Promise((r) => setTimeout(r, 1500))]);
  await twoFrames();
  if (curtainCovered()) reveal();
}

// Daily tasks just finished by a move: a quick cheer.
function noteTasks(done) {
  if (!done?.length) return;
  save();
  setTimeout(() => {
    play('reward');
    toast(`Task done: ${done[0].text}! Claim it in Daily`);
  }, 600);
}

// Stuck? After 30 seconds with no move, a glowing free Compass is offered for
// an ad (once per mine, while the player still has ads left today).
let stuckTimer = 0;
function watchForStuck() {
  clearInterval(stuckTimer);
  const me = session;
  if (!me) return;
  me.lastChangeAt = performance.now();
  stuckTimer = setInterval(() => {
    if (session !== me || me.solved) return clearInterval(stuckTimer);
    if (me.stuckOffered || me.intro || modal.open || document.hidden || me.mapMode) return;
    if (performance.now() - me.lastChangeAt < 30000) return;
    if (!adsEnabled() || extraAdsLeft(player, today(), 'stuck') <= 0) return clearInterval(stuckTimer);
    me.stuckOffered = true;
    const btn = document.getElementById('stuck-btn');
    if (btn) {
      btn.hidden = false;
      play('hint');
    }
  }, 1000);
}
function hideStuck() {
  const btn = document.getElementById('stuck-btn');
  if (btn && !btn.hidden) btn.hidden = true;
}

async function checkWin() {
  if (session.solved || !isSolved(session.game, session.marks)) return;
  session.solved = true;
  session.mapMode = false;
  session.stopTimer();
  hideStuck();
  if (session.special) return winSpecial();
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
    rush: isWeekend() ? GOLD_RUSH : 1,
  });
  // The pet canary adds its share of the mine's gold (not of a Mythical's payout).
  let petGold = 0;
  if (!wasReplay && player.pet) {
    petGold = Math.round(Math.max(0, reward.gold - (reward.mythical?.gold || 0)) * goldBonus(player, today()));
    if (petGold) {
      addReward(player, { gold: petGold });
      reward.gold += petGold;
    }
  }
  // Daily tasks, the weekly track, event tokens, trophies and the leaderboard.
  let chest = null;
  let tokens = 0;
  if (!wasReplay) {
    const tokensBefore = player.event?.tokens || 0;
    noteTasks(recordClear(player, { finds: finds.filter((f) => f.id !== 'dynamite').length, usedPowerUps: usedPowerUps > 0, livesLost: session.livesLost || 0, seconds: elapsed }));
    tokens = (player.event?.tokens || 0) - tokensBefore;
    chest = earnChest(player, levelNumber, Date.now());
    submitWeek(weekKey(), weekState(player, weekKey()).levels, { title: player.title, crown: !!player.crown });
  }
  // Dynamite is set at the treasure nearest the middle of the mine; it blows up
  // and collects any loose gold or gems in the 8 boxes around it.
  const dynamiteCell = blastCell(game);
  const loot = wasReplay ? [] : blastLoot(levelNumber, game.size, dynamiteCell, player.mineKey);
  const lootTotal = lootValue(loot);
  addReward(player, lootTotal);
  await save();
  refreshWallet();
  session.reward = reward;
  session.tokens = tokens;
  const myth = finds.map((f) => f.id).find(mythicalOf);
  await gatherTreasures(game);
  let rewardUp;
  const rewardOnScreen = new Promise((r) => (rewardUp = r));
  const rained = victoryRain(session.victoryWord, myth ? mythicalOf(myth) : null, rewardOnScreen);
  let blastOver;
  const blastDone = new Promise((r) => (blastOver = r));

  const nextNumber = levelNumber + 1;
  const nextInfo = levelInfo(nextNumber);
  const newLayer = nextInfo.difficulty !== info.difficulty && UNLOCK_AT.includes(nextNumber) && showsLayer(DIFFICULTIES.indexOf(nextInfo.difficulty)) ? nextInfo.difficulty : null;
  const left = adsLeft(player, today());

  session.earned = wasReplay ? null : { gold: reward.gold + lootTotal.gold, diamonds: (reward.diamonds || 0) + lootTotal.diamonds };
  // The cleared-mine screen is built (hidden) while the treasure rain falls and
  // the dynamite goes off, so its 3D chest is ready the moment the blast ends:
  // the chest and the banner appear together, with no wait in between. It
  // starts once the rain is under way (the rain runs on the graphics chip).
  const shown = new Promise((r) => setTimeout(r, 700)).then(() => openReward({
    title: wasReplay ? 'Replay done!' : 'Mine cleared!',
    meta: `<span class="rw-chip rw-level">Level ${levelNumber}</span>${showsLayer(DIFFICULTIES.indexOf(info.difficulty)) ? `<span class="rw-chip rw-layer li-tier-${DIFFICULTIES.indexOf(info.difficulty)}">${esc(info.difficulty.name)}</span>` : ''}<span class="rw-chip rw-time"><span class="ui-icon">${CLOCK_ICON}</span>${formatTime(elapsed)}</span>`,
    finds: finds.map((f) => f.id),
    gold: wasReplay ? 0 : reward.gold + lootTotal.gold,
    gems: wasReplay ? 0 : (reward.diamonds || 0) + lootTotal.diamonds,
    notes: [
      wasReplay ? '<span class="rw-badge plain">Practice run, no rewards</span>' : '',
      reward.perfect ? '<span class="rw-badge gold">★ No power-ups bonus</span>' : '',
      reward.rush ? '<span class="rw-badge gold">Weekend Gold Rush ×1.5</span>' : '',
      reward.boss ? '<span class="rw-badge gold">Boss level: gold ×2</span>' : '',
      petGold ? `<span class="rw-badge pet">Canary +${petGold} gold</span>` : '',
      chest ? '<span class="rw-badge gift">Bonus chest earned!</span>' : '',
      tokens ? `<span class="rw-badge event" style="--ev:${currentEvent().color}">+${tokens} ${esc(currentEvent().token)}${tokens > 1 ? 's' : ''}</span>` : '',
      gift ? '<span class="rw-badge gift">Level gift added</span>' : '',
      newLayer ? `<span class="rw-badge layer">New layer: ${esc(newLayer.name)}</span>` : '',
      reward.found && !reward.found.completed ? `<span class="rw-badge myth">${esc(TREASURE_BY_ID[reward.found.id].name)} fragment ${reward.found.frags}/${FRAGMENTS_TO_COMPLETE}</span>` : '',
      reward.mythical ? `<span class="rw-badge myth">Mythical: ${esc(TREASURE_BY_ID[reward.mythical.id].name)}${reward.found.newStar ? ` · ${STAR_NAMES[reward.found.stars - 1]} star!` : ''}</span>` : '',
      ...(reward.sets || []).map((set) => `<span class="rw-badge gift">${esc(set.name)} complete! +${SHOP_BY_ID[set.item].name}</span>`),
    ].filter(Boolean),
    actions: `
      <button class="primary blast-button" data-action="next"><span class="item-icon">${ITEM_BY_ID.dynamite.icon}</span><span>${wasReplay ? `Back to level ${player.level}` : `Blast to level ${nextNumber}`}</span></button>
      <div class="rw-chips">
        <button class="rw-chip" data-action="home"><span class="ui-icon">${HOME_ICON}</span>Home</button>
        ${!wasReplay && adsEnabled() && left.doubleGold > 0 ? `<button class="rw-chip ad" data-action="ad-double" id="ad-double"><span class="rw-ad-tag">AD</span>${reward.rush ? 'Gold ×3' : 'Loot ×2'}</button>` : ''}
        ${reward.mythical && adsEnabled() && left.doubleMythical > 0 ? `<button class="rw-chip ad myth" data-action="ad-double-mythical" id="ad-double-mythical"><span class="rw-ad-tag">AD</span>Mythical ×2</button>` : ''}
      </div>`,
    after: blastDone.then(() => {
      play('reward');
    }),
  }));
  await rained;
  // The first time a Mythical is completed: a trophy moment, then it goes on the shelf.
  if (reward.found?.firstTime) await trophyMoment(reward.found.id);
  // A completed Mythical opens like every reward: its gold and diamonds pop out
  // of the box, so the player sees what it paid (Hasan 2026-12-11). A finished
  // round adds its bonus.
  if (reward.found?.completed) {
    const f = reward.found;
    await revealReward({
      title: f.roundDone ? `Round ${f.roundDone} complete!` : `${TREASURE_BY_ID[f.id].name}!`,
      box: f.roundDone ? 'trophy' : 'chest',
      pay: { gold: f.pay.gold, diamonds: f.pay.diamonds, treasure: f.id },
    });
  }
  // Hasan (2026-12-09): no going back to the board after the rain. The rain
  // stays up until the treasure vault is on screen and then fades over it;
  // the dynamite's loot is already counted in the vault's total.
  blastOver();
  await shown;
  rewardUp();
  session.rewardShown = true;
  if (!wasReplay) {
    // A friend's code pays out on level 1; a clean win may ask for stars.
    await afterLevel(levelNumber);
    if (shouldAskRating(levelNumber, session.livesLost || 0)) setTimeout(() => { if (!modal.open && !session?.wantsHome) askRating(); }, 900);
  }
  // Home was tapped while the treasure rain or the blast played: ride home now.
  if (session.wantsHome) goNext({ home: true });
}

// The cleared-mine screen: a 3D chest fills with what was earned.
let reward3d = null;
async function openReward({ title, meta, finds, gold, gems, notes, actions, after = Promise.resolve() }) {
  closeReward();
  const panelHtml = `
      <h2 class="rw-title"><span>${title}</span></h2>
      <p class="rw-meta">${meta}</p>
      ${notes.length ? `<p class="rw-badges">${notes.join('')}</p>` : ''}
      <div class="rw-actions">${actions}</div>`;
  // The chest built at the start of this level is used as it is.
  const early = preReward && preReward.scene && preReward.level === session?.levelNumber && preReward.el.isConnected ? preReward : null;
  if (early) {
    preReward = null;
    const el = early.el;
    el.id = 'reward';
    el.querySelector('.reward-panel').innerHTML = panelHtml;
    const scene = early.scene;
    reward3d = scene;
    scene.resize?.();
    let lastClink = 0;
    scene.onLand((gem) => {
      const now = performance.now();
      if (now - lastClink < 70) return;
      lastClink = now;
      play(gem ? 'reward' : 'coin');
    });
    await after;
    await Promise.race([scene.ready, new Promise((r) => setTimeout(r, 3000))]);
    if (!el.isConnected) return;
    el.classList.remove('preparing');
    scene.play();
    el.querySelector('.blast-button')?.focus();
    return;
  }
  dropPreReward();
  const el = document.createElement('div');
  el.className = 'reward preparing';
  el.id = 'reward';
  el.innerHTML = `
    <canvas class="reward-canvas"></canvas>
    <div class="reward-panel">${panelHtml}
    </div>`;
  document.body.appendChild(el);
  let scene = null;
  try {
    el.classList.add('full');
    const panel = el.querySelector('.reward-panel');
    scene = createVault(el.querySelector('canvas'), { gold, gems, finds, artUrl, reduceMotion: matchMedia('(prefers-reduced-motion: reduce)').matches, bottomInset: () => panel.offsetHeight });
    reward3d = scene;
    let lastClink = 0;
    scene.onLand((gem) => {
      const now = performance.now();
      if (now - lastClink < 70) return;
      lastClink = now;
      play(gem ? 'reward' : 'coin');
    });
  } catch {
    // No WebGL: show the treasures as pictures instead.
    const spot = el.querySelector('canvas, .vault');
    if (spot) spot.outerHTML = `<ul class="finds reward-fallback">${finds.map((id) => `<li><span class="item-icon">${ITEM_BY_ID[id].icon}</span></li>`).join('')}</ul>`;
  }
  // Show it all at once: when the blast is over and the chest is ready to draw
  // (never more than 3 s past the blast, even on a very slow phone).
  await after;
  if (scene) await Promise.race([scene.ready, new Promise((r) => setTimeout(r, 3000))]);
  if (!el.isConnected) return;
  el.classList.remove('preparing');
  scene?.play();
  el.querySelector('.blast-button')?.focus();
}

// What the player collects from the blast: big game numbers that pop in and
// count up with coin ticks.
function tallyHtml({ gold = 0, diamonds = 0 }) {
  return `<div class="tally">
      ${gold ? `<div class="tally-row"><span class="tally-icon">${ITEM_BY_ID.gold.icon}</span><b data-to="${gold}">0</b></div>` : ''}
      ${diamonds ? `<div class="tally-row gems"><span class="tally-icon">${ITEM_BY_ID.diamond.icon}</span><b data-to="${diamonds}">0</b></div>` : ''}
    </div>`;
}

function countUp(tally) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const nums = [...tally.querySelectorAll('b[data-to]')];
  const dur = reduce ? 0 : 1400;
  tally.classList.add('show');
  const t0 = performance.now();
  let lastTick = 0;
  const step = (now) => {
    if (!tally.isConnected) return;
    // (the frame's time can be a hair before t0: never count below zero, it showed "+-1")
    const k = dur ? Math.min(1, Math.max(0, (now - t0) / dur)) : 1;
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
}

function closeReward() {
  reward3d?.dispose();
  reward3d = null;
  document.getElementById('reward')?.remove();
}


// The next level's name on a wooden plaque, in the game's chunky lettering.
function levelPlaque(n, info) {
  const tier = DIFFICULTIES.indexOf(info.difficulty);
  return `<div class="blast-title li-tier-${tier}">
    ${showsLayer(tier) ? `<span class="bt-layer">${esc(info.difficulty.name)}</span>` : ''}
    <span class="bt-kicker">Level</span><strong>${n}</strong>
  </div>`;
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
      ${levelPlaque(levelNumber, info)}`;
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
  const haul = bonus && (bonus.gold || bonus.diamonds) ? tallyHtml(bonus) : '';
  overlay.innerHTML = `<canvas></canvas>
    ${levelPlaque(to, info)}${haul}`;
  document.body.appendChild(overlay);
  // the cleared-mine screen stays underneath until the ride has faded in over it
  setTimeout(closeReward, 280);
  let ride = null;
  let reused = false;
  try {
    if (!threeOk) throw new Error('no WebGL');
    const { createMine, RIDE_SECONDS } = await import('../three/mine.js');
    // Reuse the mine from the home screen when it is at this station: no
    // building, no shader compiling, so the ride starts without a hitch.
    if (mine?.canvas && mine.key?.startsWith(`${from}|`)) {
      reused = true;
      ride = mine;
      mine.key = null; // its signs now show the old level, so home rebuilds it later
      overlay.querySelector('canvas').replaceWith(mine.canvas);
      mine.setInteractive(false);
      mine.resume();
    } else ride = createMine(overlay.querySelector('canvas'), {
      level: from,
      layerOf: (lv) => DIFFICULTIES.indexOf(levelInfo(Math.min(lv, to)).difficulty),
      interactive: false,
      reduceMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
      helmet: player.equipped?.helmet,
      cartStyle: player.equipped?.cart,
      pet: player.pet ? stageOf(player.pet.level).id : null,
      petStyle: PET_FLY,
    });
    // The blast goes off 62% of the way through the ride.
    const blastMs = (0.25 + 0.62 * RIDE_SECONDS) * 1000;
    setTimeout(() => play('blast'), blastMs);
    if (haul) setTimeout(() => countUp(overlay.querySelector('.tally')), blastMs + 400);
    await ride.rideTo(to, bonus);
    overlay.classList.add('arrived');
    await new Promise((r) => setTimeout(r, haul ? 2200 : 700));
  } catch (err) {
    console.warn('3D ride unavailable', err);
    overlay.remove();
    play('blast');
    if (haul) toast(`Blast haul: ${describeReward(bonus).replace('diamond', 'gem')}`);
    return blast(to);
  }
  // The curtain falls over the ride, and the next screen is swapped in behind
  // it (the cleared board never peeks through between the two).
  if (calm()) {
    overlay.classList.add('out');
    await new Promise((r) => setTimeout(r, 300));
  } else await cover();
  if (reused) ride.pause();
  else ride?.dispose();
  overlay.remove();
}

// After a cleared mine, Blast and Home both ride the cart down the rail: the
// dynamite goes off and the gold and gems are collected. Blast then starts the
// next mine; Home stops at the home screen. Nothing earned is ever skipped.
let riding = false;
async function goNext({ home = false } = {}) {
  if (riding) return;
  if (modal.open) modal.close();
  const next = player.level;
  const from = session?.levelNumber ?? next - 1;
  const ride = from === next - 1 && !session?.collected;
  if (!ride) closeReward();
  if (session) session.collected = true;
  if (!home) fetchLevel(next).catch(() => {});
  if (ride) {
    riding = true;
    try {
      // Gold and gems fly out of the rock as the cart blasts through.
      // Everything earned in the mine is collected in the blast, plus the breakthrough bonus.
      const bonus = claimBreakthrough(player, next);
      if (bonus) await save();
      const earned = session?.earned || { gold: 0, diamonds: 0 };
      const haul = { gold: earned.gold + (bonus?.gold || 0), diamonds: earned.diamonds + (bonus?.diamonds || 0) };
      await rideToNext(from, next, haul.gold || haul.diamonds ? haul : null);
      refreshWallet();
    } finally {
      riding = false;
    }
  }
  if (home) {
    renderHome();
    if (curtainCovered()) {
      // lift the curtain once the mine has drawn (or after a moment, whatever happens)
      await Promise.race([mineShown, new Promise((r) => setTimeout(r, 1500))]);
      await twoFrames();
      reveal();
    }
    return;
  }
  if (shouldShowInterstitial(player, next)) {
    player.lastInterstitialLevel = next;
    player.lastInterstitialAt = Date.now();
    save();
    await showInterstitial();
  }
  startLevel(next);
}

// ---------- Wiring ----------

async function onAction(action, target) {
  switch (action) {
    case 'retry-level':
      startLevel(player.level);
      break;
    case 'home':
      if (riding) return;
      if (modal.open) modal.close();
      // Leaving a cleared mine still rides the rail, blasts and collects the haul.
      if (session?.solved && !session.special && !session.collected && session.levelNumber === player.level - 1) {
        // Still celebrating: ride home as soon as the Mine cleared screen is ready.
        if (!session.rewardShown) return void (session.wantsHome = true);
        return goNext({ home: true });
      }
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
    case 'book':
      return openBook();
    case 'lamp':
      return useLamp(target);
    case 'shop-tab':
      return openShop(target.dataset.tab);
    case 'ad-privacy':
      if (modal.open) modal.close();
      return showPrivacyChoices();
    case 'help':
      return openHelp();
    case 'invite-share':
      return onShare();
    case 'rate-yes':
      return rateYes();
    case 'rate-no':
      return rateNo();
    case 'update-now':
      return updateNow(target?.dataset.forced === '1');
    case 'delete-data':
      return confirmDelete();
    case 'delete-data-yes':
      return deleteEverything(target);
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
      // Doubles the whole haul (gold and diamonds, the blast loot too). The
      // Mythical's payout has its own ×2 ad, so it isn't doubled here. During
      // the weekend Gold Rush the mine already paid ×1.5, so this makes it ×3.
      // Event tokens from the mine are doubled too.
      const earned = session?.earned || { gold: 0, diamonds: 0 };
      const amount = {
        gold: Math.max(0, earned.gold - (session?.reward?.mythical?.gold || 0)),
        diamonds: Math.max(0, earned.diamonds - (session?.reward?.mythical?.diamonds || 0)),
      };
      const watched = await showRewarded('doubleGold');
      if (watched && rewardAdWatched(player, today(), 'doubleGold', amount)) {
        if (session?.tokens) addTokens(player, session.tokens);
        if (session?.earned) session.earned = { gold: earned.gold + amount.gold, diamonds: earned.diamonds + amount.diamonds };
        await save();
        refreshWallet();
        play('reward');
        toast(`Loot doubled: +${describeReward(amount) || 'nothing'}`);
        document.getElementById('ad-double')?.remove();
      } else target.disabled = false;
      return;
    }
    case 'ad-special-double': {
      target.disabled = true;
      const pay = session?.specialPay;
      if (pay && (await watchExtraAd('special2x'))) {
        addReward(player, pay);
        await save();
        refreshWallet();
        play('reward');
        toast(`Doubled: +${describeReward(pay)}`);
        target.remove();
      } else target.disabled = false;
      return;
    }
    case 'stuck-compass': {
      hideStuck();
      const watched = await watchExtraAd('stuck');
      if (!watched || !session) return;
      player.compasses++;
      await save();
      refreshWallet();
      toast('Free Compass added');
      return useCompass();
    }
    case 'ad-double-mythical': {
      target.disabled = true;
      const m = session?.reward?.mythical;
      const watched = m && (await showRewarded('doubleMythical'));
      if (watched && rewardAdWatched(player, today(), 'doubleMythical', { gold: m.gold, diamonds: m.diamonds })) {
        await save();
        refreshWallet();
        play('reward');
        toast(`Mythical doubled: +${m.gold} gold, +${m.diamonds} diamonds`);
        target.remove();
      } else target.disabled = false;
      return;
    }
    case 'ad-free': {
      const kind = target.dataset.kind;
      if (modal.open) modal.close(); // the ad shows over the game, not under the shop
      const watched = await showRewarded(kind);
      const given = watched && rewardAdWatched(player, today(), kind);
      if (given) {
        await save();
        refreshWallet();
        play('reward');
        toast(`${describeReward(given)} added`);
      }
      return openShop('free');
    }
    case 'next':
      return goNext();
    case 'special-home':
      closeReward();
      return renderHome();
    case 'privacy':
      // Inside the game, with a Done button, so there's always a way back
      // (Hasan 2026-12-11: in the app the page had no way home).
      openModal(`<div class="privacy-sheet tab-sheet">
        <h2>Privacy policy</h2>
        <iframe class="privacy-frame" src="privacy.html?in=app" title="Privacy policy"></iframe>
        <div class="win-actions"><button class="primary" data-action="settings">Done</button></div>
      </div>`);
      return;
    case 'ad-life': {
      modal.close();
      const watched = await showRewarded('life');
      if (watched && rewardAdWatched(player, today(), 'life')) {
        if (session) player.adLifeLevel = session.levelNumber;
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
      if (session?.special) {
        const plan = session.special;
        clearSession(plan.id);
        session.solved = true;
        if (plan.kind === 'boss' && bossTriesLeft(player, plan.week) <= 0) {
          renderHome();
          return extrasAction('x-weekly');
        }
        return startSpecial(plan);
      }
      clearSession(session?.levelNumber ?? player.level);
      if (session) session.solved = true; // so leaving doesn't save the lost attempt
      return startLevel(session?.levelNumber ?? player.level);
  }
  if (action?.startsWith('x-')) return extrasAction(action, target);
  if (action?.startsWith('pet-')) return petAction(action, target);
  if (!session) return;
  switch (action) {
    case 'vein-glow':
      glowVein(Number(target.dataset.vein));
      break;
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
    case 'map-cancel':
      return closeMap();
    case 'dismiss-hint':
      session.hint = null;
      session.mapMode = false;
      showHint();
      return paintBoard();
  }
}

// Every button gives a soft wooden click (board cells and Play have their own sounds).
document.addEventListener('pointerdown', (e) => {
  const b = e.target.closest('button, [role="button"], summary, input.switch');
  if (!b || b.disabled || b.matches('[data-cell], #play-button')) return;
  play('tap');
});

document.addEventListener('click', (e) => {
  const target = e.target.closest('[data-action], [data-play]');
  if (!target || target.disabled) return;
  if (target.id === 'play-button') {
    startSelected();
    return;
  }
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

// The practice mine: a tiny guided board for brand-new players.
let practiceRun = null;
async function openPractice() {
  await ensureArt(['gold', 'diamond', 'ruby', 'silver']);
  practiceSheet.innerHTML = practiceHtml();
  practiceRun?.stop();
  practiceSheet.showModal();
  practiceRun = mountPractice(practiceSheet, ART, () => practiceSheet.open && practiceSheet.close());
}
practiceSheet.addEventListener('close', () => {
  practiceRun?.stop();
  localStorage.setItem(SEEN_HOWTO, '1');
  if (player.isNew) {
    player.isNew = false;
    welcome();
  }
});

let walkthrough = null;
// A brand-new player sees the How to play video first, then the hands-on practice mine.
let introThenPractice = false;
async function openHowTo() {
  await ensureArt(['compass', 'map', 'heart']);
  howto.innerHTML = howToHtml(ART);
  walkthrough?.stop();
  walkthrough = mountWalkthrough(howto, ART);
  howto.showModal();
}

howto.addEventListener('close', () => {
  walkthrough?.stop();
  if (introThenPractice) {
    // the practice mine marks the intro as seen when it closes
    introThenPractice = false;
    openPractice();
    return;
  }
  localStorage.setItem(SEEN_HOWTO, '1');
  if (player.isNew) {
    player.isNew = false;
    welcome();
  }
});

// The loading screen: the logo gets dug out (tiles drop in, a pickaxe cracks
// the rock, the diamond bursts out, the name lands). It is all CSS. Nothing
// heavy runs while it plays: the 3D mine and item pictures are built only once
// the logo has landed and holds still, so the animation never stutters.
const boot = document.getElementById('boot');
// The loader's CSS is written for a 6 s bar and a 3.6 s logo. index.html starts
// it only once the phone has drawn its first frame (window.bootT0) and plays the
// logo LOGO_RATE and the bar BAR_RATE times faster (the numbers must match).
// Hasan (2026-12-09): "butter smooth, it's the first impression; okay even if
// 1 second is added". So the logo plays slow enough to see the pickaxe swing,
// and nothing heavy runs while anything on the loader moves: building the 3D
// mine stalls the phone's graphics chip too (its shaders compile there). The
// mine is built once the diamond has popped (shaders in the background where
// the phone allows), and the moment the bar is full (2.7 s) the loader fades
// into the home screen: no waiting at 100% (Hasan, 2026-12-09).
// Logo at 1.5x (was 2.2): Hasan wants the pickaxe's whole swing to flow smoothly.
const LOGO_RATE = 1.5;
const BAR_RATE = 2.2;
const BAR_WRITTEN = 6000;
const BOOT_MIN = 3650 / LOGO_RATE;
const BOOT_FADE = 300;
const BAR_TOTAL = BAR_WRITTEN / BAR_RATE;
const bootSince = () => performance.now() - (window.bootT0 ?? performance.now());
const barLeft = () => Math.max(150, BAR_TOTAL - bootSince());
function bootProgress(k) {
  boot?.style.setProperty('--p', k.toFixed(3));
}
// How long until the loader is gone once the mine is drawn (it fades right then),
// so the mine's own intro waits for it.
function bootLeft() {
  if (!boot?.isConnected || boot.classList.contains('gone')) return 0;
  return BOOT_FADE;
}
const calmBoot = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// Waits until the loader's own clock (CSS as written, in ms) reaches t.
function bootAt(t) {
  if (calmBoot()) return Promise.resolve();
  return new Promise((r) => {
    const check = () => {
      if (window.bootT0 == null) return setTimeout(check, 50);
      setTimeout(r, Math.max(0, t / LOGO_RATE - bootSince()));
    };
    check();
  });
}
function bootPlayed() {
  if (calmBoot()) return new Promise((r) => setTimeout(r, 300));
  return bootAt(BOOT_MIN * LOGO_RATE);
}
const twoFrames = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
// The bar fills at one steady speed and is full BAR_TOTAL ms after the start,
// all on the graphics chip. This hands the 100% sparkle to CSS with its exact
// start time and resolves once the sparkle has finished.
function msUntilFull() {
  const anim = boot?.querySelector('.boot-fill')?.getAnimations().find((a) => a.animationName === 'bar-go');
  if (anim?.startTime == null) return barLeft();
  return Math.max(0, (250 + BAR_WRITTEN - (performance.now() - anim.startTime) * anim.playbackRate) / anim.playbackRate);
}
const SPARKLE_MS = 120; // the sparkle keeps playing while the loader fades
function finishBootBar() {
  if (!boot || calmBoot()) return Promise.resolve();
  const full = msUntilFull();
  boot.style.setProperty('--done-in', `${Math.round(full)}ms`);
  boot.classList.add('armed');
  setTimeout(() => {
    try {
      window.bootReadySfx?.play().catch(() => {});
    } catch {}
  }, full);
  return new Promise((r) => setTimeout(r, full + SPARKLE_MS));
}
// The mine is drawn: the loader fades out over it.
function fadeBoot() {
  if (!boot || calmBoot()) return Promise.resolve();
  boot.classList.add('gone');
  return new Promise((r) => setTimeout(r, BOOT_FADE));
}

// Tablets and laptops: scale the game column up with the screen (CSS --ui-z).
function setUiZoom() {
  const z = Math.min(1.6, Math.max(1, Math.min(innerWidth / 430, innerHeight / 880)));
  document.documentElement.style.setProperty('--ui-z', z.toFixed(3));
}
setUiZoom();
addEventListener('resize', setUiZoom);

async function init() {
  initSound();
  // Light work runs while the logo plays: the player, the first mine (built in
  // a worker, off the main thread) and fetching the 3D code.
  bootProgress(0.05);
  const playerReady = initAuth().then(loadPlayer).then(async (p) => {
    player = p;
    await save(); // also stores the mine key for players from before it existed
    pruneLevelCache();
    bootProgress(0.3);
    return fetchLevel(player.level).catch(() => {});
  });
  const landingCode = import('../three/mine.js')
    .then(() => import('../three/scan-head.js'))
    .then((m) => m.preloadScanHead())
    .catch(() => {});
  // the pictures decode off the main thread, so they can load while the logo plays
  await Promise.all([playerReady, landingCode, loadArt()]);
  // The home screen and its 3D mine start building behind the loader as soon
  // as the player is known, not after the logo, so the mine is drawn by the
  // time the bar fills (it used to come in late, over a dark screen). The
  // logo's moves run on the graphics chip and carry on undisturbed.
  // The bar never waits for anything: it fills at its own steady speed. Its
  // finish (sparkle, then fade) is handed to the graphics chip now, before the
  // heavy building starts, so it lands on time however busy the phone gets.
  // If the mine is still being built when it's full, it fades in once drawn.
  setupHelp({
    openModal,
    play,
    toast,
    details: () => {
      const me = getCurrentUser();
      return {
        Player: me.username,
        Name: me.name || '-',
        Level: player.level,
        Gold: player.gold,
        Diamonds: player.diamonds,
        App: window.Capacitor?.isNativePlatform?.() ? 'Android app' : 'Website',
        Phone: navigator.userAgent,
        Screen: `${innerWidth}x${innerHeight} @${devicePixelRatio}`,
        Sent: new Date().toISOString(),
      };
    },
  });
  helpEvents(modal);
  setupGrowth({
    openModal,
    modal,
    reveal: revealReward,
    player: () => player,
    save,
    toast,
    play,
    refreshWallet,
    openHelp,
    // waits until the player is on the home screen with nothing else open
    whenIdle: () => new Promise((done) => {
      const t = setInterval(() => {
        if (document.body.classList.contains('on-landing') && !modal.open && !document.querySelector('.reveal, .boot')) {
          clearInterval(t);
          done();
        }
      }, 800);
    }),
  });
  setupReveal({
    modal,
    wallet: () => ({ gold: player.gold, diamonds: player.diamonds }),
    play,
    calm,
    adsEnabled,
    refreshWallet,
    artUrl,
    treasureName: (id) => TREASURE_BY_ID[id]?.name || id,
    icons: { gold: GOLD_ICON, diamond: DIAMOND_ICON, compass: COMPASS, map: MAP },
  });
  // Miner's Chest: every rewarded ad watched fills one step; the fifth opens a
  // big chest (after the ad's own reward has shown).
  onRewardWatched(async () => {
    const pay = noteAdForChest(player);
    await save();
    if (!pay) return;
    setTimeout(() => {
      refreshWallet();
      revealReward({
        title: "Miner's Chest!",
        box: 'chest',
        pay: { gold: pay.gold, diamonds: pay.diamonds, compasses: pay.compasses, ...(pay.found ? { fragment: `${pay.found.id}-piece` } : {}) },
      }).then(() => {
        if (modal.open && document.querySelector('.shop')) openShop(shopTab);
      });
    }, 1600);
  });
  setupExtras({
    reveal: revealReward,
    player: () => player,
    save,
    toast,
    openModal,
    modal,
    play,
    showRewarded,
    adsEnabled,
    refreshWallet,
    describeReward,
    artUrl,
    calm,
    startSpecial,
    icons: { gold: GOLD_ICON, diamond: DIAMOND_ICON, compass: COMPASS, map: MAP },
  });
  setupPet({
    reveal: revealReward,
    player: () => player,
    save,
    toast,
    openModal,
    modal,
    play,
    showRewarded,
    adsEnabled,
    refreshWallet,
    describeReward,
    calm,
    threeOk: () => threeOk,
    remountMine: () => document.body.classList.contains('on-landing') && mountMine(),
    hopOnCart: () => mine?.petHop?.(),
    refreshRails,
    icons: { gold: GOLD_ICON, diamond: DIAMOND_ICON },
  });
  document.getElementById('player-name').textContent = displayName();
  // Nothing heavy while the pickaxe swings and the diamond pops. Once both have
  // landed, the hammer and diamond hold still (.build) while the mine is built,
  // so the building never competes with their motion. The bar keeps filling on
  // the graphics chip, so the mine is ready by 100%: the loader goes straight on.
  await bootAt(2300);
  boot?.classList.add('build');
  renderHome();
  await bootPlayed();
  // The logo has landed: it holds still while the bar finishes.
  boot?.classList.add('hold');
  bootProgress(0.7);
  await finishBootBar();
  // Full: on to the home screen at once (a moment's grace if the mine is
  // nearly drawn; if not, it fades in on its own).
  await Promise.race([mineShown, new Promise((r) => setTimeout(r, 250))]);
  await fadeBoot();
  bootProgress(1);
  boot?.remove();
  // Left the game on the Mine cleared screen last time: the blast bonus is still theirs.
  if (player.level > 1 && (player.lastBreakthrough || 0) < player.level) {
    const missed = claimBreakthrough(player, player.level);
    await save();
    refreshWallet();
    if (missed && (missed.gold || missed.diamonds)) toast(`Blast haul collected: ${describeReward(missed)}`);
  }
  // Android app: Google's ad consent form (where required), then AdMob loads its
  // first ads. Loading an ad spins up a whole extra web page inside the phone,
  // which made the home screen stutter right as the loader faded. So it waits
  // until the cart's arrival has played and the phone is idle.
  setTimeout(() => (window.requestIdleCallback ? requestIdleCallback(() => initAds(), { timeout: 3000 }) : initAds()), 4500);
  // New players watch the How to play video, then get the hands-on practice mine
  // (Hasan 2026-12-21: some players didn't understand the game). The video is also in Settings.
  if (!localStorage.getItem(SEEN_HOWTO)) {
    introThenPractice = true;
    openHowTo();
  }
  else if (player.isNew) {
    player.isNew = false;
    welcome();
  } else maybeDailyWelcome();
  // Last week's leaderboard place pays out once.
  setTimeout(() => payLastWeek().catch(() => {}), 4000);
  // Friends who joined with my code pay out; Google Play may have a newer build.
  setTimeout(() => collectInvites().catch(() => {}), 6000);
  setTimeout(() => checkForUpdate().catch(() => {}), 5000);
  // Build today's Daily Dig and this week's boss mine in the background, so
  // they open at once (the boss is a big mine and takes a few seconds).
  setTimeout(() => {
    if (isOpen(player, 'dailyDig')) fetchSpecial(dailyDigPlan(dayKey())).catch(() => {});
    if (isOpen(player, 'boss')) setTimeout(() => fetchSpecial(bossPlan(weekKey())).catch(() => {}), 8000);
  }, 12000);
}

init();

// Fetch the commentator's clips after the first touch, so the first shout is instant.
if (typeof window !== 'undefined') window.addEventListener('pointerdown', () => preloadVoice(), { once: true });
