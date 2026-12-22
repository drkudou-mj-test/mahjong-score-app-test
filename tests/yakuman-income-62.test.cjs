'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v62-yakitori-record-stats-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v62 script block');

const matches = block.match(/^  function v62YakumanIncome\(records, names\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm) ?? [];
assert.equal(matches.length, 1, 'expected one v62YakumanIncome declaration in v62');
const v62YakumanIncome = runInNewContext(matches[0] + '\nv62YakumanIncome', {
  // External dependency stub: fixtures supply already normalized multipliers.
  normalizeYakumanMultiplier: (record) => record?.multiplier ?? 1,
});

const names = ['A', 'B', 'C', 'D'];

test('v62YakumanIncome collects 2000 from each opponent on tsumo', () => {
  const records = [{ type: 'tsumo', winner: 0 }];
  assert.deepEqual(v62YakumanIncome(records, names), [6000, -2000, -2000, -2000]);
  assert.deepEqual(v62YakumanIncome(records, ['A', 'B', 'C']), [4000, -2000, -2000]);
  assert.deepEqual(v62YakumanIncome(records, ['A']), [0]);
});

test('v62YakumanIncome charges only the discarder for a double yakuman by ron with string indices', () => {
  const records = [{ type: 'ron', winner: '3', from: '0', multiplier: 2 }];
  assert.deepEqual(v62YakumanIncome(records, names), [-6000, 0, 0, 6000]);
});

test('v62YakumanIncome combines a double yakuman by tsumo and a record without a type as ron', () => {
  const records = [
    { type: 'tsumo', winner: 1, multiplier: 2 },
    { winner: 2, from: 1 },
  ];
  assert.deepEqual(v62YakumanIncome(records, names), [-4000, 9000, -1000, -4000]);
});

test('v62YakumanIncome returns one zero per player for empty or missing records', () => {
  for (const records of [[], null, undefined]) {
    assert.deepEqual(v62YakumanIncome(records, names), [0, 0, 0, 0]);
  }
});

test('v62YakumanIncome returns an empty array for empty or missing names', () => {
  for (const players of [[], null, undefined]) {
    assert.deepEqual(Array.from(v62YakumanIncome([{ type: 'tsumo', winner: 0 }], players)), []);
  }
});

test('v62YakumanIncome skips invalid indices and self-payment before a valid ron', () => {
  const valid = { type: 'ron', winner: 0, from: 3 };
  for (const index of [-1, 4, 1.5, 'invalid', undefined]) {
    const records = [
      { type: 'tsumo', winner: index },
      { type: 'ron', winner: 2, from: index },
      valid,
    ];
    assert.deepEqual(v62YakumanIncome(records, names), [3000, 0, 0, -3000]);
  }
  assert.deepEqual(v62YakumanIncome([null, {}, { winner: 1, from: 1 }, valid], names), [3000, 0, 0, -3000]);
});
