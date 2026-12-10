'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v64-ux-confirm-bonus-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v64 script block');

const declarations = [
  /^  function v64StreakRate\(count\)\s*\{[^\r\n]*\}(?=\r?$)/gm,
  /^  function v64Ranks\(scores\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
].map((pattern) => {
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, `expected one v64 declaration matching ${pattern}`);
  return matches[0];
});

// Both functions use only JavaScript built-ins, so no external stubs are needed.
const { v64StreakRate, v64Ranks } = runInNewContext(
  declarations.join('\n') + '\n({ v64StreakRate, v64Ranks })',
);

test('v64StreakRate changes from 300 to 500 at five wins', () => {
  assert.equal(v64StreakRate(3), 300);
  assert.equal(v64StreakRate(4), 300);
  assert.equal(v64StreakRate(4.99), 300);
  assert.equal(v64StreakRate(5), 500);
  assert.equal(v64StreakRate(6), 500);
});

test('v64StreakRate accepts numeric strings and uses 300 for missing or invalid counts', () => {
  assert.equal(v64StreakRate('5'), 500);
  assert.equal(v64StreakRate(), 300);
  assert.equal(v64StreakRate(''), 300);
  assert.equal(v64StreakRate('invalid'), 300);
});

test('v64Ranks assigns descending numeric ranks in the original seat order', () => {
  const scores = ['9', -10, '100', 0];
  // Array.from copies the VM result into the test realm for strict comparison.
  assert.deepEqual(Array.from(v64Ranks(scores)), [2, 4, 1, 3]);
  assert.deepEqual(scores, ['9', -10, '100', 0]);
});

test('v64Ranks gives tied scores consecutive ranks in seat order', () => {
  assert.deepEqual(Array.from(v64Ranks([20, 40, '40', 20])), [3, 1, 2, 4]);
});

test('v64Ranks treats null and empty score entries as zero', () => {
  assert.deepEqual(Array.from(v64Ranks([-5, null, 10, ''])), [4, 2, 1, 3]);
});

test('v64Ranks handles empty and single-seat score lists', () => {
  assert.deepEqual(Array.from(v64Ranks([])), []);
  assert.deepEqual(Array.from(v64Ranks()), []);
  assert.deepEqual(Array.from(v64Ranks([-5])), [1]);
});

test('v64Ranks rejects a truthy non-array score list without a map method', () => {
  assert.throws(() => v64Ranks('invalid'), { name: 'TypeError' });
});
