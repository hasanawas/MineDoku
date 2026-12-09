import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newPlayer } from '../src/core/economy.js';
import { adopt, feed, goldBonus, stageOf, sleepy, PET, seedsFor, warns, collectEgg, eggReady, adFeedsLeft } from '../src/core/pet.js';

const p = (level = 30) => ({ ...newPlayer(), level });

test('the canary is adopted from level 3 and starts as a chick', () => {
  assert.equal(adopt(p(2), '2026-12-09'), null);
  const s = p();
  adopt(s, '2026-12-09');
  assert.equal(stageOf(s.pet.level).id, 'chick');
  assert.equal(goldBonus(s, '2026-12-09'), 0.01);
});

test('feeding levels it up through every look, with a daily ad limit', () => {
  const s = p();
  adopt(s, '2026-12-09');
  let day = 0;
  const seen = new Set(['chick']);
  while (s.pet.level < PET.maxLevel) {
    const d = `2026-12-${String(10 + (day % 18)).padStart(2, '0')}`;
    s.pet.adDay = null;
    while (adFeedsLeft(s, d) > 0 && s.pet.level < PET.maxLevel) {
      const r = feed(s, d, { by: 'ad' });
      if (r?.stage) seen.add(r.stage.id);
    }
    assert.equal(feed(s, d, { by: 'ad' }), null);
    day++;
  }
  assert.deepEqual([...seen], ['chick', 'canary', 'lantern', 'golden', 'crystal']);
  assert.equal(goldBonus(s, s.pet.fedDay), 0.25);
  assert.ok(warns(s));
});

test('gold feeding costs gold once a day', () => {
  const s = p();
  adopt(s, '2026-12-09');
  assert.equal(feed(s, '2026-12-09', { by: 'gold' }), null, 'not enough gold');
  s.gold = 1000;
  assert.ok(feed(s, '2026-12-09', { by: 'gold' }));
  assert.equal(s.gold, 1000 - PET.goldFeed.gold);
  assert.equal(feed(s, '2026-12-09', { by: 'gold' }), null);
  assert.equal(seedsFor(1), 2);
});

test('a hungry canary gets sleepy and its bonus halves', () => {
  const s = p();
  adopt(s, '2026-12-09');
  s.pet.level = 10;
  assert.equal(sleepy(s, '2026-12-10'), false);
  assert.equal(sleepy(s, '2026-12-11'), true);
  assert.equal(goldBonus(s, '2026-12-11'), 0.05);
});

test('golden canaries lay an egg once a day', () => {
  const s = p();
  adopt(s, '2026-12-09');
  assert.equal(eggReady(s, '2026-12-09'), false);
  s.pet.level = 15;
  assert.ok(collectEgg(s, '2026-12-09'));
  assert.equal(collectEgg(s, '2026-12-09'), null);
});
