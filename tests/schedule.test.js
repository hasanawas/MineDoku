import { test } from 'node:test';
import assert from 'node:assert/strict';
import { levelInfo, rotationSize, DIFFICULTIES, UNLOCK_AT } from '../src/core/schedule.js';

test('new players only get Soft Soil', () => {
  for (let l = 1; l < UNLOCK_AT[1]; l++) assert.equal(levelInfo(l).difficulty.name, 'Soft Soil');
});

test('each new layer shows up as soon as it unlocks', () => {
  UNLOCK_AT.forEach((at, i) => assert.equal(levelInfo(at).difficulty, DIFFICULTIES[i]));
});

test('once unlocked, easy and hard layers come up mixed together', () => {
  for (let l = 41; l < 400; l += 40) {
    const names = new Set();
    for (let k = 0; k < 40; k++) names.add(levelInfo(l + k).difficulty.name);
    assert.equal(names.size, 4, `levels ${l}-${l + 39}`);
  }
  assert.equal(rotationSize(1000), 4);
});

test('the hard layers come up more often the deeper you go', () => {
  const hardShare = (from) => {
    let hard = 0;
    for (let l = from; l < from + 100; l++) if (DIFFICULTIES.indexOf(levelInfo(l).difficulty) >= 2) hard++;
    return hard;
  };
  assert.ok(hardShare(300) > hardShare(42), `${hardShare(42)} -> ${hardShare(300)}`);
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
    assert.ok(info.size >= 5 && info.size <= 8);
  }
});
