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
export function layerWeights(level) {
  const cap = rotationSize(level);
  const f = Math.min(1, Math.max(0, (level - UNLOCK_AT[1]) / 93));
  const w = [1.1 - 0.7 * f, 0.9 - 0.2 * f, 0.55 + 0.5 * f, 0.3 + 0.9 * f];
  return w.slice(0, cap);
}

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
  const w = layerWeights(level);
  const prev = picks[level - 1] ?? 0;
  const prev2 = picks[level - 2] ?? -1;
  // Shuffle, not streaks: never the same layer three times running, and
  // never two of the hardest in a row.
  if (prev === prev2) w[prev] = 0;
  if (prev === cap - 1 && cap >= 3) w[prev] = 0;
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
  // move to their bigger grid sooner; the rock layers keep the old mix, as an
  // 8x8 rock mine takes much longer to build.
  const seen = timesSeen(level, index);
  const soil = index < 2;
  const size = seen < (soil ? 2 : 4) ? difficulty.sizes[0] : difficulty.sizes[seen % (soil ? 4 : 3) === 0 ? 0 : 1];
  return { level, difficulty, size, seed: levelSeed(level, mineKey), ...tiersAt(level, difficulty) };
}

// The trick a level must need grows with the level, whatever its layer: from
// level 4 even Soft Soil needs more than the first rule, and from level 25
// every mine needs a real chain of deductions.
export function tiersAt(level, difficulty) {
  let minTier = difficulty.minTier;
  if (level >= 4) minTier = Math.max(minTier, 2);
  if (level >= 25) minTier = Math.max(minTier, 3);
  return { minTier, maxTier: Math.max(difficulty.maxTier, minTier) };
}

// The first level that uses a grid of this size (that's where its new treasure appears).
export function firstLevelOfSize(size, upTo) {
  for (let l = 1; l <= upTo; l++) if (levelInfo(l).size === size) return l;
  return null;
}
