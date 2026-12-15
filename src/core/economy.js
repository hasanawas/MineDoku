// Gold, diamonds and power-ups. Pure functions on the player's saved state, so
// they can be tested and later moved to the server unchanged.
//
// Power-ups:
//   Compass      shows the next logical step (a hint).
//   Treasure Map reveals where one colour's treasure is buried. Rare on purpose.
//
// Early on rewards are generous so new players can try everything. Later the
// power-ups mostly come from diamonds, the daily chest and rewarded ads.

import { levelInfo } from './schedule.js';
import { createRng } from './rng.js';
import { MYTHICALS, TREASURE_IDS, MYTHICAL_IDS, FRAGMENTS_TO_COMPLETE, isMythical, isFragment, mythicalOf } from './treasures.js';

// Prices were raised on 2026-12-09 and again on 2026-12-15 (Hasan): gold and
// diamonds should feel precious, so players want them and choose to watch ads.
export const PRICES = {
  compass: { gold: 150 },
  map: { diamonds: 9 },
};

// Lives: each level starts with 3. A dig where nothing is buried costs one.
// With none left, a player can watch an ad or pay a diamond for one more life,
// or restart the level.
export const LIVES_PER_LEVEL = 3;
export const CONTINUE_PRICE = { diamonds: 2 };

export const STARTER_PACK = { compasses: 3, maps: 1 };

// Early levels pay much more, so new players can try every power-up:
// levels 1-10 pay double gold and a diamond every other level,
// levels 11-20 pay 1.5x gold. After that it's the normal rate.
export const EARLY_BOOST_UNTIL = 10;
export const WARM_UP_UNTIL = 20;
export const PERFECT_BONUS = 5; // cleared without power-ups

// One-off gifts for reaching a level. Generous early, then every 25 levels.
export function milestoneGift(level) {
  const fixed = {
    2: { compasses: 1 },
    3: { maps: 1 },
    5: { compasses: 2 },
    10: { maps: 1, diamonds: 1 },
    15: { compasses: 2 },
    20: { diamonds: 2 },
  };
  if (fixed[level]) return fixed[level];
  if (level > 20 && level % 25 === 0) return { maps: 1, diamonds: 1 };
  return null;
}

// The level a player will next get a gift at.
export function nextGiftLevel(after) {
  for (let l = after + 1; l < after + 100; l++) if (milestoneGift(l)) return l;
  return null;
}

// A 7-day chest; the streak resets if a day is missed.
export const DAILY_CHEST = [
  { gold: 20 },
  { compasses: 1 },
  { gold: 30 },
  { compasses: 1 },
  { gold: 40 },
  { maps: 1 },
  { diamonds: 3, gold: 100 }, // day 7: the big chest
];

// Rewarded ads: how many a day, and what each gives. Hasan (2026-12-10/12):
// each ad freebie only once a day, never forced, and every ad a big win, so an
// ad is worth more than a level's pay and the game never feels like an ad
// machine. Loot x2 sits on the win screen, so it allows a few a day.
// The extra life is also limited to once per level (see app.js).
export const AD_LIMITS = {
  compassPerDay: 1,
  doubleGoldPerDay: 4,
  lifePerDay: 4,
  freeGoldPerDay: 1,
  freeDiamondPerDay: 1,
  doubleDailyPerDay: 1,
  doubleMythicalPerDay: 1,
  luckyLampPerDay: 1,
};
export const AD_REWARDS = { freeGold: 150, freeGoldLater: 120, freeDiamond: 2, easeAfter: 20 };

// How much gold a "Free gold" ad gives a player on this level.
export const freeGoldFor = (level) => (level > AD_REWARDS.easeAfter ? AD_REWARDS.freeGoldLater : AD_REWARDS.freeGold);

// The between-levels ad (Hasan 2026-12-09): none before level 30, so new
// players get hooked first. It plays after the level's gold and diamonds are
// collected, before the next mine. Levels 30-59: every 2nd level; from 60:
// every level. Never more than one every 3 minutes.
export const INTERSTITIAL = { firstLevel: 30, every: 2, everyLevelFrom: 60, minGapMs: 3 * 60 * 1000 };
// Hasan (2026-12-12): no forced ads. Every ad is one the player chooses to
// watch for a reward. The rules above stay in case this is ever turned back on.
export const INTERSTITIAL_ON = false;

