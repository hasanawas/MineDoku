// Daily, weekly and monthly things to come back for, and what they pay.
// Pure functions on the player's saved state (like economy.js), so they can be
// tested and later checked on the server unchanged.
//
//   Daily:   Daily Dig (one puzzle, the same for everyone), 3 daily tasks,
//            the 7-day login calendar (an ad saves a missed day), the lucky
//            wheel and free gift (every 4 hours early on, then daily).
//   Weekly:  the challenge track (10 steps, a Mythical fragment at the end),
//            the boss mine, the weekend Gold Rush, the leaderboard.
//   Monthly: a themed event with its own tokens, reward track and title.
//   Always:  bonus chests every 5 levels, the mystery cart, achievements.
//
// Ads are the game's only income, so almost everything here has a rewarded-ad
// shortcut: watch to skip a wait, double a payout, or get one more go.

import { levelInfo, difficultyIndex } from './schedule.js';
import { addReward, collectMythical, LIVES_PER_LEVEL } from './economy.js';
import { TREASURES, unlockedTreasures, unlockedMythicals, seasonMythical, fragmentId, newAt } from './treasures.js';

// ---------- Dates (the player's own time zone) ----------

const pad = (n) => String(n).padStart(2, '0');
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dayNum = (key) => Math.floor(Date.parse(`${key}T00:00:00Z`) / 86400000);
export const daysBetween = (a, b) => dayNum(b) - dayNum(a);
// Weeks start on Monday; a week is named by its Monday.
export function weekKey(d = new Date()) {
  const m = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  m.setDate(m.getDate() - ((m.getDay() + 6) % 7));
  return dayKey(m);
}
export function lastWeekKey(d = new Date()) {
  const m = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 7);
  return weekKey(m);
}
export const isWeekend = (d = new Date()) => d.getDay() === 0 || d.getDay() === 6;
// Milliseconds until the next local midnight / next Monday.
export function msToTomorrow(d = new Date()) {
  const t = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
  return t - d;
}
export function msToNextWeek(d = new Date()) {
  const t = new Date(d.getFullYear(), d.getMonth(), d.getDate() + (7 - ((d.getDay() + 6) % 7)));
  return t - d;
}
export function formatWait(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h >= 24) return `${Math.floor(h / 24)}d ${h % 24}h`;
  if (h) return `${h}h ${pad(m)}m`;
  return `${m}:${pad(s % 60)}`;
}

// A small string hash, the same on every phone.
export function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  return ((h ^ (h >>> 13)) >>> 0) || 1;
}
const rngFrom = (seed) => {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
};

// ---------- Rewarded-ad limits for these features (per day) ----------

// Hasan (2026-12-10): each ad freebie only once a day.
export const EXTRA_AD_LIMITS = {
  wheel: 1, // extra wheel spin
  gift: 1, // skip the gift timer
  chest: 2, // open a bonus chest now
  mystery: 1, // mystery cart
  task: 1, // finish a daily task at once
  track: 1, // +1 step on the weekly track
  boss: 1, // another try at the boss mine
  streak: 1, // save a missed login day
  special2x: 1, // double a Daily Dig or boss payout
  achieve2x: 1, // double an achievement payout
  event2x: 1, // double the event tokens from a mine
  gift2x: 1, // double a free gift
  wheel2x: 1, // double a wheel prize
  stuck: 2, // the free Compass offered when a player is stuck
};

export function extraAds(state, day) {
  if (!state.extraAds || state.extraAds.day !== day) state.extraAds = { day };
  return state.extraAds;
}
export function extraAdsLeft(state, day, kind) {
  return EXTRA_AD_LIMITS[kind] - (extraAds(state, day)[kind] || 0);
}
// Counts one watched ad of this kind. False if today's limit is used up.
export function useExtraAd(state, day, kind) {
  if (extraAdsLeft(state, day, kind) <= 0) return false;
  const a = extraAds(state, day);
  a[kind] = (a[kind] || 0) + 1;
  return true;
}

