// Builds MineDoku puzzles: bury N treasures, grow N veins around them, then keep
// only layouts the logic solver can finish within the wanted difficulty.
import { createRng } from './rng.js';
import { solveLogically, countSolutions } from './solver.js';

export function buryTreasures(size, rng) {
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

export function growVeins(size, treasures, rng) {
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

// How hard a puzzle is to solve by logic: the hardest trick it needs first,
// then how many hard steps (tier 3 and up) it takes. -1 if logic can't finish it.
const HARD_FROM = 3;
export const hardSteps = (counts) => Object.entries(counts).reduce((a, [t, n]) => a + (Number(t) >= HARD_FROM ? n : 0), 0);
// A puzzle logic can't finish yet scores below 0, higher the more of it logic
// can work out, so hardening first climbs to a puzzle with one answer.
function score(result) {
  if (!result.solved) {
    if (result.broken) return -2;
    const known = result.state.filter((v) => v !== 0).length;
    return -1 + known / result.state.length / 2;
  }
  return result.hardest * 1000 + hardSteps(result.counts) * 10 + result.counts[result.hardest];
}

// Is the vein still in one piece without cell `skip`?
function connectedWithout(size, regions, vein, skip) {
  const cells = [];
  for (let i = 0; i < regions.length; i++) if (regions[i] === vein && i !== skip) cells.push(i);
  if (!cells.length) return false;
  const seen = new Set([cells[0]]);
  const stack = [cells[0]];
  while (stack.length) {
    const i = stack.pop();
    const r = Math.floor(i / size);
    const c = i % size;
    for (const j of [r > 0 ? i - size : -1, r < size - 1 ? i + size : -1, c > 0 ? i - 1 : -1, c < size - 1 ? i + 1 : -1]) {
      if (j < 0 || j === skip || seen.has(j) || regions[j] !== vein) continue;
      seen.add(j);
      stack.push(j);
    }
  }
  return seen.size === cells.length;
}

// Makes a puzzle harder by nudging vein borders: a border cell moves to the
// neighbouring vein when the puzzle stays logic-solvable (so still one answer)
// and gets at least as hard. Stops at the target or after `steps` tries.
// Uses only the seeded rng, so every phone builds the same mine.
export function harden(puzzle, { minTier, maxTier, minHard = 0, rng, steps = 300 }) {
  const { size, solution } = puzzle;
  const buried = new Set(solution);
  let regions = puzzle.regions.slice();
  let best = solveLogically({ size, regions, solution }, maxTier);
  let bestScore = score(best);
  const done = (r) => r.solved && r.hardest >= minTier && hardSteps(r.counts) >= minHard;
  // Not solvable yet: allow extra tries to reach a one-answer mine first.
  const budget = steps + (bestScore < 0 ? steps : 0);
  for (let k = 0; k < budget && !done(best); k++) {
    const i = Math.floor(rng.next() * size * size);
    if (buried.has(i)) continue;
    const r = Math.floor(i / size);
    const c = i % size;
    const near = [r > 0 ? i - size : -1, r < size - 1 ? i + size : -1, c > 0 ? i - 1 : -1, c < size - 1 ? i + 1 : -1].filter((j) => j >= 0 && regions[j] !== regions[i]);
    if (!near.length) continue;
    const to = regions[near[Math.floor(rng.next() * near.length)]];
    if (!connectedWithout(size, regions, regions[i], i)) continue;
    const next = regions.slice();
    next[i] = to;
    const result = solveLogically({ size, regions: next, solution }, maxTier);
    const s = score(result);
    if (s >= bestScore) {
      regions = next;
      best = result;
      bestScore = s;
    }
  }
  return { size, regions, solution, solved: best.solved, tier: best.hardest, steps: best.steps, hard: hardSteps(best.counts) };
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

// The level builder (2026-12-15, harder levels): finds a logic-solvable mine
// fast, then hardens it until it needs the wanted trick and enough hard steps.
// Every step counts tries, not time, so each phone builds the same mine.
export function generateLevel({ size, minTier = 1, maxTier = 5, minHard = 0, seed = 1, tries = 40, hardenSteps = 300, restarts = 3 }) {
  const rng = createRng(seed);
  let fallback = null;
  for (let round = 0; round <= restarts; round++) {
    let best = null;
    let bestScore = -Infinity;
    for (let t = 0; t < tries; t++) {
      const solution = buryTreasures(size, rng);
      const regions = growVeins(size, solution, rng);
      const puzzle = { size, regions, solution };
      const result = solveLogically(puzzle, maxTier);
      const s = score(result);
      if (s > bestScore) {
        best = puzzle;
        bestScore = s;
        if (result.solved && result.hardest >= minTier && hardSteps(result.counts) >= minHard) break;
      }
      // Small mines with easy targets are found at once; don't keep looking.
      if (bestScore >= 0 && t >= 8 && minTier <= 2) break;
    }
    const out = harden(best, { minTier, maxTier, minHard, rng, steps: hardenSteps });
    if (out.solved && out.tier >= minTier && out.hard >= minHard) return out;
    if (out.solved && (!fallback || out.tier * 1000 + out.hard > fallback.tier * 1000 + fallback.hard)) fallback = out;
    // A good-enough mine after the first round is kept rather than searching on.
    if (fallback && round >= 1) return fallback;
  }
  if (fallback) return fallback;
  // Never fail to build, and never take long: a mine one size smaller.
  if (size > 5) return generateLevel({ size: size - 1, minTier, maxTier, minHard, seed: seed + 1, tries, hardenSteps, restarts: 1 });
  return { ...generatePuzzle({ size, minTier: 1, maxTier, seed: seed + 1, maxAttempts: 200 }), hard: 0 };
}