// A random number unique to each player. It is mixed into every level's seed
// so each player digs their own mines.
export function newMineKey() {
  const c = globalThis.crypto;
  if (c?.getRandomValues) return c.getRandomValues(new Uint32Array(1))[0] || 1;
  return Math.floor(Math.random() * 0xfffffffe) + 1;
}

export function newPlayer() {
  return {
    mineKey: newMineKey(),
    level: 1, // the next level to play
    cleared: 0,
    gold: 0,
    diamonds: 0,
    compasses: STARTER_PACK.compasses,
    maps: STARTER_PACK.maps,
    finds: {}, // item id -> count
    bestTimes: {}, // difficulty id -> seconds
    daily: { last: null, streak: 0 },
    ads: { day: null },
    lastInterstitialLevel: 0,
    levelTimes: {}, // level -> best time in seconds
    spareHearts: 0,
    owned: { 'helmet-classic': true, 'cart-timber': true },
    mythicals: {}, // id -> { found, frags }
    sets: {},
    equipped: { helmet: 'classic', cart: 'timber' },
  };
}

const ZERO = { gold: 0, diamonds: 0, compasses: 0, maps: 0 };

export function addReward(state, reward) {
  for (const key of Object.keys(ZERO)) state[key] += reward[key] || 0;
  return state;
}

export function describeReward(reward) {
  const parts = [];
  if (reward.gold) parts.push(`${reward.gold} gold`);
  if (reward.diamonds) parts.push(`${reward.diamonds} diamond${reward.diamonds > 1 ? 's' : ''}`);
  if (reward.compasses) parts.push(`${reward.compasses} compass${reward.compasses > 1 ? 'es' : ''}`);
  if (reward.maps) parts.push(`${reward.maps} treasure map${reward.maps > 1 ? 's' : ''}`);
  return parts.join(', ');
}

// What clearing a level pays, before any gift.
export function clearReward(level, { usedPowerUps, rush = 1 }) {
  const { difficulty, boss } = levelInfo(level);
  let gold = difficulty.gold;
  let diamonds = difficulty.diamonds;
  // Boss levels (every 10th from 20) pay double gold and a diamond more.
  if (boss) {
    gold *= 2;
    diamonds += 1;
  }
  if (level <= EARLY_BOOST_UNTIL) {
    gold *= 2;
    if (level % 2 === 0) diamonds += 1;
  } else if (level <= WARM_UP_UNTIL) {
    gold = Math.round(gold * 1.5);
  }
  const perfect = !usedPowerUps;
  if (perfect) gold += PERFECT_BONUS;
  // Weekend Gold Rush (see challenges.js): mines pay more gold.
  if (rush > 1) gold = Math.round(gold * rush);
  return { gold, diamonds, perfect, rush: rush > 1, boss: !!boss };
}

// ---- Mythicals ----
// Each Mythical is completed by finding it whole or by its fifth fragment.
// Completing it again earns stars: Bronze on the 1st, Silver on the 3rd and
// Gold on the 6th. Each star held adds 25% to its payout.
export const STAR_AT = [1, 3, 6];
export const STAR_NAMES = ['Bronze', 'Silver', 'Gold'];
export const STAR_BONUS = 0.25;
export const FRAGMENT_PAY = { gold: 25 };
export const starsFor = (found) => STAR_AT.filter((n) => found >= n).length;

export function mythicalState(state, id) {
  state.mythicals ??= {};
  return (state.mythicals[id] ??= { found: 0, frags: 0 });
}

// Rounds (Hasan 2026-12-11: the Mythical chase never ends). Round 1 is done
// when every Mythical unlocked so far is completed once; then round 2 starts,
// and so on forever. Each finished round pays a growing bonus, and every
// Mythical pays 10% more per round reached.
export const ROUND_BONUS = { gold: 500, diamonds: 8 };
export const ROUND_PAY_STEP = 0.1;
export const mythRound = (state) => state.mythRound || 1;
export const roundBonusFor = (round) => ({ gold: ROUND_BONUS.gold * round, diamonds: ROUND_BONUS.diamonds + 2 * (round - 1) });
// How far the player is in the current round, among the Mythicals unlocked at `level`.
export function roundProgress(state, level = state.level || 1) {
  const round = mythRound(state);
  const open = MYTHICALS.filter((t) => t.unlock <= level);
  const done = open.filter((t) => (state.mythicals?.[t.id]?.found || 0) >= round).length;
  return { round, done, need: open.length };
}