// ---------- Unlocks ----------
// New players aren't swamped: features open as they dig deeper.
export const UNLOCKS = { dailyDig: 5, tasks: 3, wheel: 2, gift: 2, chests: 5, track: 8, boss: 20, event: 10, leaderboard: 5, mystery: 6 };
// Monthly events are switched off (Hasan 2026-12-09: "no need events, remove it").
// The code stays so they can come back by setting this to true.
export const EVENTS_ON = false;
// Hasan (2026-12-09): the free gift is removed; the free spin is enough.
export const GIFT_ON = false;
const OFF = { event: !EVENTS_ON, gift: !GIFT_ON };
export const isOpen = (state, feature) => !OFF[feature] && (state.level || 1) >= UNLOCKS[feature];

// ---------- Special mines: Daily Dig and the weekly boss ----------
// Each is built from a "stand-in" level number (which sets the layer and grid
// size) and a key made from the date, so everyone gets the same puzzle that day.

const DIG_LAYER_BY_WEEKDAY = [1, 0, 1, 1, 2, 2, 2]; // Sun..Sat: easy Monday, tougher Friday
function standInLevel(layer, from, wantSize = 0) {
  for (let l = from; l < from + 600; l++) {
    if (difficultyIndex(l) !== layer) continue;
    if (wantSize && levelInfo(l).size !== wantSize) continue;
    return l;
  }
  return from;
}
// The treasure skins in a special mine: never a Mythical, never one the
// player hasn't unlocked yet.
export function specialTreasureLevel(playerLevel) {
  let l = Math.max(2, Math.min(49, playerLevel));
  while (l > 2 && newAt(l)) l--;
  return l;
}

export const DAILY_DIG_PAY = { gold: 80, diamonds: 1 };
export function dailyDigPlan(day) {
  const weekday = new Date(`${day}T12:00:00`).getDay();
  const layer = DIG_LAYER_BY_WEEKDAY[weekday];
  return { kind: 'daily', id: `daily-${day}`, day, level: standInLevel(layer, 40 + (hash(day) % 40)), key: hash(`dig:${day}`) };
}
export const dailyDigDone = (state, day) => state.dailyDig?.day === day && state.dailyDig.done;

export const BOSS_PAY = { gold: 400, diamonds: 8 };
export const BOSS_FREE_TRIES = 1;
export function bossPlan(week) {
  return { kind: 'boss', id: `boss-${week}`, week, level: standInLevel(3, 60 + (hash(week) % 60), 8), key: hash(`boss:${week}`) };
}
export function bossState(state, week) {
  if (!state.boss || state.boss.week !== week) state.boss = { week, tries: 0, extra: 0, done: false };
  return state.boss;
}
// Tries: one free a week, one more for each ad watched.
export const bossTriesLeft = (state, week) => {
  const b = bossState(state, week);
  return b.done ? 0 : BOSS_FREE_TRIES + b.extra - b.tries;
};
export function startBossTry(state, week) {
  if (bossTriesLeft(state, week) <= 0) return false;
  bossState(state, week).tries++;
  return true;
}

// Pays a finished special mine (once). Returns the payout, or null.
export function completeSpecial(state, plan, now = new Date()) {
  if (plan.kind === 'daily') {
    if (dailyDigDone(state, plan.day)) return null;
    state.dailyDig = { day: plan.day, done: true };
    addReward(state, DAILY_DIG_PAY);
    stat(state, 'digs');
    return { ...DAILY_DIG_PAY };
  }
  const b = bossState(state, plan.week);
  if (b.done) return null;
  b.done = true;
  addReward(state, BOSS_PAY);
  stat(state, 'bosses');
  return { ...BOSS_PAY };
}

// ---------- Daily tasks ----------

