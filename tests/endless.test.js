import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ITEM_BY_ID } from '../src/ui/items.js';
import { TREASURE_BY_ID, MYTHICALS, pickTreasures, lightLamp, veinColourOf, mythicalOf } from '../src/core/treasures.js';
import { levelInfo } from '../src/core/schedule.js';
import { buildLevel } from '../src/core/build-level.js';
import { loadLevel } from '../src/core/game.js';
import { countSolutions } from '../src/core/solver.js';
import { createRng } from '../src/core/rng.js';

// Levels never end, so whatever a mine can hide at ANY level must be drawable,
// have a name and a vein colour. A missing entry froze level 51 (Mythical fragment).
const usable = (id, where) => {
  assert.ok(ITEM_BY_ID[id]?.name && ITEM_BY_ID[id]?.icon, `${where}: no board entry for ${id}`);
  assert.ok(TREASURE_BY_ID[id]?.name, `${where}: no treasure entry for ${id}`);
  assert.ok(veinColourOf(id) >= 0, `${where}: no vein colour for ${id}`);
  if (mythicalOf(id)) assert.ok(TREASURE_BY_ID[mythicalOf(id)], `${where}: bad Mythical for ${id}`);
};

test('every level 1-3000 only hides treasures the game can show', () => {
  const seasons = [null, ...MYTHICALS.map((m) => m.id)];
  for (let level = 1; level <= 3000; level++) {
    const { size } = levelInfo(level, level * 13);
    assert.ok(size >= 4 && size <= 10, `level ${level}: odd size ${size}`);
    for (let key = 0; key < 6; key++) {
      const rng = createRng((level * 31 + 7 + key) >>> 0);
      const season = seasons[key % seasons.length];
      const items = pickTreasures(size, rng, level, { season });
      assert.equal(items.length, size, `level ${level}: ${items.length} treasures for size ${size}`);
      assert.ok(items.filter((id) => mythicalOf(id)).length <= 1, `level ${level}: two Mythicals`);
      items.forEach((id) => usable(id, `level ${level}`));
      // Lucky lamp can turn a vein into a fragment later in the mine.
      const lamp = [...items];
      if (lightLamp(lamp, new Set([0]), level, rng, season) >= 0) lamp.forEach((id) => usable(id, `level ${level} lamp`));
    }
  }
});

test('far-off levels still build a fair puzzle', () => {
  for (const level of [51, 75, 100, 150, 151, 500, 1000, 9999]) {
    const data = buildLevel(level, 12345);
    const game = loadLevel(data);
    assert.equal(countSolutions({ size: game.size, regions: game.regions }), 1, `level ${level}`);
    game.veinItems.forEach((id) => usable(id, `level ${level}`));
  }
});
