import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildLevel } from '../src/core/build-level.js';
import { countSolutions, solveLogically } from '../src/core/solver.js';
import { loadLevel, hintFor, isSolved, findConflicts, treasureOfVein, isSmartCross, EMPTY, RUBBLE, DUG } from '../src/core/game.js';
import { levelInfo } from '../src/core/schedule.js';
import { TREASURES, MYTHICALS, TREASURE_BY_ID, MAX_SAME, isMythical, pickTreasures } from '../src/core/treasures.js';
import { createRng } from '../src/core/rng.js';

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

test('every mine fills each colour with an unlocked treasure, none more than twice', () => {
  for (const data of built.values()) {
    const game = loadLevel(data);
    assert.equal(game.veinItems.length, game.size);
    assert.ok(!game.veinItems.includes('dynamite'));
    for (const id of game.veinItems) {
      const t = TREASURE_BY_ID[id];
      assert.ok(t && t.unlock <= data.id, `${id} at level ${data.id}`);
      assert.ok(game.veinItems.filter((x) => x === id).length <= MAX_SAME);
    }
    assert.ok(game.veinItems.filter(isMythical).length <= 1);
    assert.equal(new Set(game.veinColours).size, game.size);
  }
});

test('a newly unlocked treasure or Mythical is always in its first mine', () => {
  for (const t of [...TREASURES, ...MYTHICALS]) {
    if (t.unlock === 1) continue;
    const items = pickTreasures(7, createRng(t.unlock), t.unlock);
    assert.ok(items.includes(t.id), t.id);
  }
});

test('Mythicals come up about one mine in eight once unlocked', () => {
  let hits = 0;
  for (let l = 200; l < 1800; l++) if (pickTreasures(7, createRng(l * 13), l).some(isMythical)) hits++;
  assert.ok(hits > 140 && hits < 260, String(hits));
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

test('every player gets their own mine for the same level', async () => {
  const { buildLevel } = await import('../src/core/build-level.js');
  const { solveLogically } = await import('../src/core/solver.js');
  for (const level of [1, 5, 12]) {
    const a = buildLevel(level, 123456789);
    const b = buildLevel(level, 987654321);
    assert.equal(a.size, b.size, 'same layer and size for everyone');
    assert.notDeepEqual(a.veins, b.veins, `level ${level} differs between players`);
    assert.deepEqual(buildLevel(level, 123456789).veins, a.veins, 'the same player always gets the same mine');
    for (const data of [a, b]) {
      const regions = data.veins.join('').split('').map(Number);
      assert.ok(solveLogically({ size: data.size, regions }, 4).solved, 'still solvable by logic alone');
    }
  }
});

test('a smart cross is a logical, correct cross and never a treasure or a trivial one', () => {
  for (const data of built.values()) {
    const game = loadLevel(data);
    const marks = new Array(game.size * game.size).fill(EMPTY);
    // the very first deduction's crosses count as smart
    const h = hintFor(game, marks);
    for (const i of h.clear) assert.ok(isSmartCross(game, marks, i), `level ${data.id}: cell ${i}`);
    // a treasure box is never a smart cross
    for (const i of game.solution) assert.equal(isSmartCross(game, marks, i), false);
    // once a treasure is dug, the boxes around it are too easy to praise
    const t = game.solution[0];
    marks[t] = DUG;
    const r = Math.floor(t / game.size);
    for (let c = 0; c < game.size; c++) if (r * game.size + c !== t) assert.equal(isSmartCross(game, marks, r * game.size + c), false);
  }
});