export const TASKS = [
  { id: 'clear2', text: 'Clear 2 mines', ev: 'clear', goal: 2, pay: { gold: 40 } },
  { id: 'clear4', text: 'Clear 4 mines', ev: 'clear', goal: 4, pay: { gold: 90 } },
  { id: 'find12', text: 'Find 12 treasures', ev: 'find', goal: 12, pay: { gold: 50 } },
  { id: 'clean', text: 'Clear a mine without losing a heart', ev: 'clean', goal: 1, pay: { gold: 50 } },
  { id: 'perfect', text: 'Clear a mine with no power-ups', ev: 'perfect', goal: 1, pay: { gold: 50 } },
  { id: 'compass', text: 'Use a Compass', ev: 'compass', goal: 1, pay: { gold: 30 } },
  { id: 'fast', text: 'Clear a mine in under 3 minutes', ev: 'fast', goal: 1, pay: { gold: 60 } },
  { id: 'dig', text: 'Finish the Daily Dig', ev: 'dailyDig', goal: 1, pay: { diamonds: 1 }, needs: 'dailyDig' },
  { id: 'cross40', text: 'Place 40 crosses', ev: 'cross', goal: 40, pay: { gold: 30 } },
  { id: 'spin', text: 'Spin the lucky wheel', ev: 'spin', goal: 1, pay: { gold: 25 }, needs: 'wheel' },
];
export const TASKS_PER_DAY = 3;
export const ALL_TASKS_BONUS = { diamonds: 2, compasses: 1 };

export function dailyTasks(state, day) {
  if (state.tasks?.day === day) return state.tasks;
  const pool = TASKS.filter((t) => !t.needs || isOpen(state, t.needs));
  const r = rngFrom(hash(`${day}:${state.mineKey || 0}`));
  const pick = [];
  while (pick.length < TASKS_PER_DAY && pool.length) pick.push(pool.splice(Math.floor(r() * pool.length), 1)[0].id);
  state.tasks = { day, list: pick.map((id) => ({ id, n: 0, claimed: false })), bonus: false };
  return state.tasks;
}
export const TASK_BY_ID = Object.fromEntries(TASKS.map((t) => [t.id, t]));
export const taskDone = (t) => t.n >= TASK_BY_ID[t.id].goal;

export function claimTask(state, day, id) {
  const t = dailyTasks(state, day).list.find((x) => x.id === id);
  if (!t || t.claimed || !taskDone(t)) return null;
  t.claimed = true;
  const pay = TASK_BY_ID[id].pay;
  addReward(state, pay);
  addTrackPoints(state, TRACK_POINTS.task);
  return pay;
}
// An ad finishes one task straight away (once a day).
export function finishTaskNow(state, day, id) {
  const t = dailyTasks(state, day).list.find((x) => x.id === id);
  if (!t || taskDone(t)) return false;
  t.n = TASK_BY_ID[id].goal;
  return true;
}
export function claimAllTasksBonus(state, day) {
  const tasks = dailyTasks(state, day);
  if (tasks.bonus || !tasks.list.every((t) => t.claimed)) return null;
  tasks.bonus = true;
  addReward(state, ALL_TASKS_BONUS);
  return ALL_TASKS_BONUS;
}

// ---------- Login calendar (7 days) ----------
// Builds on the daily chest in economy.js. Missing exactly one day can be
// forgiven by watching an ad; missing more starts again from day 1.
export function streakMissed(state, day) {
  const last = state.daily?.last;
  return Boolean(last && state.daily.streak > 0 && daysBetween(last, day) === 2);
}
export function saveStreak(state, day) {
  if (!streakMissed(state, day)) return false;
  const y = new Date(`${day}T12:00:00`);
  y.setDate(y.getDate() - 1);
  state.daily.last = dayKey(y);
  return true;
}

