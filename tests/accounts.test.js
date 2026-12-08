import { test } from 'node:test';
import assert from 'node:assert/strict';
import { suggestUsername, validUsername, withDigits } from '../src/services/auth.js';
import { chooseSave, progressScore } from '../src/services/progress.js';

test('username suggestion comes from the email', () => {
  assert.equal(suggestUsername('hasan.n@gmail.com'), 'hasan_n');
  assert.equal(suggestUsername('Big-Digger+games@x.io'), 'big_digger_g');
  assert.equal(suggestUsername('jo@x.io'), 'miner_jo');
  assert.equal(suggestUsername('..@x.io'), 'miner');
  for (const e of ['hasan.n@gmail.com', 'a@b.c', 'ÄÖÜ@x.de', 'very.long.name.indeed.yes@x.com']) assert.ok(validUsername(suggestUsername(e)), e);
});

test('taken names get three digits and stay valid', () => {
  const name = withDigits('hasan_n', () => 0.5);
  assert.equal(name, 'hasan_n550');
  assert.ok(validUsername(withDigits('abcdefghijklmnop')));
});

test('username rules', () => {
  assert.ok(validUsername('Miner_42'));
  assert.ok(!validUsername('ab'));
  assert.ok(!validUsername('has an'));
  assert.ok(!validUsername('x'.repeat(17)));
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
