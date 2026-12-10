'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const script = html.match(/<script id="v63-streak-settlement-script">([\s\S]*?)<\/script>/);
assert.ok(script, 'expected the v63 script block');

const declarations = [
  ['v63StreakRate', /^  function v63StreakRate\(count\)\{[^\r\n]*\}(?=\r?$)/gm],
  ['v63NormalizeStreak', /^  function v63NormalizeStreak\(record\)\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm],
].map(([name, pattern]) => {
  const matches = script[1].match(pattern) ?? [];
  assert.equal(matches.length, 1, 'expected one ' + name + ' declaration in v63');
  return matches[0];
});

// Both functions use only VM built-ins and each other. No external stubs are needed.
const { v63StreakRate, v63NormalizeStreak } = runInNewContext(
  declarations.join('\n') + '\n({ v63StreakRate, v63NormalizeStreak })',
);

test('v63StreakRate changes from 300 to 500 at five wins', () => {
  assert.equal(v63StreakRate(3), 300);
  assert.equal(v63StreakRate(4), 300);
  assert.equal(v63StreakRate(4.99), 300);
  assert.equal(v63StreakRate(5), 500);
  assert.equal(v63StreakRate('6'), 500);
});

test('v63StreakRate uses 300 for empty or nonnumeric counts', () => {
  assert.equal(v63StreakRate(), 300);
  for (const count of [null, '', 0, NaN, 'invalid']) {
    assert.equal(v63StreakRate(count), 300);
  }
});

test('v63NormalizeStreak converts numeric strings and derives the rate from the count', () => {
  // Copy VM-created records to the test realm for strict object comparison.
  assert.deepEqual(structuredClone(v63NormalizeStreak({ winner: '2', count: '4.9', rate: 500 })), {
    winner: 2, count: 4, rate: 300,
  });
  assert.deepEqual(structuredClone(v63NormalizeStreak({ winner: 0, count: '5', rate: 300 })), {
    winner: 0, count: 5, rate: 500,
  });
});

test('v63NormalizeStreak clamps counts below three and defaults empty counts', () => {
  for (const count of [-1, 2.9, 0, '', undefined]) {
    assert.deepEqual(structuredClone(v63NormalizeStreak({ winner: 1, count })), {
      winner: 1, count: 3, rate: 300,
    });
  }
});

test('v63NormalizeStreak handles missing and empty records', () => {
  const expected = { winner: NaN, count: 3, rate: 300 };
  assert.deepEqual(structuredClone(v63NormalizeStreak()), expected);
  assert.deepEqual(structuredClone(v63NormalizeStreak({})), expected);
  assert.deepEqual(structuredClone(v63NormalizeStreak(null)), {
    winner: 0, count: 3, rate: 300,
  });
});

test('v63NormalizeStreak preserves NaN for nonnumeric fields and uses the lower rate', () => {
  assert.deepEqual(structuredClone(v63NormalizeStreak({ winner: 'invalid', count: 'invalid' })), {
    winner: NaN, count: NaN, rate: 300,
  });
});
