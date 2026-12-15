// Logic solver for MineDoku.
//
// Rules of the puzzle: an N x N grid is split into N coloured veins (regions).
// Exactly one treasure is buried in every row, every column and every vein,
// and no two treasures touch, not even diagonally.
//
// The solver only uses deductions a person can make, grouped into tiers.
// A puzzle's difficulty is the highest tier it needs. Every tier is sound, so
// a puzzle the solver finishes has exactly one solution and needs no guessing.

export const UNKNOWN = 0;
export const CLEARED = 1; // the player marks these as rubble (no treasure)
export const TREASURE = 2;

export const TIER_NAMES = {
  1: 'Last spot',
  2: 'Locked line',
  3: 'Cave-in check',
  4: 'Vein squeeze',
  5: 'Deep cave-in',
};

export function buildUnits(size, regions) {
  const rows = [];
  const cols = [];
  const veins = [];
  for (let i = 0; i < size; i++) {
    rows.push([]);
    cols.push([]);
    veins.push([]);
  }
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const i = r * size + c;
      rows[r].push(i);
      cols[c].push(i);
      veins[regions[i]].push(i);
    }
  }
  return { rows, cols, veins };
}

export function neighbours(size, i) {
  const r = Math.floor(i / size);
  const c = i % size;
  const out = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const rr = r + dr;
      const cc = c + dc;
      if (rr >= 0 && rr < size && cc >= 0 && cc < size) out.push(rr * size + cc);
    }
  }
  return out;
}

// Every cell that a treasure at i rules out (cached per puzzle).
const blockedCache = new WeakMap();
export function blockedBy(puzzle, i) {
  let table = blockedCache.get(puzzle);
  if (!table) {
    table = [];
    blockedCache.set(puzzle, table);
  }
  return (table[i] ??= computeBlocked(puzzle, i));
}

function computeBlocked(puzzle, i) {
  const { size, regions } = puzzle;
  const r = Math.floor(i / size);
  const c = i % size;
  const out = new Set(neighbours(size, i));
  for (let k = 0; k < size; k++) {
    out.add(r * size + k);
    out.add(k * size + c);
  }
  for (let j = 0; j < size * size; j++) if (regions[j] === regions[i]) out.add(j);
  out.delete(i);
  return [...out];
}

function unitLabel(kind, index) {
  if (kind === 'row') return `row ${index + 1}`;
  if (kind === 'col') return `column ${index + 1}`;
  return 'this vein';
}

function allUnits(units) {
  return [
    ...units.rows.map((cells, index) => ({ kind: 'row', index, cells })),
    ...units.cols.map((cells, index) => ({ kind: 'col', index, cells })),
    ...units.veins.map((cells, index) => ({ kind: 'vein', index, cells })),
  ];
}

const open = (state, cells) => cells.filter((i) => state[i] === UNKNOWN);
const hasTreasure = (state, cells) => cells.some((i) => state[i] === TREASURE);

// Clears every cell ruled out by the treasures already placed.
// Returns the cells it cleared.
export function propagate(puzzle, state) {
  const cleared = [];
  for (let i = 0; i < state.length; i++) {
    if (state[i] !== TREASURE) continue;
    for (const j of blockedBy(puzzle, i)) {
      if (state[j] === UNKNOWN) {
        state[j] = CLEARED;
        cleared.push(j);
      }
    }
  }
  return cleared;
}

// Finds a contradiction in the state, if any (a line or vein with no place left).
export function findDeadUnit(puzzle, state, units = buildUnits(puzzle.size, puzzle.regions)) {
  for (const unit of allUnits(units)) {
    if (!hasTreasure(state, unit.cells) && open(state, unit.cells).length === 0) return unit;
  }
  return null;
}

// Tier 1: a row, column or vein with a single open cell must hold its treasure there.
function lastSpot(puzzle, state, units) {
  for (const unit of allUnits(units)) {
    if (hasTreasure(state, unit.cells)) continue;
    const cells = open(state, unit.cells);
    if (cells.length === 1) {
      return {
        tier: 1,
        place: cells,
        clear: [],
        focus: unit.cells,
        text: `Only one spot is left in ${unitLabel(unit.kind, unit.index)}, so the treasure is buried there.`,
      };
    }
  }
  return null;
}

