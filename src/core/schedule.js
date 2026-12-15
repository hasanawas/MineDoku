import { unlockedTreasures } from './treasures.js';
// Endless level schedule. Level N is built from a seed made of the level number
// and the player's own mine key, so two players on the same level get different
// mines (nobody can copy someone else's moves), and there is no last level.
//
// New players only get the easy layers; harder ones join the mix as they
// progress. After that, each level's layer is a weighted shuffle: the deeper you
// go, the more often the hard layers come up, but easy and hard levels stay
// mixed in, so a long run is never all hard.

export const DIFFICULTIES = [
  { id: 'soft-soil', name: 'Soft Soil', sizes: [5, 6], minTier: 1, maxTier: 2, gold: 10, diamonds: 0 },
  { id: 'hard-soil', name: 'Hard Soil', sizes: [6, 7], minTier: 2, maxTier: 2, gold: 15, diamonds: 0 },
  { id: 'hard-rock', name: 'Hard Rock', sizes: [7, 8], minTier: 3, maxTier: 3, gold: 20, diamonds: 0 },
  { id: 'solid-rock', name: 'Solid Rock', sizes: [7, 8], minTier: 4, maxTier: 4, gold: 30, diamonds: 1 },
];

// The level at which each difficulty joins the mix.
// (Hasan 2026-12-08: levels must get harder sooner, so the hard layers join earlier.)
export const UNLOCK_AT = [1, 7, 16, 32];

// How many difficulties can come up at this level.
export function rotationSize(level) {
  return UNLOCK_AT.filter((start) => level >= start).length;
}