// ---------- Lucky wheel ----------
export const WHEEL = [
  { pay: { gold: 25 }, w: 22 },
  { pay: { compasses: 1 }, w: 14 },
  { pay: { gold: 60 }, w: 16 },
  { pay: { diamonds: 1 }, w: 11 },
  { pay: { gold: 120 }, w: 8 },
  { pay: { maps: 1 }, w: 6 },
  { pay: { gold: 40 }, w: 17 },
  { pay: { diamonds: 5 }, w: 2, jackpot: true },
];
// The free spin (and the switched-off free gift) come back every 24 hours.
// Ads open them sooner or double them, once a day.
export const EASY_TIMER_UNTIL = 20;
export const FREE_TIMER_EARLY_MS = 4 * 3600 * 1000;
export const FREE_TIMER_LATE_MS = 24 * 3600 * 1000;
// Hasan (2026-12-10): the free spin comes back every 24 hours for everyone.
export const freeTimerMs = () => FREE_TIMER_LATE_MS;

export const spinMsLeft = (state, now) => (state.spinAt != null ? Math.max(0, state.spinAt + freeTimerMs(state.level) - now) : 0);
export const freeSpinReady = (state, now) => spinMsLeft(state, now) === 0;
// Spins the wheel: `roll` is a number in [0, 1). Returns the segment index.
export function spinWheel(state, now, roll, { free }) {
  if (free) {
    if (!freeSpinReady(state, now)) return -1;
    state.spinAt = now;
  }
  const total = WHEEL.reduce((a, s) => a + s.w, 0);
  let r = roll * total;
  let i = 0;
  for (; i < WHEEL.length - 1; i++) if ((r -= WHEEL[i].w) < 0) break;
  addReward(state, WHEEL[i].pay);
  stat(state, 'spins');
  return i;
}

// ---------- Free gift (every 4 hours early on, then every 24 hours) ----------
export const GIFT_EVERY_MS = FREE_TIMER_EARLY_MS;
export const giftPay = (level) => ({ gold: Math.min(150, 30 + Math.floor(level / 2) * 2) });
export const giftMsLeft = (state, now) => (state.giftAt != null ? Math.max(0, state.giftAt + freeTimerMs(state.level) - now) : 0);
export function claimGift(state, now, { skip = false } = {}) {
  if (!skip && giftMsLeft(state, now) > 0) return null;
  state.giftAt = now;
  const pay = giftPay(state.level || 1);
  addReward(state, pay);
  return pay;
}

// ---------- Bonus chests (every 5 levels) ----------
export const CHEST_EVERY = 5;
export const CHEST_SLOTS = 4;
export const CHEST_WAIT_MS = 4 * 3600 * 1000;
// Called when a level is cleared. Returns the new chest, or null.
export function earnChest(state, level, now) {
  if (level < UNLOCKS.chests || level % CHEST_EVERY) return null;
  state.chests ??= [];
  if (state.chests.length >= CHEST_SLOTS) return null;
  const chest = { level, readyAt: now + CHEST_WAIT_MS };
  state.chests.push(chest);
  return chest;
}
// What a chest holds: gold, often a power-up or diamonds, and sometimes a
// treasure still missing from the player's collection (for the Treasure Book set).
export function chestContents(state, level, roll) {
  const r = rngFrom(hash(`chest:${level}:${state.mineKey || 0}`) ^ Math.floor(roll * 1e9));
  const pay = { gold: 40 + Math.floor(r() * 40) + Math.floor(level / 2) };
  if (r() < 0.45) pay.diamonds = 1 + Math.floor(r() * 2);
  if (r() < 0.35) pay.compasses = 1;
  else if (r() < 0.12) pay.maps = 1;
  const missing = unlockedTreasures(state.level || level).filter((t) => !(state.finds?.[t.id] > 0));
  if (missing.length && r() < 0.5) pay.treasure = missing[Math.floor(r() * missing.length)].id;
  return pay;
}
export function openChest(state, index, now, { skip = false, roll = Math.random() } = {}) {
  const chest = state.chests?.[index];
  if (!chest || (!skip && chest.readyAt > now)) return null;
  state.chests.splice(index, 1);
  const pay = chestContents(state, chest.level, roll);
  addReward(state, pay);
  if (pay.treasure) state.finds[pay.treasure] = (state.finds[pay.treasure] || 0) + 1;
  return pay;
}

