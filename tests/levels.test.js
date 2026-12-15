import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildLevel } from '../src/core/build-level.js';
import { countSolutions, solveLogically } from '../src/core/solver.js';
import { loadLevel, hintFor, isSolved, findConflicts, treasureOfVein, isSmartCross, EMPTY, RUBBLE, DUG } from '../src/core/game.js';
import { levelInfo } from '../src/core/schedule.js';
import { TREASURES, MYTHICALS, TREASURE_BY_ID, MAX_SAME, isMythical, isFragment, pickTreasures, lightLamp } from '../src/core/treasures.js';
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
    assert.ok(game.veinItems.filter((id) => isMythical(id) || isFragment(id)).length <= 1);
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

test('once unlocked, Mythicals are very rare: about 1 mine in 25 has a fragment and 1 in 150 a whole one', () => {
  let whole = 0;
  let pieces = 0;
  for (let l = 200; l < 2600; l++) {
    const items = pickTreasures(7, createRng(l * 13), l);
    whole += items.filter(isMythical).length;
    pieces += items.filter(isFragment).length;
    assert.ok(items.filter((id) => isMythical(id) || isFragment(id)).length <= 1);
  }
  assert.ok(whole > 6 && whole < 32, `whole ${whole}`);
  assert.ok(pieces > 65 && pieces < 135, `pieces ${pieces}`);
});

test('the Mythical in season drops more fragments', () => {
  const count = (season) => {
    let n = 0;
    for (let l = 200; l < 2200; l++) n += pickTreasures(7, createRng(l * 7), l, { season }).filter((id) => id === 'dragon-egg-piece').length;
    return n;
  };
  assert.ok(count('dragon-egg') > count(null) * 1.8);
});

test('a Lucky lamp turns an unfound vein into a fragment, once', () => {
  const items = ['gold', 'silver', 'topaz', 'garnet', 'fossil'];
  const v = lightLamp(items, new Set([0, 1]), 60, createRng(3), 'ancient-chest');
  assert.ok(v >= 2);
  assert.equal(items[v], 'ancient-chest-piece');
  assert.equal(lightLamp(items, new Set(), 60, createRng(4)), -1);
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

// Hasan (2026-12-08): every colour on the board must hide exactly one
// treasure, and no two colours may look alike.
test('every colour region hides exactly one treasure, each in its own colour', async () => {
  const { buildLevel } = await import('../src/core/build-level.js');
  const { loadLevel } = await import('../src/core/game.js');
  for (let l = 1; l <= 24; l++) {
    for (const key of [0, 4242]) {
      const g = loadLevel(buildLevel(l, key));
      const regionIds = new Set(g.regions);
      assert.equal(regionIds.size, g.size, `level ${l}: ${g.size} colours`);
      const perRegion = new Map();
      for (const i of g.solution) perRegion.set(g.regions[i], (perRegion.get(g.regions[i]) || 0) + 1);
      for (const r of regionIds) assert.equal(perRegion.get(r), 1, `level ${l} key ${key}: colour ${r} has ${perRegion.get(r) || 0} treasures`);
      assert.equal(g.veinItems.length, g.size);
      assert.equal(new Set(g.veinColours).size, g.size, `level ${l}: two regions share a colour`);
    }
  }
});

test('the region colours stay far apart', async () => {
  const { VEIN_COLOURS } = await import('../src/ui/items.js');
  const lab = (hex) => {
    const f = (c) => (c > 0.04045 ? ((c + 0.055) / 1.055) ** 2.4 : c / 12.92);
    const [r, g, b] = [1, 3, 5].map((i) => f(parseInt(hex.slice(i, i + 2), 16) / 255));
    const t = (v) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116);
    const X = t((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047);
    const Y = t(0.2126 * r + 0.7152 * g + 0.0722 * b);
    const Z = t((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883);
    return [116 * Y - 16, 500 * (X - Y), 200 * (Y - Z)];
  };
  const cols = VEIN_COLOURS.map((c) => [c.name, lab(c.fill)]);
  for (let a = 0; a < cols.length; a++)
    for (let b = a + 1; b < cols.length; b++) {
      const d = Math.hypot(...cols[a][1].map((v, i) => v - cols[b][1][i]));
      assert.ok(d >= 30, `${cols[a][0]} and ${cols[b][0]} look alike (${d.toFixed(1)})`);
    }
});
