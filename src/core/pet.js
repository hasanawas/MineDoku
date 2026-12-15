// The pet canary. Miners took canaries underground to warn them of danger;
// this one rides in the cart and grows as the player feeds it seeds.
//
// Feeding is mostly by rewarded ads (a few a day), plus one gold-bought bag of
// seeds a day. Each level adds 1% to the gold every mine pays (25% at the
// top). As it grows it changes look and learns perks:
//   level 1   Chick            +1% gold per level
//   level 5   Canary
//   level 10  Lantern Canary   its chirp warns of the first wrong dig in each mine (no heart lost)
//   level 15  Golden Canary    lays a golden egg once a day
//   level 20  Crystal Canary   +5% more gold (25% in all)
// A canary not fed for 2 days gets sleepy: its gold bonus halves until it eats.
import { addReward } from './economy.js';

export const PET = {
  unlockLevel: 3,
  maxLevel: 20,
  adFeedsPerDay: 1, // Hasan 2026-12-10: ad freebies once a day
  goldFeed: { gold: 300, perDay: 1 },
  sleepyAfterDays: 2,
};

export const STAGES = [
  { id: 'chick', name: 'Chick', from: 1 },
  { id: 'canary', name: 'Canary', from: 5 },
  { id: 'lantern', name: 'Lantern Canary', from: 10, perk: 'Chirps a warning: your first wrong dig in each mine costs no heart' },
  { id: 'golden', name: 'Golden Canary', from: 15, perk: 'Lays a golden egg every day' },
  { id: 'crystal', name: 'Crystal Canary', from: 20, perk: '+5% more gold from every mine' },
];

// Seeds needed to go from this level to the next.
export const seedsFor = (level) => 2 + Math.floor(level / 3);

const dayNum = (key) => Math.floor(Date.parse(`${key}T00:00:00Z`) / 86400000);

export function petState(state) {
  return state.pet || null;
}
export function adopt(state, day) {
  if (state.pet || (state.level || 1) < PET.unlockLevel) return null;
  state.pet = { level: 1, seeds: 0, fedDay: day, adDay: day, ads: 0, goldDay: null, eggDay: null, name: 'Sunny' };
  return state.pet;
}
export const stageOf = (level) => [...STAGES].reverse().find((s) => level >= s.from);
export const nextStage = (level) => STAGES.find((s) => s.from > level) || null;

export function sleepy(state, day) {
  const p = state.pet;
  return Boolean(p && p.fedDay && dayNum(day) - dayNum(p.fedDay) >= PET.sleepyAfterDays);
}

// The share of a mine's gold the canary adds (0.01 = 1%).
export function goldBonus(state, day) {
  const p = state.pet;
  if (!p) return 0;
  let pct = p.level + (p.level >= 20 ? 5 : 0);
  if (sleepy(state, day)) pct /= 2;
  return pct / 100;
}
export const warns = (state) => (state.pet?.level || 0) >= 10;
export const laysEggs = (state) => (state.pet?.level || 0) >= 15;

export function adFeedsLeft(state, day) {
  const p = state.pet;
  if (!p) return 0;
  if (p.adDay !== day) {
    p.adDay = day;
    p.ads = 0;
  }
  return PET.adFeedsPerDay - p.ads;
}
export const goldFeedReady = (state, day) => Boolean(state.pet && state.pet.goldDay !== day);

// Feeds one bag of seeds. Returns { levelUp, stage (if it changed look) } or null.
export function feed(state, day, { by }) {
  const p = state.pet;
  if (!p || p.level >= PET.maxLevel) return null;
  if (by === 'ad') {
    if (adFeedsLeft(state, day) <= 0) return null;
    p.ads++;
  } else {
    if (!goldFeedReady(state, day) || (state.gold || 0) < PET.goldFeed.gold) return null;
    state.gold -= PET.goldFeed.gold;
    p.goldDay = day;
  }
  p.fedDay = day;
  p.seeds++;
  const out = { levelUp: false, stage: null };
  if (p.seeds >= seedsFor(p.level)) {
    p.seeds = 0;
    const before = stageOf(p.level);
    p.level++;
    out.levelUp = true;
    const after = stageOf(p.level);
    if (after !== before) out.stage = after;
  }
  return out;
}

export const EGG_PAY = (level) => ({ gold: 100 + level * 10, diamonds: 1 });
export const eggReady = (state, day) => laysEggs(state) && state.pet.eggDay !== day;
export function collectEgg(state, day) {
  if (!eggReady(state, day)) return null;
  state.pet.eggDay = day;
  const pay = EGG_PAY(state.pet.level);
  addReward(state, pay);
  return pay;
}