// ---------- Mystery cart ----------
export const MYSTERY_GAP_MS = 2 * 60 * 1000;
export function mysteryPay(roll, level) {
  if (roll < 0.12) return { diamonds: 3 };
  if (roll < 0.4) return { diamonds: 1 };
  if (roll < 0.62) return { compasses: 2 };
  return { gold: 60 + Math.floor(level / 2) * 2 };
}

// ---------- Weekly challenge track ----------
export const TRACK_STEP_POINTS = 6;
export const TRACK_POINTS = { clear: 1, perfect: 1, dailyDig: 3, boss: 6, task: 1 };
export const TRACK = [
  { gold: 50 },
  { compasses: 1 },
  { gold: 100 },
  { diamonds: 2 },
  { gold: 150 },
  { maps: 1 },
  { gold: 200 },
  { diamonds: 4 },
  { compasses: 3, gold: 100 },
  { fragment: true, diamonds: 5 }, // a Mythical fragment once Mythicals are unlocked
];
export function weekState(state, week) {
  if (!state.week || state.week.key !== week) state.week = { key: week, pts: 0, claimed: 0, levels: 0, adDay: null };
  return state.week;
}
export function addTrackPoints(state, pts, week = state.week?.key || weekKey()) {
  weekState(state, week).pts += pts;
}
export const trackSteps = (state, week) => Math.min(TRACK.length, Math.floor(weekState(state, week).pts / TRACK_STEP_POINTS));
// Claims the next reached step. Returns { step, pay, fragment } or null.
export function claimTrackStep(state, week) {
  const w = weekState(state, week);
  if (w.claimed >= trackSteps(state, week)) return null;
  const step = w.claimed;
  const pay = { ...TRACK[step] };
  w.claimed++;
  let fragment = null;
  if (pay.fragment) {
    delete pay.fragment;
    const id = seasonMythical(state.level || 1) || unlockedMythicals(state.level || 1)[0]?.id;
    if (id) {
      fragment = collectMythical(state, [fragmentId(id)]);
      if (fragment) addReward(state, fragment.pay);
    } else pay.diamonds = (pay.diamonds || 0) + 5;
  }
  addReward(state, pay);
  return { step, pay, fragment };
}
// An ad jumps one step ahead, once a day.
export function trackAdStep(state, week, day) {
  const w = weekState(state, week);
  if (w.adDay === day || trackSteps(state, week) >= TRACK.length) return false;
  w.adDay = day;
  w.pts += TRACK_STEP_POINTS - (w.pts % TRACK_STEP_POINTS);
  return true;
}

// ---------- Weekend Gold Rush ----------
export const GOLD_RUSH = 1.5; // Saturday and Sunday: mines pay 1.5x gold

