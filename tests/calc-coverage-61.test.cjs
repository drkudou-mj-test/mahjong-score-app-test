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
  ['v63ZeroRow', /^  function v63ZeroRow\(names\)\{[^\r\n]*\}(?=\r?$)/gm],
  ['v63SumRows', /^  function v63SumRows\(rows, key, names\)\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm],
  ['v63YakumanIncome', /^  function v63YakumanIncome\(records, names\)\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm],
  ['v63YakumanTotals', /^  function v63YakumanTotals\(\)\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm],
].map(([name, pattern]) => {
  const matches = script[1].match(pattern) ?? [];
  assert.equal(matches.length, 1, 'expected one ' + name + ' declaration in v63');
  return matches[0];
});

function runTotals(state) {
  // Stub the external app state and multiplier normalizer with pre-normalized test data.
  return Array.from(runInNewContext(declarations.join('\n') + '\nv63YakumanTotals()', {
    state,
    normalizeYakumanMultiplier: (record) => record.multiplier ?? 1,
  }));
}

const players = ['A', 'B', 'C', 'D'];

test('v63YakumanTotals prioritizes records and combines tsumo with double ron', () => {
  const yakumanRecords = [
    { type: 'tsumo', winner: 0 },
    { type: 'ron', winner: 3, from: 1, multiplier: 2 },
  ];
  const roundExtras = [{ shugi: [100, -100, 0, 0] }];
  // A collects 2000 from each opponent. B also pays D 6000.
  assert.deepEqual(runTotals({ players, yakumanRecords, roundExtras }), [6000, -8000, -2000, 4000]);
});

test('v63YakumanTotals ignores invalid records without falling back to shugi', () => {
  const yakumanRecords = [
    { type: 'tsumo', winner: 4 },
    { type: 'tsumo', winner: 1.5 },
    { type: 'ron', winner: 2, from: 2 },
    { type: 'ron', winner: 0, from: -1 },
  ];
  const roundExtras = [{ shugi: [100, -100, 0, 0] }];
  assert.deepEqual(runTotals({ players, yakumanRecords, roundExtras }), [0, 0, 0, 0]);
});

test('v63YakumanTotals sums only shugi for empty or non-array records', () => {
  const roundExtras = [
    { shugi: ['300', -300], yakitori: [10, -10] },
    null,
    { shugi: 'invalid' },
    { shugi: [-100, 0, 50, 50, 999] },
  ];
  for (const yakumanRecords of [[], { length: 1 }]) {
    assert.deepEqual(runTotals({ players, yakumanRecords, roundExtras }), [200, -300, 50, 50]);
  }
});

test('v63YakumanTotals returns one zero per player when no data is available', () => {
  assert.deepEqual(runTotals({ players }), [0, 0, 0, 0]);
  assert.deepEqual(runTotals({}), []);
  assert.deepEqual(runTotals({ yakumanRecords: [{ type: 'tsumo', winner: 0 }] }), []);
});
