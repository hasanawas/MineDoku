import { test } from 'node:test';
import assert from 'node:assert/strict';
import { levelInfo, rotationSize, DIFFICULTIES, UNLOCK_AT } from '../src/core/schedule.js';

test('new players only get Soft Soil', () => {
  for (let l = 1; l < UNLOCK_AT[1]; l++) assert.equal(levelInfo(l).difficulty.name, 'Soft Soil');
});

test('each new layer shows up as soon as it unlocks', () => {
  UNLOCK_AT.forEach((at, i) => assert.equal(levelInfo(at).difficulty, DIFFICULTIES[i]));
});

test('difficulties take turns (round robin) once unlocked', () => {
  for (let l = 41; l < 41 + 40; l += 4) {
    const names = [0, 1, 2, 3].map((k) => levelInfo(l + k).difficulty.name);
    assert.equal(new Set(names).size, 4, `levels ${l}-${l + 3}: ${names}`);
  }
  assert.equal(rotationSize(1000), 4);
});

test('levels never run out', () => {
  for (const l of [1, 100, 5000, 123456]) {
    const info = levelInfo(l);
    assert.ok(info.size >= 5 && info.size <= 8);
  }
});