// What completing a Mythical pays now, with the stars already held.
export function mythicalPayFor(state, id) {
  const base = MYTHICALS.find((t) => t.id === id).pay;
  const k = (1 + STAR_BONUS * starsFor(mythicalState(state, id).found)) * (1 + ROUND_PAY_STEP * (mythRound(state) - 1));
  return { gold: Math.round(base.gold * k), diamonds: Math.round(base.diamonds * k) };
}

// Records the Mythical (or fragment) found in a mine. Returns what happened:
// { id, fragment, frags, completed, firstTime, stars, pay } or null.
export function collectMythical(state, items) {
  const item = items.find((x) => isMythical(x) || isFragment(x));
  if (!item) return null;
  const id = mythicalOf(item);
  const m = mythicalState(state, id);
  const out = { id, fragment: isFragment(item), completed: false, firstTime: false, pay: { gold: 0, diamonds: 0 } };
  if (out.fragment) {
    m.frags++;
    out.pay = { ...FRAGMENT_PAY, diamonds: 0 };
  }
  if (!out.fragment || m.frags >= FRAGMENTS_TO_COMPLETE) {
    if (out.fragment) m.frags -= FRAGMENTS_TO_COMPLETE;
    const pay = mythicalPayFor(state, id);
    out.pay = { gold: out.pay.gold + pay.gold, diamonds: pay.diamonds };
    out.completed = true;
    m.found++;
    out.firstTime = m.found === 1;
  }
  out.frags = m.frags;
  out.stars = starsFor(m.found);
  out.newStar = out.completed && STAR_AT.includes(m.found);
  // The round is finished once every unlocked Mythical reached it.
  if (out.completed) {
    const { round, done, need } = roundProgress(state, Math.max(state.level || 1, MYTHICALS.find((t) => t.id === id).unlock));
    if (need && done >= need) {
      out.roundDone = round;
      out.roundPay = roundBonusFor(round);
      state.mythRound = round + 1;
      out.pay = { gold: out.pay.gold + out.roundPay.gold, diamonds: out.pay.diamonds + out.roundPay.diamonds };
    }
  }
  return out;
}

// ---- Miner's Chest ----
// Every rewarded ad a player chooses to watch fills one step of the Miner's
// Chest; a full chest opens with a big prize (Hasan 2026-12-12: ads should
// feel like progress, a win for the player and for the game).
export const MINER_CHEST = { every: 5, pay: { gold: 250, diamonds: 4, compasses: 1 }, fragmentChance: 0.25 };
// Counts one watched ad. Returns the prize when the chest fills, else null.
// `roll` is a number in [0, 1) for the Mythical fragment chance.
export function noteAdForChest(state, roll = Math.random()) {
  state.adChest = (state.adChest || 0) + 1;
  if (state.adChest < MINER_CHEST.every) return null;
  state.adChest = 0;
  const pay = { ...MINER_CHEST.pay };
  addReward(state, pay);
  const open = MYTHICALS.filter((t) => t.unlock <= (state.level || 1));
  if (open.length && roll < MINER_CHEST.fragmentChance) {
    const id = open[Math.floor((roll / MINER_CHEST.fragmentChance) * open.length)].id;
    const found = collectMythical(state, [`${id}-piece`]);
    if (found) {
      addReward(state, found.pay);
      pay.found = found;
    }
  }
  return pay;
}