// ---------- Monthly events ----------
// Each month has its own theme and tokens. Clearing mines collects tokens;
// the token track pays out, and the last step gives a title for this month only.
export const EVENTS = [
  { month: 0, id: 'new-year', name: 'New Year Gold Rush', token: 'Firework', color: '#ff5fa2', title: 'New Year Digger' },
  { month: 1, id: 'hearts', name: 'Heart of the Mountain', token: 'Heart gem', color: '#ff4d6d', title: 'Heart Seeker' },
  { month: 2, id: 'spring', name: 'Spring Thaw', token: 'Clover', color: '#3ccf6e', title: 'Spring Prospector' },
  { month: 3, id: 'eggs', name: 'Egg Hunt', token: 'Painted egg', color: '#ffb84d', title: 'Egg Hunter' },
  { month: 4, id: 'bloom', name: 'Crystal Bloom', token: 'Crystal flower', color: '#b98bff', title: 'Crystal Gardener' },
  { month: 5, id: 'sun', name: 'Midsummer Sun', token: 'Sun stone', color: '#ffcf33', title: 'Sun Chaser' },
  { month: 6, id: 'deep', name: 'Deep Sea Caves', token: 'Pearl', color: '#4fd1ff', title: 'Pearl Diver' },
  { month: 7, id: 'meteor', name: 'Meteor Shower', token: 'Star shard', color: '#8fa8ff', title: 'Star Catcher' },
  { month: 8, id: 'harvest', name: 'Harvest Haul', token: 'Golden wheat', color: '#e8a43a', title: 'Harvest King' },
  { month: 9, id: 'spooky', name: 'Haunted Mine', token: 'Pumpkin', color: '#ff7a1f', title: 'Ghost Miner' },
  { month: 10, id: 'lantern', name: 'Lantern Festival', token: 'Lantern', color: '#ffd166', title: 'Lantern Bearer' },
  { month: 11, id: 'frost', name: 'Frost Festival', token: 'Snowflake', color: '#9ee7ff', title: 'Frost Miner' },
];
export const EVENT_TRACK = [
  { at: 10, pay: { gold: 100 } },
  { at: 25, pay: { compasses: 2 } },
  { at: 45, pay: { diamonds: 3 } },
  { at: 70, pay: { maps: 1 } },
  { at: 100, pay: { gold: 400 } },
  { at: 140, pay: { diamonds: 8 } },
  { at: 200, pay: { gold: 1000 }, title: true },
];
export const EVENT_TOKENS = { clear: 2, perfect: 1, dailyDig: 6, boss: 12, task: 1 };
export function currentEvent(d = new Date()) {
  const ev = EVENTS[d.getMonth()];
  return { ...ev, key: `${ev.id}-${d.getFullYear()}`, endsIn: new Date(d.getFullYear(), d.getMonth() + 1, 1) - d };
}
export function eventState(state, d = new Date()) {
  const ev = currentEvent(d);
  if (!state.event || state.event.key !== ev.key) state.event = { key: ev.key, tokens: 0, claimed: 0 };
  return state.event;
}
export function addTokens(state, n, d = new Date()) {
  if (!isOpen(state, 'event')) return 0;
  eventState(state, d).tokens += n;
  return n;
}
export function claimEventStep(state, d = new Date()) {
  const e = eventState(state, d);
  const step = EVENT_TRACK[e.claimed];
  if (!step || e.tokens < step.at) return null;
  e.claimed++;
  addReward(state, step.pay);
  let title = null;
  if (step.title) {
    title = currentEvent(d).title;
    state.titles = [...new Set([...(state.titles || []), title])];
    state.title = title;
  }
  return { pay: step.pay, title };
}

// ---------- Achievements ----------
export const ACHIEVEMENTS = [
  { id: 'clears', name: 'Deep Digger', note: 'Clear mines', tiers: [10, 50, 100, 250, 500, 1000] },
  { id: 'finds', name: 'Treasure Hunter', note: 'Find treasures', tiers: [50, 200, 500, 1500, 4000] },
  { id: 'perfect', name: 'Pure Logic', note: 'Clear mines with no power-ups', tiers: [5, 25, 100, 300] },
  { id: 'clean', name: 'Steady Hands', note: 'Clear mines without losing a heart', tiers: [5, 25, 100, 300] },
  { id: 'digs', name: 'Daily Digger', note: 'Finish Daily Digs', tiers: [1, 7, 30, 100] },
  { id: 'bosses', name: 'Boss Breaker', note: 'Beat boss mines', tiers: [1, 5, 20, 52] },
  { id: 'spins', name: 'Lucky Spinner', note: 'Spin the lucky wheel', tiers: [5, 30, 100] },
  { id: 'fast', name: 'Speed Miner', note: 'Clear mines in under 3 minutes', tiers: [5, 25, 100] },
];
export const ACHIEVEMENT_PAY = (tier) => ({ gold: 50 * (tier + 1), diamonds: tier >= 2 ? tier : 0 });
export function stat(state, id, n = 1) {
  state.stats ??= {};
  state.stats[id] = (state.stats[id] || 0) + n;
}
export function achievementStatus(state, a) {
  const have = state.stats?.[a.id] || 0;
  const claimed = state.achieved?.[a.id] || 0; // tiers claimed
  const tier = Math.min(claimed, a.tiers.length - 1);
  const goal = a.tiers[tier];
  const done = claimed >= a.tiers.length;
  return { have, goal, claimed, ready: !done && have >= goal, done, tier: claimed };
}
export function claimAchievement(state, id) {
  const a = ACHIEVEMENTS.find((x) => x.id === id);
  if (!a) return null;
  const s = achievementStatus(state, a);
  if (!s.ready) return null;
  state.achieved = { ...state.achieved, [id]: s.claimed + 1 };
  const pay = ACHIEVEMENT_PAY(s.claimed);
  addReward(state, pay);
  return pay;
}

