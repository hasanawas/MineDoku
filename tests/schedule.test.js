import { test } from 'node:test';
import assert from 'node:assert/strict';
import { levelInfo, rotationSize, DIFFICULTIES, UNLOCK_AT } from '../src/core/schedule.js';

test('new players only get Soft Soil', () => {
  for (let l = 1; l < UNLOCK_AT[1]; l++) assert.equal(levelInfo(l).difficulty.name, 'Soft Soil');
});

test('each new layer shows up as soon as it unlocks', () => {
  UNLOCK_AT.forEach((at, i) => assert.equal(levelInfo(at).difficulty, DIFFICULTIES[i]));
});

test('once unlocked, easy and hard layers come up mixed together (Soft Soil retires after 30)', () => {
  for (let l = 41; l < 400; l += 40) {
    const names = new Set();
    for (let k = 0; k < 40; k++) names.add(levelInfo(l + k).difficulty.name);
    assert.equal(names.size, 3, `levels ${l}-${l + 39}`);
    assert.ok(!names.has('Soft Soil'));
  }
  assert.equal(rotationSize(1000), 4);
});

test('the deeper you go, the harder the mines get', () => {
  const hardness = (from) => {
    let h = 0;
    for (let l = from; l < from + 100; l++) {
      const i = levelInfo(l);
      h += i.minTier * 10 + i.minHard + i.size;
    }
    return h;
  };
  assert.ok(hardness(60) > hardness(20), `${hardness(20)} -> ${hardness(60)}`);
  assert.ok(hardness(300) > hardness(60), `${hardness(60)} -> ${hardness(300)}`);
});

test('no long streaks: never three of a layer in a row, never two Solid Rock in a row', () => {
  for (let l = 43; l < 600; l++) {
    const [a, b, c] = [l - 2, l - 1, l].map((x) => levelInfo(x).difficulty.name);
    assert.ok(!(a === b && b === c), `levels ${l - 2}-${l}: ${a}`);
    assert.ok(!(b === 'Solid Rock' && c === 'Solid Rock'), `levels ${l - 1}-${l}`);
  }
});

test('levels never run out', () => {
  for (const l of [1, 100, 5000, 123456]) {
    const info = levelInfo(l);
    assert.ok(info.size >= 5 && info.size <= 9);
  }
});

test('harder levels (2026-12-14): bigger boards, more hard steps, boss every 10 levels', async () => {
  const { isBossLevel, tiersAt } = await import('../src/core/schedule.js');
  assert.ok(isBossLevel(20) && isBossLevel(70) && !isBossLevel(10) && !isBossLevel(71));
  assert.equal(levelInfo(70).difficulty.name, 'Solid Rock');
  assert.equal(levelInfo(70).size, 9);
  let nine = 0;
  for (let l = 70; l < 120; l++) if (levelInfo(l).size === 9) nine++;
  assert.ok(nine > 25, `${nine} 9x9 mines in 70-119`);
  assert.ok(levelInfo(90).minHard > levelInfo(35).minHard);
  assert.equal(levelInfo(65).maxTier, 5);
  assert.ok(levelInfo(10).maxTier <= 2, 'early levels stay gentle');
  assert.ok(tiersAt(120, DIFFICULTIES[3]).minHard >= 4);
});