// Tier 2: if a vein's open cells all sit in one row (or column), that row's
// treasure belongs to the vein, so the rest of the row is rubble. And the reverse:
// a row whose open cells all sit in one vein claims that vein's treasure.
function lockedLine(puzzle, state, units) {
  const { size, regions } = puzzle;
  const rowOf = (i) => Math.floor(i / size);
  const colOf = (i) => i % size;
  for (const [veinIndex, vein] of units.veins.entries()) {
    if (hasTreasure(state, vein)) continue;
    const cells = open(state, vein);
    if (!cells.length) continue;
    for (const [kind, of, lines] of [
      ['row', rowOf, units.rows],
      ['col', colOf, units.cols],
    ]) {
      const ids = new Set(cells.map(of));
      if (ids.size !== 1) continue;
      const line = [...ids][0];
      const clear = open(state, lines[line]).filter((i) => regions[i] !== veinIndex);
      if (clear.length) {
        return {
          tier: 2,
          place: [],
          clear,
          focus: cells,
          text: `This vein can only hold its treasure in ${unitLabel(kind, line)}, so the rest of ${unitLabel(kind, line)} is rubble.`,
        };
      }
    }
  }
  for (const [kind, lines] of [
    ['row', units.rows],
    ['col', units.cols],
  ]) {
    for (const [lineIndex, line] of lines.entries()) {
      if (hasTreasure(state, line)) continue;
      const cells = open(state, line);
      if (!cells.length) continue;
      const ids = new Set(cells.map((i) => regions[i]));
      if (ids.size !== 1) continue;
      const vein = [...ids][0];
      const clear = open(state, units.veins[vein]).filter((i) => !line.includes(i));
      if (clear.length) {
        return {
          tier: 2,
          place: [],
          clear,
          focus: cells,
          text: `Every open spot in ${unitLabel(kind, lineIndex)} is in the same vein, so that vein's treasure is in ${unitLabel(kind, lineIndex)} and the rest of the vein is rubble.`,
        };
      }
    }
  }
  return null;
}

// Tier 3: try a treasure in a cell. If that would leave some row, column or vein
// with nowhere to go, the cell must be rubble.
function caveIn(puzzle, state, units) {
  for (let i = 0; i < state.length; i++) {
    if (state[i] !== UNKNOWN) continue;
    const trial = state.slice();
    trial[i] = TREASURE;
    for (const j of blockedBy(puzzle, i)) if (trial[j] === UNKNOWN) trial[j] = CLEARED;
    const dead = findDeadUnit(puzzle, trial, units);
    if (dead) {
      return {
        tier: 3,
        place: [],
        clear: [i],
        focus: [i, ...dead.cells],
        text: `A treasure here would leave ${unitLabel(dead.kind, dead.index)} with nowhere to hide its treasure, so this spot is rubble.`,
      };
    }
  }
  return null;
}

function* combinations(items, k, start = 0, picked = []) {
  if (picked.length === k) {
    yield picked.slice();
    return;
  }
  for (let i = start; i < items.length; i++) {
    picked.push(items[i]);
    yield* combinations(items, k, i + 1, picked);
    picked.pop();
  }
}

// Tier 4: if K veins fit inside exactly K rows (or columns), those rows' treasures
// all belong to those veins, so every other cell in those rows is rubble.
// The reverse also holds for K rows that fit inside K veins.
function veinSqueeze(puzzle, state, units) {
  const { size, regions } = puzzle;
  const rowOf = (i) => Math.floor(i / size);
  const colOf = (i) => i % size;
  const openVeins = units.veins
    .map((cells, index) => ({ index, cells: open(state, cells), done: hasTreasure(state, cells) }))
    .filter((v) => !v.done && v.cells.length);
  for (const [kind, of, lines] of [
    ['row', rowOf, units.rows],
    ['col', colOf, units.cols],
  ]) {
    const openLines = lines
      .map((cells, index) => ({ index, cells: open(state, cells), done: hasTreasure(state, cells) }))
      .filter((l) => !l.done && l.cells.length);
    for (let k = 2; k < openVeins.length; k++) {
      for (const group of combinations(openVeins, k)) {
        const lineIds = new Set(group.flatMap((v) => v.cells.map(of)));
        if (lineIds.size !== k) continue;
        const veinIds = new Set(group.map((v) => v.index));
        const clear = [...lineIds].flatMap((l) => open(state, lines[l]).filter((i) => !veinIds.has(regions[i])));
        if (clear.length) {
          return {
            tier: 4,
            place: [],
            clear,
            focus: group.flatMap((v) => v.cells),
            text: `${k} veins fit inside the same ${k} ${kind === 'row' ? 'rows' : 'columns'}, so those ${kind === 'row' ? 'rows' : 'columns'} hold only their treasures. Everything else there is rubble.`,
          };
        }
      }
    }
    for (let k = 2; k < openLines.length; k++) {
      for (const group of combinations(openLines, k)) {
        const veinIds = new Set(group.flatMap((l) => l.cells.map((i) => regions[i])));
        if (veinIds.size !== k) continue;
        const lineIds = new Set(group.map((l) => l.index));
        const clear = [...veinIds].flatMap((v) => open(state, units.veins[v]).filter((i) => !lineIds.has(of(i))));
        if (clear.length) {
          return {
            tier: 4,
            place: [],
            clear,
            focus: group.flatMap((l) => l.cells),
            text: `${k} ${kind === 'row' ? 'rows' : 'columns'} only touch the same ${k} veins, so those veins' treasures are in these ${kind === 'row' ? 'rows' : 'columns'}. The rest of those veins is rubble.`,
          };
        }
      }
    }
  }
  return null;
}

