import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  newPlayer, completeLevel, buy, canAfford, usePowerUp, claimDaily, dailyStatus,
  rewardAdWatched, adsLeft, shouldShowInterstitial, AD_LIMITS, PRICES, STARTER_PACK,
} from '../src/core/economy.js';

test('new players start with a starter pack', () => {
  const p = newPlayer();
  assert.equal(p.compasses, STARTER_PACK.compasses);
  assert.equal(p.maps, STARTER_PACK.maps);
});

test('clearing a level pays gold, moves on, and early levels pay more', () => {
  const p = newPlayer();
  const { reward } = completeLevel(p, { level: 1, time: 30, usedPowerUps: false, items: ['dynamite', 'gold'] });
  assert.ok(reward.gold > 0);
  assert.equal(p.level, 2);
  assert.equal(p.finds.dynamite, 1);
  const late = completeLevel(newPlayer(), { level: 50, time: 30, usedPowerUps: true, items: [] });
  assert.ok(reward.gold > late.reward.gold);
});

test('Solid Rock pays diamonds', () => {
  const p = newPlayer();
  const { reward } = completeLevel(p, { level: 41, time: 30, usedPowerUps: true, items: [] });
  assert.ok(reward.diamonds >= 1);
});

test('buying and using power-ups', () => {
  const p = newPlayer();
  assert.equal(canAfford(p, 'compass'), false);
  p.gold = PRICES.compass.gold;
  assert.ok(buy(p, 'compass'));
  assert.equal(p.gold, 0);
  assert.equal(p.compasses, STARTER_PACK.compasses + 1);
  p.maps = 0;
  assert.equal(usePowerUp(p, 'map'), false);
});

test('daily chest streak continues on consecutive days and resets after a gap', () => {
  const p = newPlayer();
  assert.equal(claimDaily(p, '2026-12-01').day, 1);
  assert.equal(claimDaily(p, '2026-12-01'), null);
  assert.equal(claimDaily(p, '2026-12-02').day, 2);
  assert.equal(dailyStatus(p, '2026-12-05').day, 1);
});

test('rewarded ads are capped per day', () => {
  const p = newPlayer();
  for (let i = 0; i < AD_LIMITS.compassPerDay; i++) assert.ok(rewardAdWatched(p, '2026-12-01', 'compass'));
  assert.ok(!rewardAdWatched(p, '2026-12-01', 'compass'));
  assert.equal(adsLeft(p, '2026-12-02').compass, AD_LIMITS.compassPerDay);
});

test('no interstitial ads for new players', () => {
  const p = newPlayer();
  for (let l = 1; l < 12; l++) assert.equal(shouldShowInterstitial(p, l), false);
  assert.equal(shouldShowInterstitial(p, 12), true);
});

import { blastLoot, lootValue } from '../src/core/economy.js';

test('dynamite blast only collects loot from the 8 boxes around it', () => {
  let found = 0;
  for (let level = 1; level <= 60; level++) {
    const size = 6;
    const dyn = 14; // row 2, column 2
    const loot = blastLoot(level, size, dyn);
    assert.deepEqual(blastLoot(level, size, dyn), loot, 'same every time');
    for (const { cell } of loot) {
      const dr = Math.abs(Math.floor(cell / size) - 2);
      const dc = Math.abs((cell % size) - 2);
      assert.ok(dr <= 1 && dc <= 1 && cell !== dyn);
    }
    found += loot.length;
  }
  assert.ok(found > 0);
  assert.deepEqual(lootValue([{ kind: 'gold' }, { kind: 'gem' }]), { gold: 5, diamonds: 1 });
});

test('corner dynamite only has 3 neighbours', () => {
  for (let level = 1; level <= 30; level++) assert.ok(blastLoot(level, 5, 0).length <= 3);
});

test('blasting through pays gold and gems, generous early and once per level', async () => {
  const { breakthroughBonus, claimBreakthrough } = await import('../src/core/economy.js');
  for (let l = 2; l <= 10; l++) {
    const b = breakthroughBonus(l, 42);
    assert.ok(b.gold >= 10 && b.diamonds === 1, `level ${l} is generous`);
    assert.deepEqual(breakthroughBonus(l, 42), b, 'same every time');
  }
  let laterGems = 0;
  for (let l = 21; l <= 220; l++) laterGems += breakthroughBonus(l, 42).diamonds;
  assert.ok(laterGems < 30, 'gems are rare later');
  const p = newPlayer();
  const first = claimBreakthrough(p, 2);
  assert.ok(first && p.gold === first.gold);
  assert.equal(claimBreakthrough(p, 2), null, 'only once');
});

test('shop: power-ups stack, cosmetics are bought once and equipped', async () => {
  const { buyShopItem, canBuy, equip } = await import('../src/core/economy.js');
  const p = newPlayer();
  p.gold = 500;
  p.diamonds = 10;
  const c = p.compasses;
  assert.ok(buyShopItem(p, 'compass') && p.compasses === c + 1 && p.gold === 460);
  assert.ok(buyShopItem(p, 'heart') && p.spareHearts === 1);
  assert.ok(buyShopItem(p, 'helmet-ember'));
  assert.equal(p.equipped.helmet, 'ember');
  assert.equal(canBuy(p, 'helmet-ember'), false, 'not twice');
  assert.ok(equip(p, 'helmet-classic') && p.equipped.helmet === 'classic');
  assert.equal(buyShopItem(p, 'cart-golden'), false, 'too expensive');
  assert.equal(equip(p, 'cart-golden'), false, 'not owned');
});

test('free gold and diamond ads pay out, ease after level 20, and have daily limits', () => {
  const p = newPlayer();
  const day = '2026-12-01';
  assert.deepEqual(rewardAdWatched(p, day, 'freeGold'), { gold: 100 });
  assert.equal(p.gold, 100);
  assert.deepEqual(rewardAdWatched(p, day, 'freeDiamond'), { diamonds: 1 });
  assert.equal(p.diamonds, 1);
  p.level = 25;
  assert.deepEqual(rewardAdWatched(p, day, 'freeGold'), { gold: 70 });
  for (let i = 2; i < AD_LIMITS.freeGoldPerDay; i++) rewardAdWatched(p, day, 'freeGold');
  assert.equal(adsLeft(p, day).freeGold, 0);
  assert.ok(!rewardAdWatched(p, day, 'freeGold'));
  assert.equal(adsLeft(p, '2026-12-02').freeGold, AD_LIMITS.freeGoldPerDay);
});

test('a Mythical in the mine pays its gold and diamonds once', () => {
  const p = newPlayer();
  p.level = 50;
  const { reward } = completeLevel(p, { level: 50, time: 60, usedPowerUps: true, items: ['gold', 'ancient-chest'] });
  assert.equal(reward.mythical.id, 'ancient-chest');
  assert.ok(reward.gold >= 300 && reward.diamonds >= 5);
  const again = completeLevel(p, { level: 50, time: 60, usedPowerUps: true, items: ['gold', 'ancient-chest'] });
  assert.equal(again.reward.mythical, undefined);
});

test('the daily chest can be doubled by an ad only after it is opened', () => {
  const p = newPlayer();
  const day = '2026-12-01';
  assert.equal(adsLeft(p, day).doubleDaily, 0);
  claimDaily(p, day);
  const before = p.gold;
  assert.ok(rewardAdWatched(p, day, 'doubleDaily'));
  assert.equal(p.gold, before + 20);
  assert.ok(!rewardAdWatched(p, day, 'doubleDaily'));
});
