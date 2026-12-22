'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v56-mobile-bonus-compact-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v56 script block');

const declarations = [
  /^  function v56Multiplier\(record\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
  /^  function v56YakumanIncome\(records, names\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
].map((pattern) => {
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, `expected one v56 declaration matching ${pattern}`);
  return matches[0];
});

function loadIncome(players = ['A', 'B', 'C', 'D']) {
  // Stub the external app state. Both v56 functions come from the same script block.
  return runInNewContext(declarations.join('\n') + '\nv56YakumanIncome', { state: { players } });
}

test('v56YakumanIncome charges each opponent 2000 for tsumo without a discarder', () => {
  const income = loadIncome();
  assert.deepEqual(income([{ type: 'tsumo', winner: 3 }]), [-2000, -2000, -2000, 6000]);
});

test('v56YakumanIncome transfers ron only between the two seats and prefers multiplier over double', () => {
  const income = loadIncome();
  assert.deepEqual(income([
    { type: 'ron', winner: '0', from: '3', multiplier: '3', double: 2 },
  ]), [9000, 0, 0, -9000]);
});

test('v56YakumanIncome combines double tsumo and default ron using explicit names', () => {
  const income = loadIncome();
  // B collects 4000 each from A and C, then pays C 3000.
  assert.deepEqual(income([
    { type: 'tsumo', winner: 1, double: 2 },
    { winner: 2, from: 1 },
  ], ['A', 'B', 'C']), [-4000, 5000, -1000]);
});

test('v56YakumanIncome falls back to double for zero and clamps negative multipliers to one', () => {
  const income = loadIncome();
  assert.deepEqual(income([
    { winner: 0, from: 1, multiplier: 0, double: 2 },
    { winner: 2, from: 3, multiplier: -1 },
  ]), [6000, -6000, 3000, -3000]);
});

test('v56YakumanIncome returns zero balances for empty or missing records', () => {
  const income = loadIncome();
  for (const records of [[], null, undefined]) {
    assert.deepEqual(income(records), [0, 0, 0, 0]);
  }
});

test('v56YakumanIncome handles no players and a lone tsumo winner', () => {
  const records = [{ type: 'tsumo', winner: 0 }];
  assert.deepEqual(loadIncome()(records, []), []);
  assert.deepEqual(Array.from(loadIncome(null)(records)), []);
  assert.deepEqual(loadIncome()(records, ['A']), [0]);
});

test('v56YakumanIncome ignores invalid seats and self-discard while retaining valid ron', () => {
  const income = loadIncome();
  for (const seat of [-1, 4, 1.5, undefined, 'invalid']) {
    assert.deepEqual(income([
      null,
      { type: 'tsumo', winner: seat },
      { type: 'ron', winner: 0, from: seat },
      { type: 'ron', winner: 1, from: 1 },
      { type: 'ron', winner: 3, from: 2 },
    ]), [0, 0, -3000, 3000], `invalid seat: ${seat}`);
  }
});