// Tier 5 (expert, from level 60): try a treasure in a cell and follow what it
// forces, step by step with the simple rules (last spot, locked line). If that
// chain ends with a row, column or vein that has nowhere left, the cell must be
// rubble. A person does this by thinking a few moves ahead.
function deepCaveIn(puzzle, state, units) {
  for (let i = 0; i < state.length; i++) {
    if (state[i] !== UNKNOWN) continue;
    const trial = state.slice();
    trial[i] = TREASURE;
    propagate(puzzle, trial);
    let dead = findDeadUnit(puzzle, trial, units);
    for (let depth = 0; !dead && depth < 12; depth++) {
      const step = lastSpot(puzzle, trial, units) || lockedLine(puzzle, trial, units);
      if (!step) break;
      applyStep(puzzle, trial, step);
      dead = findDeadUnit(puzzle, trial, units);
    }
    if (dead) {
      return {
        tier: 5,
        place: [],
        clear: [i],
        focus: [i, ...dead.cells],
        text: `Think a few moves ahead: a treasure here forces other treasures into place, and in the end ${unitLabel(dead.kind, dead.index)} has nowhere to hide its treasure. So this spot is rubble.`,
      };
    }
  }
  return null;
}

const STEPS = [lastSpot, lockedLine, caveIn, veinSqueeze, deepCaveIn];

// Returns the easiest next deduction allowed by maxTier, or null.
export function nextStep(puzzle, state, maxTier = 5, units = buildUnits(puzzle.size, puzzle.regions)) {
  for (let t = 0; t < Math.min(maxTier, STEPS.length); t++) {
    const step = STEPS[t](puzzle, state, units);
    if (step) return step;
  }
  return null;
}

export function applyStep(puzzle, state, step) {
  for (const i of step.clear) if (state[i] === UNKNOWN) state[i] = CLEARED;
  for (const i of step.place) state[i] = TREASURE;
  propagate(puzzle, state);
}

// Solves by logic alone. Returns whether it finished, the hardest tier used and the state.
export function solveLogically(puzzle, maxTier = 4, startState) {
  const units = buildUnits(puzzle.size, puzzle.regions);
  const state = startState ? startState.slice() : new Array(puzzle.size * puzzle.size).fill(UNKNOWN);
  propagate(puzzle, state);
  let hardest = 0;
  let steps = 0;
  const counts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  while (true) {
    if (findDeadUnit(puzzle, state, units)) return { solved: false, broken: true, hardest, steps, counts, state };
    const placed = state.filter((v) => v === TREASURE).length;
    if (placed === puzzle.size) return { solved: true, hardest, steps, counts, state };
    const step = nextStep(puzzle, state, maxTier, units);
    if (!step) return { solved: false, hardest, steps, counts, state };
    hardest = Math.max(hardest, step.tier);
    counts[step.tier]++;
    steps++;
    applyStep(puzzle, state, step);
  }
}

// Brute-force solution counter (stops at `limit`). Used to double-check uniqueness.
export function countSolutions(puzzle, limit = 2) {
  const { size, regions } = puzzle;
  const usedCols = new Array(size).fill(false);
  const usedVeins = new Array(size).fill(false);
  let count = 0;
  const walk = (row, prevCol) => {
    if (count >= limit) return;
    if (row === size) {
      count++;
      return;
    }
    for (let c = 0; c < size; c++) {
      const v = regions[row * size + c];
      if (usedCols[c] || usedVeins[v]) continue;
      if (prevCol >= 0 && Math.abs(prevCol - c) <= 1) continue;
      usedCols[c] = usedVeins[v] = true;
      walk(row + 1, c);
      usedCols[c] = usedVeins[v] = false;
    }
  };
  walk(0, -1);
  return count;
}
