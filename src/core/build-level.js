import { generateLevel } from './generator.js';
import { levelInfo } from './schedule.js';

// Every mine is built from a fixed number of tries (not a time limit), so a
// level is the same on every device. generateLevel finds a mine logic can
// solve, then hardens it until it needs the level's trick and hard steps.
export function buildLevel(level, mineKey = 0) {
  const info = levelInfo(level, mineKey);
  const { difficulty, seed, minTier, maxTier, minHard, boss } = info;
  const puzzle = generateLevel({ size: info.size, seed, minTier, maxTier, minHard });
  const size = puzzle.size;
  const veins = [];
  for (let r = 0; r < size; r++) veins.push(puzzle.regions.slice(r * size, (r + 1) * size).join(''));
  return { id: level, key: mineKey, size, tier: puzzle.tier, hard: puzzle.hard, boss: !!boss, difficulty: difficulty.id, veins };
}
