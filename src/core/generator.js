// Builds MineDoku puzzles: bury N treasures, grow N veins around them, then keep
// only layouts the logic solver can finish within the wanted difficulty.
import { createRng } from './rng.js';
import { solveLogically, countSolutions } from './solver.js';

function buryTreasures(size, rng) {
  const cols = [];
  const used = new Array(size).fill(false);
  const place = (row) => {
    if (row === size) return true;
    for (const c of rng.shuffle([...Array(size).keys()])) {
      if (used[c]) continue;
      if (row > 0 && Math.abs(cols[row - 1] - c) <= 1) continue;
      used[c] = true;
      cols[row] = c;
      if (place(row + 1)) return true;
      used[c] = false;
    }
    return false;
  };
  place(0);
  return cols.map((c, r) => r * size + c);
}

function growVeins(size, treasures, rng) {
  const regions = new Array(size * size).fill(-1);
  treasures.forEach((cell, v) => (regions[cell] = v));
  let left = size * size - size;
  // Each vein gets a random "appetite" so shapes vary between thin and chunky.
  const appetite = treasures.map(() => 0.3 + rng.next());
  // Cap vein size so one vein doesn't swallow the whole mine.
  const cap = Math.ceil(size * 2.2);
  const sizes = new Array(size).fill(1);
  while (left > 0) {
    const frontier = [];
    for (let i = 0; i < regions.length; i++) {
      if (regions[i] !== -1) continue;
      const r = Math.floor(i / size);
      const c = i % size;
      const near = [];
      if (r > 0 && regions[i - size] !== -1) near.push(regions[i - size]);
      if (r < size - 1 && regions[i + size] !== -1) near.push(regions[i + size]);
      if (c > 0 && regions[i - 1] !== -1) near.push(regions[i - 1]);
      if (c < size - 1 && regions[i + 1] !== -1) near.push(regions[i + 1]);
      for (const v of near) frontier.push([i, v]);
    }
    const roomy = frontier.filter(([, v]) => sizes[v] < cap);
    if (roomy.length) frontier.splice(0, frontier.length, ...roomy);
    let total = 0;
    for (const [, v] of frontier) total += appetite[v];
    let pick = rng.next() * total;
    for (const [i, v] of frontier) {
      pick -= appetite[v];
      if (pick <= 0) {
        regions[i] = v;
        sizes[v]++;
        break;
      }
    }
    left = regions.filter((v) => v === -1).length;
  }
  return regions;
}

// Generates a puzzle whose hardest needed deduction is between minTier and maxTier.
// `timeLimitMs` caps the search; after it, the best easier puzzle found is used.
export function generatePuzzle({ size, minTier = 1, maxTier = 4, seed = 1, maxAttempts = 20000, timeLimitMs = Infinity }) {
  const rng = createRng(seed);
  const started = Date.now();
  let fallback = null;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    if (fallback && Date.now() - started > timeLimitMs) break;
    const solution = buryTreasures(size, rng);
    for (let tries = 0; tries < 6; tries++) {
      const regions = growVeins(size, solution, rng);
      const puzzle = { size, regions, solution };
      // Cheap checks first: a puzzle the easier tiers already finish is too easy,
      // and one with several answers can never be finished by logic.
      if (minTier > 1) {
        const easy = solveLogically(puzzle, minTier - 1);
        if (easy.solved) {
          if (!fallback || easy.hardest > fallback.tier) fallback = { ...puzzle, tier: easy.hardest, steps: easy.steps };
          continue;
        }
        if (countSolutions(puzzle) !== 1) continue;
      }
      const result = solveLogically(puzzle, maxTier);
      if (!result.solved) continue;
      if (result.hardest >= minTier) return { ...puzzle, tier: result.hardest, steps: result.steps };
      if (!fallback) fallback = { ...puzzle, tier: result.hardest, steps: result.steps };
    }
  }
  if (fallback) return fallback;
  // Nothing in range: keep digging for any puzzle that logic alone can finish,
  // so a level never fails to build.
  for (let attempt = 0; attempt < 20000; attempt++) {
    const solution = buryTreasures(size, rng);
    const regions = growVeins(size, solution, rng);
    const puzzle = { size, regions, solution };
    const result = solveLogically(puzzle, maxTier);
    if (result.solved) return { ...puzzle, tier: result.hardest, steps: result.steps };
  }
  throw new Error(`Could not generate a ${size}x${size} puzzle`);
}
