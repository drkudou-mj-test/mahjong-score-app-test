'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const script = html.match(/<script id="v61-yakitori-settlement-script">([\s\S]*?)<\/script>/);
assert.ok(script, 'expected the v61 script block');

const declarations = [
  ['v61ZeroRow', /^  function v61ZeroRow\(names\)\{[^\r\n]*\}(?=\r?$)/gm],
  ['v61SumRows', /^  function v61SumRows\(rows, key, names\)\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm],
  ['v61YakumanIncome', /^  function v61YakumanIncome\(records, names\)\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm],
  ['v61YakumanTotals', /^  function v61YakumanTotals\(\)\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm],
].map(([name, pattern]) => {
  const matches = script[1].match(pattern) ?? [];
  assert.equal(matches.length, 1, 'expected one ' + name + ' declaration in v61');
  return matches[0];
});

function totals(state) {
  // External stubs: fixture state and normalizeYakumanMultiplier for pre-normalized values.
  return runInNewContext(declarations.join('\n') + '\nv61YakumanTotals()', {
    state,
    normalizeYakumanMultiplier: (record) => record.multiplier ?? 1,
  });
}

test('v61YakumanTotals combines tsumo and a double-yakuman ron without adding shugi', () => {
  const result = totals({
    players: ['A', 'B', 'C', 'D'],
    yakumanRecords: [
      { type: 'tsumo', winner: 0 },
      { type: 'ron', winner: 3, from: 1, multiplier: 2 },
    ],
    roundExtras: [{ shugi: [100, -100, 0, 0] }],
  });
  assert.deepEqual(result, [6000, -8000, -2000, 4000]);
});

test('v61YakumanTotals ignores invalid seats without falling back to shugi', () => {
  const result = totals({
    players: ['A', 'B', 'C'],
    yakumanRecords: [
      { type: 'tsumo', winner: -1 },
      { type: 'tsumo', winner: 3 },
      { type: 'ron', winner: 1, from: 1 },
      { type: 'ron', winner: 2, from: 0.5 },
      { type: 'ron', winner: 0, from: 3 },
    ],
    roundExtras: [{ shugi: [100, 0, -100] }],
  });
  assert.deepEqual(result, [0, 0, 0]);
});

test('v61YakumanTotals sums only player shugi columns for empty or non-array records', () => {
  for (const yakumanRecords of [[], { length: 1 }]) {
    const result = totals({
      players: ['A', 'B', 'C'],
      yakumanRecords,
      roundExtras: [
        { shugi: ['300', -100, -200, 999], yakitori: [200, 0, -200] },
        null,
        { shugi: 'invalid' },
        { shugi: [-50, 50] },
      ],
    });
    assert.deepEqual(result, [250, -50, -200]);
  }
});

test('v61YakumanTotals returns one zero per player when both sources are missing', () => {
  assert.deepEqual(totals({ players: ['A', 'B', 'C'] }), [0, 0, 0]);
  assert.deepEqual(totals({ players: [] }), []);
});
