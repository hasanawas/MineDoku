// Endless level schedule. Level N is built from a seed made of the level number
// and the player's own mine key, so two players on the same level get different
// mines (nobody can copy someone else's moves), and there is no last level.
//
// Difficulties come round in turn (round robin). New players only get the easy
// ones; harder ones join the rotation as they progress.

export const DIFFICULTIES = [
  { id: 'soft-soil', name: 'Soft Soil', sizes: [5, 6], minTier: 1, maxTier: 2, gold: 10, diamonds: 0 },
  { id: 'hard-soil', name: 'Hard Soil', sizes: [6, 7], minTier: 2, maxTier: 2, gold: 15, diamonds: 0 },
  { id: 'hard-rock', name: 'Hard Rock', sizes: [7, 8], minTier: 3, maxTier: 3, gold: 20, diamonds: 0 },
  { id: 'solid-rock', name: 'Solid Rock', sizes: [7, 8], minTier: 4, maxTier: 4, gold: 30, diamonds: 1 },
];

// The level at which each difficulty joins the rotation.
export const UNLOCK_AT = [1, 9, 21, 41];

// How many difficulties are in the rotation at this level.
export function rotationSize(level) {
  return UNLOCK_AT.filter((start) => level >= start).length;
}

// Which difficulty a level uses, and how many times that difficulty came up before it.
export function difficultyIndex(level) {
  const cap = rotationSize(level);
  // Count the rotation from where the newest difficulty joined, so it shows up right away.
  const start = UNLOCK_AT[cap - 1];
  return (level - start + cap - 1) % cap;
}

function timesSeen(level, index) {
  let n = 0;
  for (let l = 1; l < level; l++) if (difficultyIndex(l) === index) n++;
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
  // The first few mines of each difficulty use the smaller grid.
  const seen = timesSeen(level, index);
  const size = seen < 4 ? difficulty.sizes[0] : difficulty.sizes[seen % 3 === 0 ? 0 : 1];
  return { level, difficulty, size, seed: levelSeed(level, mineKey) };
}

// The first level that uses a grid of this size (that's where its new treasure appears).
export function firstLevelOfSize(size, upTo) {
  for (let l = 1; l <= upTo; l++) if (levelInfo(l).size === size) return l;
  return null;
}
