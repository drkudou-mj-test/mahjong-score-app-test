'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v56-mobile-bonus-compact-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v56 script block');

const matches = block.match(/^  function v56SumRoundExtras\(key\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm) ?? [];
assert.equal(matches.length, 1, 'expected one v56SumRoundExtras declaration in v56');

function loadSumRoundExtras(state) {
  // Each test supplies a stub for the only external dependency, the app's state.
  return runInNewContext(matches[0] + '\nv56SumRoundExtras', { state });
}

test('v56SumRoundExtras sums each player across rounds for the requested key only', () => {
  const sum = loadSumRoundExtras({
    players: ['A', 'B', 'C'],
    roundExtras: [
      { shugi: [5, -2, -3], other: [1, 0, -1] },
      { shugi: ['-2', '2.5', -0.5], other: [0, -4, 4] },
    ],
  });
  assert.deepEqual(sum('shugi'), [3, 0.5, -3.5]);
  assert.deepEqual(sum('other'), [1, -4, 3]);
  assert.deepEqual(sum('missing'), [0, 0, 0]);
});

test('v56SumRoundExtras returns one zero per player without rounds', () => {
  for (const roundExtras of [undefined, null, []]) {
    const sum = loadSumRoundExtras({ players: ['A', 'B'], roundExtras });
    assert.deepEqual(sum('shugi'), [0, 0]);
  }
});

test('v56SumRoundExtras returns an empty array without players', () => {
  for (const players of [undefined, null, []]) {
    const sum = loadSumRoundExtras({ players, roundExtras: [{ shugi: [5] }] });
    const result = sum('shugi');
    assert.ok(Array.isArray(result));
    assert.equal(result.length, 0);
  }
});

test('v56SumRoundExtras treats missing entries as zero and ignores surplus entries', () => {
  const sum = loadSumRoundExtras({
    players: ['A', 'B', 'C'],
    roundExtras: [{ shugi: [4] }, { shugi: [null, '', -2, 99] }],
  });
  assert.deepEqual(sum('shugi'), [4, 0, -2]);
});

test('v56SumRoundExtras skips null rounds and non-array values', () => {
  const sum = loadSumRoundExtras({
    players: ['A', 'B'],
    roundExtras: [null, {}, { shugi: '12' }, { shugi: { 0: 9 } }, { shugi: [-1, 1] }],
  });
  assert.deepEqual(sum('shugi'), [-1, 1]);
});

test('v56SumRoundExtras propagates a nonnumeric string as NaN only for its player', () => {
  const sum = loadSumRoundExtras({
    players: ['A', 'B'],
    roundExtras: [{ shugi: ['invalid', 3] }, { shugi: [2, -1] }],
  });
  assert.deepEqual(sum('shugi'), [NaN, 2]);
});
