import { UNLOCK_AT } from '../src/core/schedule.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  newPlayer, completeLevel, buy, canAfford, usePowerUp, claimDaily, dailyStatus,
  rewardAdWatched, adsLeft, shouldShowInterstitial, AD_LIMITS, PRICES, STARTER_PACK,
  collectMythical, starsFor, claimSets,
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
  const late = completeLevel(newPlayer(), { level: 25, time: 30, usedPowerUps: true, items: [] });
  assert.ok(reward.gold > late.reward.gold);
});

test('Solid Rock pays diamonds', () => {
  const p = newPlayer();
  const { reward } = completeLevel(p, { level: UNLOCK_AT[3], time: 30, usedPowerUps: true, items: [] });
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

test('no forced ads: the between-level ad never plays (Hasan 2026-12-12)', () => {
  const p = newPlayer();
  const now = 10 * 60 * 1000;
  for (let l = 1; l < 200; l++) assert.equal(shouldShowInterstitial(p, l, now), false);
});

test('weekend Gold Rush pays 1.5x gold', () => {
  const a = completeLevel(newPlayer(), { level: 1, time: 30, usedPowerUps: true, items: [] }).reward.gold;
  const b = completeLevel(newPlayer(), { level: 1, time: 30, usedPowerUps: true, items: [], rush: 1.5 }).reward.gold;
  assert.equal(b, Math.round(a * 1.5));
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
  p.gold = 1000;
  p.diamonds = 10;
  const c = p.compasses;
  p.gold = 2000;
  assert.ok(buyShopItem(p, 'compass') && p.compasses === c + 1 && p.gold === 1850);
  assert.ok(buyShopItem(p, 'heart') && p.spareHearts === 1);
  assert.ok(buyShopItem(p, 'helmet-ember'));
  assert.equal(p.equipped.helmet, 'ember');
  assert.equal(canBuy(p, 'helmet-ember'), false, 'not twice');
  assert.ok(equip(p, 'helmet-classic') && p.equipped.helmet === 'classic');
  assert.equal(buyShopItem(p, 'cart-golden'), false, 'too expensive');
  assert.equal(equip(p, 'cart-golden'), false, 'not owned');
});

test('free gold and diamond ads pay out, ease after level 20, and are once a day', () => {
  const p = newPlayer();
  const day = '2026-12-01';
  assert.deepEqual(rewardAdWatched(p, day, 'freeGold'), { gold: 150 });
  assert.equal(p.gold, 150);
  assert.deepEqual(rewardAdWatched(p, day, 'freeDiamond'), { diamonds: 2 });
  assert.equal(p.diamonds, 2);
  assert.equal(adsLeft(p, day).freeGold, 0);
  assert.ok(!rewardAdWatched(p, day, 'freeGold'), 'once a day');
  assert.ok(!rewardAdWatched(p, day, 'freeDiamond'), 'once a day');
  p.level = 25;
  assert.deepEqual(rewardAdWatched(p, '2026-12-02', 'freeGold'), { gold: 120 });
  for (const k of ['freeGoldPerDay', 'freeDiamondPerDay', 'compassPerDay', 'doubleDailyPerDay', 'luckyLampPerDay']) assert.equal(AD_LIMITS[k], 1);
});

test("Miner's Chest: every 5th ad watched opens a big chest", async () => {
  const { noteAdForChest, MINER_CHEST } = await import('../src/core/economy.js');
  const p = newPlayer();
  for (let i = 1; i < MINER_CHEST.every; i++) assert.equal(noteAdForChest(p, 0.9), null);
  const pay = noteAdForChest(p, 0.9);
  assert.ok(pay && pay.gold >= 200 && pay.diamonds >= 3);
  assert.equal(p.gold, MINER_CHEST.pay.gold);
  assert.equal(p.adChest, 0);
  // From level 50 the chest can hold a Mythical fragment.
  p.level = 60;
  for (let i = 1; i < MINER_CHEST.every; i++) noteAdForChest(p, 0.01);
  assert.ok(noteAdForChest(p, 0.01).found);
});

test('Mythical rounds never end: finishing a round pays a bonus and starts the next', async () => {
  const { roundProgress, mythRound } = await import('../src/core/economy.js');
  const p = newPlayer();
  p.level = 60;
  assert.deepEqual(roundProgress(p), { round: 1, done: 0, need: 1 });
  const first = completeLevel(p, { level: 60, time: 60, usedPowerUps: true, items: ['gold', 'ancient-chest'] }).reward;
  assert.equal(first.found.roundDone, 1);
  assert.equal(mythRound(p), 2);
  const second = completeLevel(p, { level: 61, time: 60, usedPowerUps: true, items: ['gold', 'ancient-chest'] }).reward;
  assert.equal(second.found.roundDone, 2);
  assert.ok(second.found.roundPay.gold > first.found.roundPay.gold, 'each round pays more');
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

test('five fragments complete a Mythical, and stars raise its payout', () => {
  const p = newPlayer();
  for (let i = 0; i < 4; i++) {
    const got = collectMythical(p, ['gold', 'dragon-egg-piece']);
    assert.equal(got.completed, false);
    assert.equal(got.frags, i + 1);
    assert.deepEqual(got.pay, { gold: 25, diamonds: 0 });
  }
  const fifth = collectMythical(p, ['dragon-egg-piece']);
  assert.ok(fifth.completed && fifth.firstTime);
  assert.equal(fifth.frags, 0);
  assert.deepEqual(fifth.pay, { gold: 525, diamonds: 10 }); // 25 for the piece + 500 base
  assert.equal(fifth.stars, 1);
  // With a Bronze star the next whole one pays 25% more.
  const whole = collectMythical(p, ['dragon-egg']);
  assert.deepEqual(whole.pay, { gold: 625, diamonds: 13 });
  assert.equal(whole.firstTime, false);
  collectMythical(p, ['dragon-egg']);
  assert.equal(starsFor(p.mythicals['dragon-egg'].found), 2);
});

test('finding every treasure pays the collection set once, with the Gemstone helmet', () => {
  const p = newPlayer();
  for (const id of ['silver', 'gold', 'garnet', 'topaz', 'fossil', 'platinum', 'emerald', 'sapphire', 'ruby']) p.finds[id] = 1;
  assert.equal(claimSets(p).length, 0);
  p.finds.diamond = 1;
  const gold = p.gold;
  const got = claimSets(p);
  assert.equal(got[0].id, 'gems');
  assert.equal(p.gold, gold + 1000);
  assert.ok(p.owned['helmet-gemstone']);
  assert.equal(claimSets(p).length, 0);
});
