import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ITEM_BY_ID } from '../src/ui/items.js';
import { TREASURES, MYTHICALS, fragmentId } from '../src/core/treasures.js';

// Every treasure that can be buried in a mine needs a board entry, or digging
// it breaks the board (the level 51 freeze: Mythical fragments had none).
test('every treasure, Mythical and fragment can be drawn on the board', () => {
  const ids = [...TREASURES.map((t) => t.id), ...MYTHICALS.map((m) => m.id), ...MYTHICALS.map((m) => fragmentId(m.id))];
  for (const id of ids) assert.ok(ITEM_BY_ID[id]?.name && ITEM_BY_ID[id]?.icon, `missing board entry for ${id}`);
});