// A small hash so each level's pick is fixed (the same for every player).
function roll(level, salt = 0) {
  let h = Math.imul(level ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(salt + 1, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

// How likely each layer is at a level. Easy layers fade a little and hard ones
// grow as the levels go up, levelling off around level 100.
// Hasan (2026-12-14): levels were too easy up to 100. Now the mix reaches
// mostly rock by level 60, Soft Soil retires after level 30, and past 100 the
// hardest layer keeps getting more common, so the game never stops climbing.
export const SOFT_SOIL_UNTIL = 30;
export function layerWeights(level) {
  const cap = rotationSize(level);
  const f = Math.min(1, Math.max(0, (level - UNLOCK_AT[1]) / 53));
  const deep = level > 100 ? Math.min(1.5, (level - 100) * 0.01) : 0;
  const w = [1.1 - 0.7 * f, 0.9 - 0.3 * f, 0.55 + 0.6 * f, 0.3 + 1.1 * f + deep];
  if (level > SOFT_SOIL_UNTIL) w[0] = 0;
  return w.slice(0, cap);
}

// Every 10th level from 20 is a boss level: the hardest layer, the biggest
// board and the hardest trick, for double gold and a diamond.
export const BOSS_EVERY = 10;
export const isBossLevel = (level) => level >= 20 && level % BOSS_EVERY === 0;

const picks = [0]; // picks[level] = difficulty index (index 0 unused)
// Which difficulty a level uses.
export function difficultyIndex(level) {
  for (let l = picks.length; l <= level; l++) picks[l] = pick(l);
  return picks[level];
}
function pick(level) {
  const cap = rotationSize(level);
  // A newly unlocked layer shows up straight away.
  const joined = UNLOCK_AT.indexOf(level);
  if (joined > 0) return joined;
  if (cap === 1) return 0;
  if (isBossLevel(level)) return cap - 1;
  const w = layerWeights(level);
  const prev = picks[level - 1] ?? 0;
  const prev2 = picks[level - 2] ?? -1;
  // Shuffle, not streaks: never the same layer three times running, and
  // never two of the hardest in a row.
  if (prev === prev2) w[prev] = 0;
  if (prev === cap - 1 && cap >= 3) w[prev] = 0;
  if (isBossLevel(level + 1) && cap >= 3) w[cap - 1] = 0; // the boss comes next
  // Never leave nothing to pick (Soft Soil can be retired).
  if (!w.some((x) => x > 0)) w[cap - 2] = 1;
  const total = w.reduce((a, b) => a + b, 0);
  let r = roll(level) * total;
  for (let i = 0; i < w.length; i++) {
    r -= w[i];
    if (r < 0) return i;
  }
  return w.length - 1;
}

function timesSeen(level, index) {
  difficultyIndex(level);
  let n = 0;
  for (let l = 1; l < level; l++) if (picks[l] === index) n++;
  return n;
}

// Everything needed to build a level.
// Mixes the level number with the player's mine key into one 32-bit seed.
// A key of 0 gives the original shared seeds (used by the tests).
export function levelSeed(level, mineKey = 0) {
  const base = 1000 + level * 7919;
  if (!mineKey) return base;
  let h = (base ^ Math.imul(mineKey >>> 0, 2654435761)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 2246822507) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 3266489909) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) || 1;
}

export function levelInfo(level, mineKey = 0) {
  if (!Number.isInteger(level) || level < 1) throw new Error(`Bad level ${level}`);
  const index = difficultyIndex(level);
  const difficulty = DIFFICULTIES[index];
  // The first mines of each difficulty use the smaller grid. The soil layers
  // move to their bigger grid sooner; the rock layers keep the old mix.
  const seen = timesSeen(level, index);
  const soil = index < 2;
  let size = seen < (soil ? 2 : 4) ? difficulty.sizes[0] : difficulty.sizes[seen % (soil ? 4 : 3) === 0 ? 0 : 1];
  // Deeper down the boards grow (2026-12-14): one size up from level 40 for
  // Hard Soil and the rock layers, and the rock layers reach 9x9 from 70.
  if (level >= 40 && index >= 1) size += 1;
  if (level >= 70 && index >= 2) size = MAX_SIZE;
  const boss = isBossLevel(level);
  if (boss) size = level >= 40 ? MAX_SIZE : difficulty.sizes[1];
  // Every vein needs its own treasure, so a board is never bigger than the
  // number of treasures unlocked by then.
  size = Math.min(MAX_SIZE, size, Math.max(5, unlockedTreasures(level).length));
  return { level, difficulty, size, boss, seed: levelSeed(level, mineKey), ...tiersAt(level, difficulty, boss) };
}
// 10x10 mines took too long to build on a phone, so 9x9 is the biggest.
export const MAX_SIZE = 9;

// The trick a level must need grows with the level, whatever its layer: from
// level 4 even Soft Soil needs more than the first rule, from level 25 every
// mine needs a real chain of deductions, from 45 the rock layers need the vein
// squeeze, and from 60 the expert trick (tier 5, thinking a few moves ahead)
// comes in. `minHard` is how many hard steps (tier 3 and up) the mine must
// take, so a level can't be coasted through after one tricky spot.
export function tiersAt(level, difficulty, boss = false) {
  const index = DIFFICULTIES.indexOf(difficulty);
  let minTier = difficulty.minTier;
  if (level >= 4) minTier = Math.max(minTier, 2);
  if (level >= 25) minTier = Math.max(minTier, 3);
  if (level >= 45 && index >= 2) minTier = Math.max(minTier, 4);
  if (level >= 60 && index >= 3) minTier = 5;
  if (level >= 100 && index >= 2) minTier = 5;
  // Early mines never need more than their layer's own tricks.
  let maxTier = Math.max(difficulty.maxTier, minTier);
  if (level >= 45 && index >= 2) maxTier = Math.max(maxTier, 4);
  if (level >= 60 && index >= 2) maxTier = 5;
  if (boss) maxTier = Math.max(maxTier, level >= 60 ? 5 : 4);
  if (boss) minTier = maxTier;
  minTier = Math.min(minTier, maxTier);
  let minHard = 0;
  if (level >= 30) minHard = 2;
  if (level >= 60) minHard = 4;
  if (level >= 100) minHard = Math.min(8, 4 + Math.floor((level - 100) / 50));
  if (boss) minHard += 2;
  return { minTier, maxTier, minHard };
}

// The first level that uses a grid of this size (that's where its new treasure appears).
export function firstLevelOfSize(size, upTo) {
  for (let l = 1; l <= upTo; l++) if (levelInfo(l).size === size) return l;
  return null;
}
