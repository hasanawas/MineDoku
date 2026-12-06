import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generatePuzzle } from '../src/core/generator.js';
import { countSolutions, solveLogically } from '../src/core/solver.js';

test('generated puzzles are unique and logic-solvable', () => {
  for (let seed = 1; seed <= 15; seed++) {
    const size = 5 + (seed % 3);
    const puzzle = generatePuzzle({ size, minTier: 1, maxTier: 3, seed });
    assert.equal(countSolutions(puzzle), 1);
    assert.ok(solveLogically(puzzle, 3).solved);
    // The buried treasures obey the rules: one per row, column, vein, none touching.
    const cols = puzzle.solution.map((i) => i % size);
    assert.equal(new Set(cols).size, size);
    assert.equal(new Set(puzzle.solution.map((i) => puzzle.regions[i])).size, size);
    for (let r = 1; r < size; r++) assert.ok(Math.abs(cols[r] - cols[r - 1]) > 1);
  }
});