// ---- Collection sets ----
// Finding every normal treasure, and completing every Mythical, each pay a
// one-off bonus and a special item for the miner.
export const SETS = [
  { id: 'gems', name: 'Treasure collection', note: 'Find each of the 10 treasures at least once', item: 'helmet-gemstone', pay: { gold: 1000, diamonds: 20 } },
  { id: 'mythic', name: 'Mythical collection', note: 'Complete each of the 4 Mythicals', item: 'cart-mythic', pay: { gold: 3000, diamonds: 50 } },
];
export function setProgress(state, id) {
  if (id === 'gems') return { have: TREASURE_IDS.filter((t) => state.finds?.[t] > 0).length, need: TREASURE_IDS.length };
  return { have: MYTHICAL_IDS.filter((t) => state.mythicals?.[t]?.found > 0).length, need: MYTHICAL_IDS.length };
}
// Pays any set just completed. Returns the sets earned now.
export function claimSets(state) {
  state.sets ??= {};
  const earned = [];
  for (const set of SETS) {
    const { have, need } = setProgress(state, set.id);
    if (have < need || state.sets[set.id]) continue;
    state.sets[set.id] = true;
    addReward(state, set.pay);
    state.owned = { ...state.owned, [set.item]: true };
    earned.push(set);
  }
  return earned;
}

// Records a cleared level and pays out. Returns what was earned.
// Replaying a level that is already cleared is practice: no gold, gems or gifts,
// so old levels can't be farmed.
export function completeLevel(state, { level, time, usedPowerUps, items, rush = 1 }) {
  const replay = level < state.level;
  const reward = replay ? { gold: 0, diamonds: 0, replay: true } : clearReward(level, { usedPowerUps, rush });
  const found = replay ? null : collectMythical(state, items);
  if (found) {
    reward.gold += found.pay.gold;
    reward.diamonds += found.pay.diamonds;
    reward.found = found;
    // Only a completed Mythical can be doubled by an ad.
    if (found.completed) reward.mythical = { id: found.id, ...found.pay };
  }
  addReward(state, reward);
  const gift = replay ? null : milestoneGift(level);
  if (gift) addReward(state, gift);
  state.levelTimes = state.levelTimes || {};
  const prevTime = state.levelTimes[level];
  state.levelTimes[level] = prevTime ? Math.min(prevTime, time) : time;
  if (replay) return { reward, gift };
  if (level >= state.level) {
    state.level = level + 1;
    state.cleared++;
  }
  for (const id of items) state.finds[id] = (state.finds[id] || 0) + 1;
  reward.sets = claimSets(state);
  const { difficulty } = levelInfo(level);
  const best = state.bestTimes[difficulty.id];
  state.bestTimes[difficulty.id] = best ? Math.min(best, time) : time;
  return { reward, gift };
}

export function canAfford(state, item) {
  const price = PRICES[item];
  return Object.entries(price).every(([k, v]) => state[k] >= v);
}

export function buy(state, item) {
  if (!canAfford(state, item)) return false;
  for (const [k, v] of Object.entries(PRICES[item])) state[k] -= v;
  if (item === 'compass') state.compasses++;
  if (item === 'map') state.maps++;
  return true;
}

export function usePowerUp(state, kind) {
  const key = kind === 'compass' ? 'compasses' : 'maps';
  if (state[key] <= 0) return false;
  state[key]--;
  return true;
}

// ---- Daily chest ----

const dayNumber = (isoDay) => Math.floor(Date.parse(`${isoDay}T00:00:00Z`) / 86400000);

export function dailyStatus(state, today) {
  const { last, streak } = state.daily;
  if (last === today) return { available: false, day: streak, reward: null };
  const continues = last && dayNumber(today) - dayNumber(last) === 1;
  const day = continues ? (streak % DAILY_CHEST.length) + 1 : 1;
  return { available: true, day, reward: DAILY_CHEST[day - 1] };
}

export function claimDaily(state, today) {
  const status = dailyStatus(state, today);
  if (!status.available) return null;
  addReward(state, status.reward);
  state.daily = { last: today, streak: status.day };
  return status;
}

// ---- Ads ----

const AD_KINDS = { compass: 'compassPerDay', doubleGold: 'doubleGoldPerDay', life: 'lifePerDay', freeGold: 'freeGoldPerDay', freeDiamond: 'freeDiamondPerDay', doubleDaily: 'doubleDailyPerDay', doubleMythical: 'doubleMythicalPerDay', luckyLamp: 'luckyLampPerDay' };

function adDay(state, today) {
  if (!state.ads || state.ads.day !== today) state.ads = { day: today };
  for (const k of Object.keys(AD_KINDS)) state.ads[k] ??= 0;
  return state.ads;
}

