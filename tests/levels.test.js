import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS } from '../src/core/levels.data.js';
import { LEVEL_PLAN } from '../src/core/levels.js';
import { solveLogically, countSolutions } from '../src/core/solver.js';
import { loadLevel, hintFor, isSolved, findConflicts, EMPTY, RUBBLE, DUG } from '../src/core/game.js';

const toPuzzle = (level) => ({ size: level.size, regions: level.veins.join('').split('').map(Number) });

test('level data matches the plan', () => {
  assert.equal(LEVELS.length, LEVEL_PLAN.length);
  LEVELS.forEach((level, i) => {
    assert.equal(level.size, LEVEL_PLAN[i].size);
    assert.ok(level.tier >= LEVEL_PLAN[i].minTier);
    assert.ok(level.tier <= LEVEL_PLAN[i].maxTier);
  });
});

for (const level of LEVELS) {
  test(`level ${level.id} has one solution, found by logic alone`, () => {
    const puzzle = toPuzzle(level);
    assert.equal(new Set(puzzle.regions).size, level.size, 'one vein per row');
    assert.equal(countSolutions(puzzle), 1);
    const result = solveLogically(puzzle, level.tier);
    assert.ok(result.solved, 'solvable within its own tier');
    assert.equal(result.hardest, level.tier);
  });
}

test('following hints alone always clears a level', () => {
  for (const level of LEVELS) {
    const game = loadLevel(level, 8);
    const marks = new Array(game.size * game.size).fill(EMPTY);
    let guard = 0;
    while (!isSolved(game, marks)) {
      const h = hintFor(game, marks);
      assert.ok(h, `level ${level.id} ran out of hints`);
      assert.equal(h.kind, 'step');
      for (const i of h.clear) marks[i] = RUBBLE;
      for (const i of h.place) marks[i] = DUG;
      assert.ok(++guard < 500);
    }
  }
});

test('hints point out a wrong dig first', () => {
  const game = loadLevel(LEVELS[0], 8);
  const marks = new Array(game.size * game.size).fill(EMPTY);
  const wrong = [...Array(marks.length).keys()].find((i) => !game.solution.includes(i));
  marks[wrong] = DUG;
  const h = hintFor(game, marks);
  assert.equal(h.kind, 'mistake');
  assert.deepEqual(h.focus, [wrong]);
});

test('touching digs are flagged as conflicts', () => {
  const game = loadLevel(LEVELS[0], 8);
  const marks = new Array(game.size * game.size).fill(EMPTY);
  marks[0] = DUG;
  marks[game.size + 1] = DUG;
  const { bad } = findConflicts(game, marks);
  assert.ok(bad.has(0) && bad.has(game.size + 1));
});

test('every vein shows a different treasure', () => {
  for (const level of LEVELS) {
    const game = loadLevel(level, 8);
    assert.equal(new Set(game.veinItems).size, level.size);
  }
});