// ---------- One place that hears about play ----------
// Called by the game for each thing the player does. Moves daily tasks, the
// weekly track, event tokens, achievements and the leaderboard count along.
// Returns the daily tasks that this event just finished (to cheer them).
export function record(state, ev, n = 1, d = new Date()) {
  const day = dayKey(d);
  const done = [];
  if (isOpen(state, 'tasks')) {
    for (const t of dailyTasks(state, day).list) {
      if (TASK_BY_ID[t.id].ev !== ev || taskDone(t)) continue;
      t.n = Math.min(TASK_BY_ID[t.id].goal, t.n + n);
      if (taskDone(t)) done.push(TASK_BY_ID[t.id]);
    }
  }
  const week = weekKey(d);
  if (isOpen(state, 'track') && TRACK_POINTS[ev]) addTrackPoints(state, TRACK_POINTS[ev] * n, week);
  if (EVENT_TOKENS[ev]) addTokens(state, EVENT_TOKENS[ev] * n, d);
  if (ev === 'clear') weekState(state, week).levels += n;
  if (['clear', 'find', 'perfect', 'clean', 'fast'].includes(ev)) stat(state, ev === 'clear' ? 'clears' : ev === 'find' ? 'finds' : ev, n);
  return done;
}

// Everything a cleared mine counts for, in one call.
export function recordClear(state, { finds, usedPowerUps, livesLost, seconds }, d = new Date()) {
  const done = [];
  done.push(...record(state, 'clear', 1, d));
  done.push(...record(state, 'find', finds, d));
  if (!usedPowerUps) done.push(...record(state, 'perfect', 1, d));
  if (!livesLost) done.push(...record(state, 'clean', 1, d));
  if (seconds < 180) done.push(...record(state, 'fast', 1, d));
  return done;
}

// ---------- Red dots: is anything waiting to be claimed? ----------
export function waiting(state, now = Date.now()) {
  const d = new Date(now);
  const day = dayKey(d);
  const week = weekKey(d);
  const tasks = isOpen(state, 'tasks') ? dailyTasks(state, day) : null;
  const e = isOpen(state, 'event') ? eventState(state, d) : null;
  return {
    calendar: state.daily?.last !== day,
    dig: isOpen(state, 'dailyDig') && !dailyDigDone(state, day),
    tasks: Boolean(tasks && (tasks.list.some((t) => taskDone(t) && !t.claimed) || (!tasks.bonus && tasks.list.every((t) => t.claimed)))),
    wheel: isOpen(state, 'wheel') && freeSpinReady(state, now),
    gift: isOpen(state, 'gift') && giftMsLeft(state, now) === 0,
    chests: (state.chests || []).filter((c) => c.readyAt <= now).length,
    chestCount: (state.chests || []).length,
    track: isOpen(state, 'track') && weekState(state, week).claimed < trackSteps(state, week),
    boss: isOpen(state, 'boss') && bossTriesLeft(state, week) > 0,
    event: EVENTS_ON && Boolean(e && EVENT_TRACK[e.claimed] && e.tokens >= EVENT_TRACK[e.claimed].at),
    trophies: ACHIEVEMENTS.some((a) => achievementStatus(state, a).ready),
  };
}

export { LIVES_PER_LEVEL, TREASURES };
