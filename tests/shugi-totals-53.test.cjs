'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v53-detail-income-yakuman-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v53 script block');

const declarations = [
  'v53ZeroRow', 'v53SumRows', 'v53RecordMultiplier', 'v53YakumanIncome', 'v53ShugiTotals',
].map((name) => {
  const pattern = new RegExp('^  function ' + name + '\\([^)]*\\) \\{\\r?\\n[\\s\\S]*?^  \\}(?=\\r?$)', 'gm');
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, 'expected one ' + name + ' declaration in v53');
  return matches[0];
});

function loadShugiTotals(state) {
  // Each test supplies a stub for the external application state.
  return runInNewContext(declarations.join('\n') + '\nv53ShugiTotals', { state });
}

const players = ['A', 'B', 'C', 'D'];
const roundExtras = [{ shugi: [100, -100, 0, 0] }];

test('v53ShugiTotals prioritizes yakuman records over round bonuses', () => {
  const totals = loadShugiTotals({
    players, roundExtras,
    yakumanRecords: [
      { type: 'tsumo', winner: 0 },
      { type: 'ron', winner: 1, from: 3, multiplier: 2 },
    ],
  });
  // A receives 2,000 from each opponent, then D pays B 6,000.
  assert.deepEqual(totals(), [6000, 4000, -2000, -8000]);
});

test('v53ShugiTotals uses the supplied player count for tsumo payments', () => {
  const totals = loadShugiTotals({
    players, yakumanRecords: [{ type: 'tsumo', winner: 2, double: 2 }],
  });
  assert.deepEqual(totals(['A', 'B', 'C']), [-4000, -4000, 8000]);
  assert.deepEqual(totals([]), []);
});

test('v53ShugiTotals skips invalid records without falling back to round bonuses', () => {
  const totals = loadShugiTotals({
    players, roundExtras,
    yakumanRecords: [
      { type: 'tsumo', winner: 4 },
      { type: 'ron', winner: 1, from: 1 },
      { type: 'ron', winner: 0, from: -1 },
    ],
  });
  assert.deepEqual(totals(), [0, 0, 0, 0]);
});

test('v53ShugiTotals sums only shugi columns when records are empty or not an array', () => {
  for (const yakumanRecords of [[], undefined, { length: 1 }]) {
    const totals = loadShugiTotals({
      players, yakumanRecords,
      roundExtras: [
        ...roundExtras, null, { shugi: 'invalid' },
        { shugi: ['-40', 10, 30], yakitori: [5, -5, 0, 0] },
      ],
    });
    assert.deepEqual(totals(), [60, -90, 30, 0]);
    assert.deepEqual(totals(['A', 'B']), [60, -90]);
  }
});

test('v53ShugiTotals returns one zero per player when no bonuses exist', () => {
  assert.deepEqual(loadShugiTotals({ players })(), [0, 0, 0, 0]);
  // Without players, the fallback array originates in the VM realm.
  assert.deepEqual(Array.from(loadShugiTotals({ roundExtras: [] })()), []);
});