export function adsLeft(state, today) {
  const ads = adDay(state, today);
  const left = {};
  for (const [k, limit] of Object.entries(AD_KINDS)) left[k] = AD_LIMITS[limit] - ads[k];
  // Doubling the daily chest only makes sense once today's chest is open.
  if (state.daily?.last !== today) left.doubleDaily = 0;
  return left;
}

// Pays out a watched rewarded ad. `amount` is the gold for doubleGold, or the
// reward to pay again for doubleDaily and doubleMythical. Returns what was
// given, or null if today's limit for that kind is used up.
export function rewardAdWatched(state, today, kind, amount = 0) {
  const ads = adDay(state, today);
  if (!AD_KINDS[kind] || adsLeft(state, today)[kind] <= 0) return null;
  let given = {};
  if (kind === 'compass') given = { compasses: 1 };
  else if (kind === 'life') given = {};
  else if (kind === 'doubleGold') given = typeof amount === 'object' ? amount : { gold: amount };
  else if (kind === 'freeGold') given = { gold: freeGoldFor(state.level) };
  else if (kind === 'freeDiamond') given = { diamonds: AD_REWARDS.freeDiamond };
  else if (kind === 'doubleDaily') given = DAILY_CHEST[(state.daily.streak || 1) - 1];
  else if (kind === 'doubleMythical') given = amount || {};
  else if (kind === 'luckyLamp') given = {};
  ads[kind]++;
  addReward(state, given);
  return given;
}

export function shouldShowInterstitial(state, nextLevel, now = Date.now()) {
  if (!INTERSTITIAL_ON) return false;
  if (nextLevel < INTERSTITIAL.firstLevel) return false;
  if (now - (state.lastInterstitialAt || 0) < INTERSTITIAL.minGapMs) return false;
  const every = nextLevel >= INTERSTITIAL.everyLevelFrom ? 1 : INTERSTITIAL.every;
  return nextLevel - (state.lastInterstitialLevel || 0) >= every;
}

// ---- Dynamite blast ----
// When a mine is cleared, its Dynamite blows up. Loose gold nuggets and gems
// can be hidden in the 8 boxes around it (never treasure spots, since treasures
// never touch), and the blast collects them. Early levels have more loot.

export const BLAST_LOOT = {
  nuggetGold: 5,
  early: { nugget: 0.35, gem: 0.1 },
  later: { nugget: 0.18, gem: 0.03 },
};

// Returns [{ cell, kind: 'gold' | 'gem' }] for a level, the same every time.
export function blastLoot(level, size, dynamiteCell, mineKey = 0) {
  const rng = createRng((level * 97 + 13 + mineKey) >>> 0);
  const odds = level <= WARM_UP_UNTIL ? BLAST_LOOT.early : BLAST_LOOT.later;
  const r = Math.floor(dynamiteCell / size);
  const c = dynamiteCell % size;
  const loot = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const rr = r + dr;
      const cc = c + dc;
      if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
      const roll = rng.next();
      if (roll < odds.gem) loot.push({ cell: rr * size + cc, kind: 'gem' });
      else if (roll < odds.gem + odds.nugget) loot.push({ cell: rr * size + cc, kind: 'gold' });
    }
  }
  return loot;
}

export function lootValue(loot) {
  return {
    gold: loot.filter((l) => l.kind === 'gold').length * BLAST_LOOT.nuggetGold,
    diamonds: loot.filter((l) => l.kind === 'gem').length,
  };
}

// ---------- Breakthrough bonus ----------
// When the cart blasts through to the next level, gold and gems fly out of the
// rock. Generous in the first levels to hook new players, then rarer.
export const BREAKTHROUGH = {
  early: { until: EARLY_BOOST_UNTIL, gold: [10, 20], gemChance: 1 },
  warm: { until: WARM_UP_UNTIL, gold: [6, 12], gemChance: 0.4 },
  later: { gold: [0, 6], gemChance: 0.06 },
};

// The bonus for blasting through into `level`, the same every time.
export function breakthroughBonus(level, mineKey = 0) {
  const rng = createRng((level * 131 + 71 + mineKey) >>> 0);
  const band = level <= BREAKTHROUGH.early.until ? BREAKTHROUGH.early : level <= BREAKTHROUGH.warm.until ? BREAKTHROUGH.warm : BREAKTHROUGH.later;
  const [lo, hi] = band.gold;
  const gold = lo + Math.floor(rng.next() * (hi - lo + 1));
  const diamonds = rng.next() < band.gemChance ? 1 : 0;
  return { gold, diamonds };
}

