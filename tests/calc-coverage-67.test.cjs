'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const script = html.match(/<script id="v63-streak-settlement-script">([\s\S]*?)<\/script>/);
assert.ok(script, 'expected the v63 script block');

const declarations = script[1].match(/^  function v63YakumanIncome\(records, names\)\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm) ?? [];
assert.equal(declarations.length, 1, 'expected one v63YakumanIncome declaration in v63');

// Stub both dependencies outside v63. Fixtures supply already normalized multipliers.
const income = runInNewContext(declarations[0] + '\nv63YakumanIncome', {
  state: { players: ['A', 'B', 'C'] },
  normalizeYakumanMultiplier: (record) => record.multiplier ?? 1,
});

test('v63YakumanIncome collects double tsumo from all three opponents', () => {
  const records = [{ winner: 3, type: 'tsumo', multiplier: 2 }];
  assert.deepEqual(income(records, ['A', 'B', 'C', 'D']), [-4000, -4000, -4000, 12000]);
});

test('v63YakumanIncome accumulates ron and tsumo using state players and numeric strings', () => {
  const records = [
    { winner: '0', type: 'ron', from: '2', multiplier: 2 },
    { winner: 1, type: 'tsumo' },
  ];
  assert.deepEqual(income(records), [4000, 4000, -8000]);
});

test('v63YakumanIncome treats missing and unknown types as ron', () => {
  for (const type of [undefined, 'unknown']) {
    assert.deepEqual(income([{ winner: 2, from: 0, type }]), [-3000, 0, 3000]);
  }
});

test('v63YakumanIncome handles empty records and explicit empty players', () => {
  for (const records of [undefined, null, []]) {
    assert.deepEqual(income(records), [0, 0, 0]);
  }
  assert.deepEqual(income([{ winner: 0, type: 'tsumo' }], []), []);
  assert.deepEqual(income([{ winner: 0, type: 'tsumo' }], ['A']), [0]);
});

test('v63YakumanIncome skips invalid winners, invalid payers and self-payment', () => {
  for (const index of [-1, 3, 1.5, 'invalid', undefined]) {
    assert.deepEqual(income([{ winner: index, type: 'tsumo' }]), [0, 0, 0]);
    assert.deepEqual(income([{ winner: 0, from: index, type: 'ron' }]), [0, 0, 0]);
  }
  assert.deepEqual(income([{ winner: 1, from: 1, type: 'ron' }]), [0, 0, 0]);
});
