// Endless level schedule. Level N is built from seed N, so every player gets the
// same mine for the same level number, and there is no last level.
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
export function levelInfo(level) {
  if (!Number.isInteger(level) || level < 1) throw new Error(`Bad level ${level}`);
  const index = difficultyIndex(level);
  const difficulty = DIFFICULTIES[index];
  // The first few mines of each difficulty use the smaller grid.
  const seen = timesSeen(level, index);
  const size = seen < 4 ? difficulty.sizes[0] : difficulty.sizes[seen % 3 === 0 ? 0 : 1];
  return { level, difficulty, size, seed: 1000 + level * 7919 };
}

// The first level that uses a grid of this size (that's where its new treasure appears).
export function firstLevelOfSize(size, upTo) {
  for (let l = 1; l <= upTo; l++) if (levelInfo(l).size === size) return l;
  return null;
}
