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
  /^  function v64StreakRate\(count\)\{[^\r\n]+\}(?=\r?$)/gm,
  /^  function v64NormalizeStreak\(record\)\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
].map((pattern) => {
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, `expected one v64 declaration matching ${pattern}`);
  return matches[0];
});

// Both functions use only VM built-ins, so no external stubs are needed.
const v64NormalizeStreak = runInNewContext(declarations.join('\n') + '\nv64NormalizeStreak');

// Copy VM-created values to the test realm before comparing prototypes.
function normalize(record) {
  return structuredClone(v64NormalizeStreak(record));
}

test('v64NormalizeStreak converts numeric strings and derives the rate', () => {
  assert.deepEqual(normalize({ count: '6', winner: '2', rate: 100 }), {
    count: 6, winner: 2, rate: 500,
  });
});

test('v64NormalizeStreak floors fractional counts at the rate threshold', () => {
  assert.deepEqual(normalize({ count: 4.99, winner: 0 }), { count: 4, winner: 0, rate: 300 });
  assert.deepEqual(normalize({ count: 5, winner: 0 }), { count: 5, winner: 0, rate: 500 });
});

test('v64NormalizeStreak clamps counts below three', () => {
  assert.deepEqual(normalize({ count: -2, winner: 1 }), { count: 3, winner: 1, rate: 300 });
});

test('v64NormalizeStreak defaults empty records and winner fields', () => {
  for (const record of [undefined, null, {}, { count: '', winner: '' }, { count: 0, winner: null }]) {
    assert.deepEqual(normalize(record), { count: 3, winner: null, rate: 300 });
  }
});

test('v64NormalizeStreak returns NaN for nonnumeric fields and uses the lower rate', () => {
  assert.deepEqual(normalize({ count: 'invalid', winner: 'invalid' }), {
    count: NaN, winner: NaN, rate: 300,
  });
});
