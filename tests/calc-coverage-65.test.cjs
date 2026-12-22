'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const script = html.match(/<script id="v55-yakuman-add-script">([\s\S]*?)<\/script>/);
assert.ok(script, 'expected the v55 script block');

const declarations = [
  ['v55RecordMultiplier', /^  function v55RecordMultiplier\(record\) \{\r?\n[\s\S]*?^  \}(?=\r?$)/gm],
  ['v55YakumanIncome', /^  function v55YakumanIncome\(records, names\) \{\r?\n[\s\S]*?^  \}(?=\r?$)/gm],
].map(([name, pattern]) => {
  const matches = script[1].match(pattern) ?? [];
  assert.equal(matches.length, 1, 'expected one ' + name + ' declaration in v55');
  return matches[0];
});

// Stub the external application state used when names is omitted.
const income = runInNewContext(declarations.join('\n') + '\nv55YakumanIncome', {
  state: { players: ['A', 'B', 'C', 'D'] },
});

test('v55YakumanIncome returns zero balances for empty or missing records', () => {
  assert.deepEqual(income([]), [0, 0, 0, 0]);
  assert.deepEqual(income(null), [0, 0, 0, 0]);
  assert.deepEqual(income([{ winner: 0, type: 'tsumo' }], []), []);
});

test('v55YakumanIncome charges each opponent 2000 for tsumo using state.players', () => {
  assert.deepEqual(income([{ winner: 3, type: 'tsumo' }]), [-2000, -2000, -2000, 6000]);
});

test('v55YakumanIncome uses explicit players and the double fallback for tsumo', () => {
  const records = [{ winner: 0, type: 'tsumo', double: 2 }];
  assert.deepEqual(income(records, ['A', 'B', 'C']), [8000, -4000, -4000]);
});

test('v55YakumanIncome charges only the discarder and prefers multiplier over double', () => {
  const records = [{ winner: '0', from: '3', type: 'ron', multiplier: '2', double: 1 }];
  assert.deepEqual(income(records), [6000, 0, 0, -6000]);
});

test('v55YakumanIncome accumulates tsumo and default ron with a minimum multiplier of one', () => {
  const records = [
    { winner: 1, type: 'tsumo' },
    { winner: 2, from: 1, multiplier: -1 },
  ];
  assert.deepEqual(income(records), [-2000, 3000, 1000, -2000]);
});

test('v55YakumanIncome skips invalid seats and self-payment without losing valid records', () => {
  const records = [
    null,
    { winner: -1, type: 'tsumo' },
    { winner: 4, type: 'tsumo' },
    { winner: 1.5, type: 'tsumo' },
    { winner: 0, from: 0 },
    { winner: 1, from: 4 },
    { winner: 2, from: -1 },
    { winner: 3, from: 0.5 },
    { winner: 0 },
    { winner: 1, from: 2, type: 'ron' },
  ];
  assert.deepEqual(income(records), [0, 3000, -3000, 0]);
});