// Pays the bonus once per level reached. Returns it, or null if already paid.
export function claimBreakthrough(state, level) {
  if ((state.lastBreakthrough || 0) >= level) return null;
  state.lastBreakthrough = level;
  const bonus = breakthroughBonus(level, state.mineKey);
  addReward(state, bonus);
  return bonus;
}

// ---------- Shop ----------
// Power-ups are used up; helmets and carts are kept and show on the miner in
// the 3D mine. Prices climb so there is always something to save up for.
export const SHOP = [
  { id: 'compass', kind: 'powerup', name: 'Compass', note: 'Shows your next safe move', price: { gold: 150 } },
  { id: 'heart', kind: 'powerup', name: 'Spare heart', note: 'Used for you when you run out of lives', price: { gold: 250 } },
  { id: 'map', kind: 'powerup', name: 'Treasure Map', note: "Reveals one colour's treasure", price: { diamonds: 9 } },
  { id: 'pack', kind: 'powerup', name: "Prospector's pack", note: '3 Compasses and a Treasure Map', price: { diamonds: 18 } },
  { id: 'helmet-ember', kind: 'helmet', style: 'ember', name: 'Ember helmet', note: 'A red hard hat', price: { gold: 800 } },
  { id: 'helmet-cobalt', kind: 'helmet', style: 'cobalt', name: 'Cobalt helmet', note: 'A deep blue hard hat', price: { gold: 1000 } },
  { id: 'helmet-frost', kind: 'helmet', style: 'frost', name: 'Frost helmet', note: 'A white hard hat', price: { gold: 1500 } },
  { id: 'helmet-golden', kind: 'helmet', style: 'golden', name: 'Golden helmet', note: 'Polished gold', price: { diamonds: 40 } },
  { id: 'cart-iron', kind: 'cart', style: 'iron', name: 'Iron cart', note: 'Riveted steel', price: { gold: 1200 } },
  { id: 'cart-copper', kind: 'cart', style: 'copper', name: 'Copper cart', note: 'Warm and shiny', price: { gold: 2500 } },
  { id: 'cart-golden', kind: 'cart', style: 'golden', name: 'Golden cart', note: 'For the richest miners', price: { diamonds: 60 } },
  // Earned in the Treasure Book, never sold.
  { id: 'helmet-gemstone', kind: 'helmet', style: 'gemstone', name: 'Gemstone helmet', note: 'Find each of the 10 treasures at least once', reward: 'gems' },
  { id: 'cart-mythic', kind: 'cart', style: 'mythic', name: 'Mythic cart', note: 'Complete each of the 4 Mythicals', reward: 'mythic' },
];
export const SHOP_BY_ID = Object.fromEntries(SHOP.map((x) => [x.id, x]));

const affordable = (state, price) => Object.entries(price).every(([k, v]) => (state[k] || 0) >= v);

export function canBuy(state, id) {
  const item = SHOP_BY_ID[id];
  if (!item) return false;
  if (item.kind !== 'powerup' && state.owned?.[id]) return false;
  if (!item.price) return false;
  return affordable(state, item.price);
}

// Buys an item. Cosmetics are equipped straight away.
export function buyShopItem(state, id) {
  if (!canBuy(state, id)) return false;
  const item = SHOP_BY_ID[id];
  for (const [k, v] of Object.entries(item.price)) state[k] -= v;
  if (id === 'compass') state.compasses++;
  else if (id === 'map') state.maps++;
  else if (id === 'heart') state.spareHearts = (state.spareHearts || 0) + 1;
  else if (id === 'pack') {
    state.compasses += 3;
    state.maps += 1;
  } else {
    state.owned = { ...state.owned, [id]: true };
    state.equipped = { ...state.equipped, [item.kind]: item.style };
  }
  return true;
}

export function equip(state, id) {
  const item = SHOP_BY_ID[id] || { kind: id.split('-')[0], style: id.split('-')[1] };
  if (!state.owned?.[id]) return false;
  state.equipped = { ...state.equipped, [item.kind]: item.style };
  return true;
}
