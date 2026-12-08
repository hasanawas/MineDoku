// Game rules that don't touch the page: loading a level, checking the player's
// marks, spotting conflicts, and working out hints.
import { createRng } from './rng.js';
import { pickTreasures, veinColourOf } from './treasures.js';

export const COLOUR_COUNT = 11;
import {
  UNKNOWN,
  CLEARED,
  TREASURE,
  buildUnits,
  neighbours,
  propagate,
  nextStep,
  solveLogically,
  findDeadUnit,
  applyStep,
  blockedBy,
} from './solver.js';

export const EMPTY = 0;
export const RUBBLE = 1;
export const DUG = 2;

export function loadLevel(level, { season = null } = {}) {
  const size = level.size;
  const regions = level.veins.join('').split('').map(Number);
  const puzzle = { size, regions };
  const result = solveLogically(puzzle, 4);
  if (!result.solved) throw new Error(`Level ${level.id} cannot be solved by logic`);
  const solution = [];
  result.state.forEach((v, i) => v === TREASURE && solution.push(i));
  // Which treasure each vein hides, shuffled per level so it never gives away a row.
  const rng = createRng((level.id * 31 + 7 + (level.key || 0)) >>> 0);
  // veinItems[v] is the treasure id in vein v; veinColours[v] is its palette
  // index, which follows the treasure (an Emerald's vein is green).
  const veinItems = rng.shuffle(pickTreasures(size, rng, level.id, { season }));
  const veinColours = veinItems.map(veinColourOf);
  return { ...puzzle, id: level.id, tier: level.tier, solution, veinItems, veinColours, units: buildUnits(size, regions) };
}

// Cells whose treasure breaks a rule, plus lines/veins that have been fully ruled out.
export function findConflicts(game, marks) {
  const { size, regions, units } = game;
  const bad = new Set();
  const dug = [];
  marks.forEach((m, i) => m === DUG && dug.push(i));
  for (let a = 0; a < dug.length; a++) {
    for (let b = a + 1; b < dug.length; b++) {
      const i = dug[a];
      const j = dug[b];
      const sameRow = Math.floor(i / size) === Math.floor(j / size);
      const sameCol = i % size === j % size;
      const sameVein = regions[i] === regions[j];
      const touching = neighbours(size, i).includes(j);
      if (sameRow || sameCol || sameVein || touching) {
        bad.add(i);
        bad.add(j);
      }
    }
  }
  const blocked = new Set();
  for (const cells of [...units.rows, ...units.cols, ...units.veins]) {
    if (cells.every((i) => marks[i] === RUBBLE)) cells.forEach((i) => blocked.add(i));
  }
  return { bad, blocked };
}

export function isSolved(game, marks) {
  const dug = marks.filter((m) => m === DUG).length;
  if (dug !== game.size) return false;
  return game.solution.every((i) => marks[i] === DUG);
}

// The next helpful thing to tell the player, based on what they've marked so far.
// Returns { kind, text, focus, clear, place }.
export function hintFor(game, marks) {
  const sol = new Set(game.solution);
  const wrongDig = marks.findIndex((m, i) => m === DUG && !sol.has(i));
  if (wrongDig >= 0) {
    return {
      kind: 'mistake',
      text: 'This dig is in the wrong spot. Clear it and look again.',
      focus: [wrongDig],
      clear: [],
      place: [],
      fix: { cell: wrongDig, mark: EMPTY },
    };
  }
  const wrongRubble = marks.findIndex((m, i) => m === RUBBLE && sol.has(i));
  if (wrongRubble >= 0) {
    return {
      kind: 'mistake',
      text: 'This spot is marked as rubble, but nothing rules it out. Clear the mark.',
      focus: [wrongRubble],
      clear: [],
      place: [],
      fix: { cell: wrongRubble, mark: EMPTY },
    };
  }

  const state = marks.map((m) => (m === DUG ? TREASURE : m === RUBBLE ? CLEARED : UNKNOWN));
  // First, anything already ruled out by the player's own finds.
  for (let i = 0; i < state.length; i++) {
    if (state[i] !== TREASURE) continue;
    const single = state.map((v, j) => (j === i ? TREASURE : v === TREASURE ? UNKNOWN : v));
    const cleared = propagate(game, single);
    const missing = cleared.filter((j) => state[j] === UNKNOWN);
    if (missing.length) {
      return {
        kind: 'step',
        text: 'This treasure rules out the rest of its row, column and vein, and every spot touching it. Mark those as rubble.',
        focus: [i],
        clear: missing,
        place: [],
      };
    }
  }
  if (findDeadUnit(game, state, game.units)) {
    return { kind: 'mistake', text: 'Something is off. Try undoing your last few moves.', focus: [], clear: [], place: [] };
  }
  const step = nextStep(game, state, 4, game.units);
  if (!step) {
    const next = game.solution.find((i) => marks[i] !== DUG);
    if (next === undefined) return null;
    return { kind: 'step', text: 'Dig here.', focus: [next], clear: [], place: [next] };
  }
  return { kind: 'step', text: step.text, focus: step.focus, clear: step.clear, place: step.place, tier: step.tier };
}

// A "smart" cross: the box really is empty, it isn't simply next to or in line
// with a treasure already found, and the board's logic (the next few deductions
// from the marks made before it) rules it out. Used for the occasional thumbs up.
export function isSmartCross(game, marksBefore, i) {
  if (game.solution.includes(i) || marksBefore[i] !== EMPTY) return false;
  if (marksBefore.some((m, j) => m === DUG && blockedBy(game, j).includes(i))) return false;
  const state = marksBefore.map((m) => (m === DUG ? TREASURE : m === RUBBLE ? CLEARED : UNKNOWN));
  if (marksBefore.some((m, j) => m === RUBBLE && game.solution.includes(j))) return false;
  propagate(game, state);
  for (let n = 0; n < 3; n++) {
    if (state[i] !== UNKNOWN) return state[i] === CLEARED;
    const step = nextStep(game, state, 4, game.units);
    if (!step) return false;
    if (step.clear.includes(i)) return true;
    applyStep(game, state, step);
  }
  return false;
}

// Treasure Map: where a vein's treasure is buried.
export function treasureOfVein(game, vein) {
  return game.solution.find((i) => game.regions[i] === vein);
}
