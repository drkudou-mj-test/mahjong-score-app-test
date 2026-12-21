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
  'v56Multiplier', 'v56YakumanIncome', 'v56SumRoundExtras', 'v56YakumanMoney',
].map((name) => {
  const pattern = new RegExp('^  function ' + name + '\\([^)]*\\)\\{\\r?\\n[\\s\\S]*?^  \\}(?=\\r?$)', 'gm');
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, 'expected one ' + name + ' declaration in v56');
  return matches[0];
});

function calculate(state) {
  // The only external dependency is the global state, stubbed by each test.
  return Array.from(runInNewContext(declarations.join('\n') + '\nv56YakumanMoney()', { state }));
}

test('v56YakumanMoney combines tsumo and double ron instead of adding round extras', () => {
  const result = calculate({
    players: ['A', 'B', 'C', 'D'],
    yakumanRecords: [
      { winner: 0, type: 'tsumo' },
      { winner: 3, type: 'ron', from: 1, multiplier: 2 },
    ],
    roundExtras: [{ shugi: [100, -100, 0, 0] }],
  });
  // A collects 2000 from each opponent, then B pays D 6000.
  assert.deepEqual(result, [6000, -8000, -2000, 4000]);
});

test('v56YakumanMoney applies the minimum multiplier and supports legacy double', () => {
  assert.deepEqual(calculate({
    players: ['A', 'B', 'C'],
    yakumanRecords: [
      { winner: 2, type: 'tsumo', double: 2 },
      { winner: 0, type: 'ron', from: 2, multiplier: -1 },
    ],
  }), [-1000, -4000, 5000]);
});

test('v56YakumanMoney ignores invalid seats without falling back to shugi', () => {
  assert.deepEqual(calculate({
    players: ['A', 'B', 'C'],
    yakumanRecords: [
      { winner: 3, type: 'tsumo' },
      { winner: -1, type: 'tsumo' },
      { winner: 1, from: 1 },
      { winner: 0, from: 1.5 },
      null,
    ],
    roundExtras: [{ shugi: [500, 0, -500] }],
  }), [0, 0, 0]);
});

test('v56YakumanMoney sums shugi by seat for empty or malformed records', () => {
  for (const yakumanRecords of [[], null, { winner: 0, type: 'tsumo' }]) {
    assert.deepEqual(calculate({
      players: ['A', 'B', 'C'],
      yakumanRecords,
      roundExtras: [
        { shugi: ['500', -200, -300, 999] },
        null,
        { shugi: 'invalid' },
        { shugi: [-100, 100] },
      ],
    }), [400, -100, -300]);
  }
});

test('v56YakumanMoney returns one zero per player when no data exists', () => {
  assert.deepEqual(calculate({ players: ['A', 'B', 'C'] }), [0, 0, 0]);
  assert.deepEqual(calculate({ players: [] }), []);
});
