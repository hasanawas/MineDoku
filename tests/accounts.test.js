import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanName, displayName } from '../src/services/auth.js';
import { chooseSave, progressScore } from '../src/services/progress.js';

test('player names are tidied', () => {
  assert.equal(cleanName('  Hasan   N  '), 'Hasan N');
  assert.equal(cleanName('<b>x</b>'), 'bx/b');
  assert.equal(cleanName('x'.repeat(30)).length, 20);
  assert.equal(cleanName(''), '');
});

test('the game shows the name, else the username', () => {
  assert.equal(displayName({ username: 'Miner01234', name: '' }), 'Miner01234');
  assert.equal(displayName({ username: 'Miner01234', name: 'Hasan' }), 'Hasan');
});

test('the right save wins', () => {
  const a = { level: 5, savedAt: 100 };
  const b = { level: 3, savedAt: 200 };
  assert.equal(chooseSave({ local: a, remote: b }), b, 'same account: newest save');
  assert.equal(chooseSave({ local: null, remote: b, guest: a }), a, 'guest got further');
  assert.equal(chooseSave({ local: null, remote: a, guest: b }), a, 'account got further');
  assert.equal(chooseSave({ local: null, remote: null, guest: b }), b, 'new account takes the guest progress');
  assert.equal(chooseSave({}), null);
  assert.ok(progressScore({ level: 2 }) > progressScore({ level: 1, gold: 99999, diamonds: 999 }));
});
