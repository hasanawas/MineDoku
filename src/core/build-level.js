import { generatePuzzle } from './generator.js';
import { levelInfo } from './schedule.js';

// Hard mines get a fixed number of tries to find a puzzle that needs the hardest
// trick; after that the best puzzle found so far is used. A count (not a time
// limit) keeps every level identical on every device.
const MAX_ATTEMPTS = 1500;

export function buildLevel(level, mineKey = 0) {
  const info = levelInfo(level, mineKey);
  const { difficulty, size, seed } = info;
  const puzzle = generatePuzzle({
    size,
    seed,
    minTier: difficulty.minTier,
    maxTier: difficulty.maxTier,
    maxAttempts: MAX_ATTEMPTS,
  });
  const veins = [];
  for (let r = 0; r < size; r++) veins.push(puzzle.regions.slice(r * size, (r + 1) * size).join(''));
  return { id: level, key: mineKey, size, tier: puzzle.tier, difficulty: difficulty.id, veins };
}
