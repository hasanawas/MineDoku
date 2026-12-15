import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOTS, botLevels, mixBoard } from '../src/core/bots.js';

const monday = new Date(2026, 11, 14);
const at = (days, hours = 0) => monday.getTime() + days * 86400000 + hours * 3600000;

test('bots look like real miners and climb through the week, unevenly', () => {
  assert.ok(BOTS.every((b) => /^Miner\d{5}$/.test(b.name)));
  assert.equal(new Set(BOTS.map((b) => b.name)).size, BOTS.length);
  for (const b of BOTS) {
    let prev = 0;
    for (let h = 0; h <= 7 * 24; h += 3) {
      const n = botLevels(b, monday, at(0, h));
      assert.ok(n >= prev, 'never goes down');
      prev = n;
    }
  }
  assert.equal(botLevels(BOTS[0], monday, at(0, 0)), 0, 'starts at 0 each week');
  const perDay = BOTS.map((b) => [1, 2, 3, 4].map((d) => botLevels(b, monday, at(d)) - botLevels(b, monday, at(d - 1))));
  assert.ok(perDay.some((days) => days.includes(0)), 'some days off');
  assert.ok(perDay.some((days) => new Set(days).size > 2), 'uneven days');
});

test('the board mixes the player in with the bots and always shows the player', () => {
  const me = { name: 'Miner12345', levels: 1, me: true, title: null, crown: false };
  const board = mixBoard([me], monday, at(5));
  assert.ok(board.length <= 11);
  assert.ok(board.some((r) => r.me));
  for (let i = 1; i < board.length; i++) assert.ok(board[i].levels <= board[i - 1].levels);
  const keen = mixBoard([{ ...me, levels: 9999 }], monday, at(5));
  assert.equal(keen[0].me, true);
  assert.equal(keen[0].rank, 1);
});
