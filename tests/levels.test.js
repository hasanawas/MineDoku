import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildLevel } from '../src/core/build-level.js';
import { countSolutions, solveLogically } from '../src/core/solver.js';
import { loadLevel, hintFor, isSolved, findConflicts, treasureOfVein, EMPTY, RUBBLE, DUG } from '../src/core/game.js';
import { levelInfo } from '../src/core/schedule.js';

// The first levels of every layer, plus a few later ones.
const SAMPLE = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 21, 24, 41, 45, 100];
const built = new Map(SAMPLE.map((l) => [l, buildLevel(l)]));

for (const [level, data] of built) {
  test(`level ${level} has one answer, found by logic alone`, () => {
    const puzzle = { size: data.size, regions: data.veins.join('').split('').map(Number) };
    assert.equal(data.size, levelInfo(level).size);
    assert.equal(countSolutions(puzzle), 1);
    assert.ok(solveLogically(puzzle, data.tier).solved);
  });
}

test('levels are the same every time', () => {
  assert.deepEqual(buildLevel(7), built.get(7));
});

test('following Compass hints alone always clears a level', () => {
  for (const data of built.values()) {
    const game = loadLevel(data);
    const marks = new Array(game.size * game.size).fill(EMPTY);
    let guard = 0;
    while (!isSolved(game, marks)) {
      const h = hintFor(game, marks);
      assert.ok(h);
      assert.equal(h.kind, 'step');
      for (const i of h.clear) marks[i] = RUBBLE;
      for (const i of h.place) marks[i] = DUG;
      assert.ok(++guard < 500);
    }
  }
});

test('every mine has Dynamite and a different treasure per colour', () => {
  for (const data of built.values()) {
    const game = loadLevel(data);
    assert.ok(game.veinItems.includes('dynamite'));
    assert.equal(new Set(game.veinItems).size, game.size);
    assert.equal(new Set(game.veinColours).size, game.size);
    if (game.size === 8) assert.ok(game.veinItems.includes('diamond'));
  }
});

test('a Treasure Map points at the right spot', () => {
  const game = loadLevel(built.get(1));
  for (let v = 0; v < game.size; v++) {
    const spot = treasureOfVein(game, v);
    assert.ok(game.solution.includes(spot));
    assert.equal(game.regions[spot], v);
  }
});

test('hints point out a wrong dig first', () => {
  const game = loadLevel(built.get(1));
  const marks = new Array(game.size * game.size).fill(EMPTY);
  const wrong = [...Array(marks.length).keys()].find((i) => !game.solution.includes(i));
  marks[wrong] = DUG;
  const h = hintFor(game, marks);
  assert.equal(h.kind, 'mistake');
});

test('touching digs are flagged as conflicts', () => {
  const game = loadLevel(built.get(1));
  const marks = new Array(game.size * game.size).fill(EMPTY);
  marks[0] = DUG;
  marks[game.size + 1] = DUG;
  const { bad } = findConflicts(game, marks);
  assert.ok(bad.has(0) && bad.has(game.size + 1));
});
