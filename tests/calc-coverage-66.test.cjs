'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const script = html.match(/<script id="v58-landscape-yakuman-history-script">([\s\S]*?)<\/script>/);
assert.ok(script, 'expected the v58 script block');

const matches = script[1].match(/^  function v58YakumanIncome\(records, names\)\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm) ?? [];
assert.equal(matches.length, 1, 'expected one v58YakumanIncome declaration in v58');

const income = runInNewContext(matches[0] + '\nv58YakumanIncome', {
  // Stub the external multiplier normalizer with pre-normalized fixture values.
  normalizeYakumanMultiplier: (record) => record.multiplier ?? 1,
});
const names = ['A', 'B', 'C', 'D'];

test('v58YakumanIncome charges each opponent for a double tsumo', () => {
  const records = [{ type: 'tsumo', winner: 3, multiplier: 2 }];
  assert.deepEqual(Array.from(income(records, names)), [-4000, -4000, -4000, 12000]);
});

test('v58YakumanIncome accumulates tsumo and ron with numeric string seats', () => {
  const records = [
    { type: 'tsumo', winner: 0 },
    { type: 'ron', winner: '1', from: '0', multiplier: 2 },
  ];
  assert.deepEqual(Array.from(income(records, ['A', 'B', 'C'])), [-2000, 4000, -2000]);
});

test('v58YakumanIncome returns zero balances for empty or missing records', () => {
  for (const records of [[], undefined]) {
    assert.deepEqual(Array.from(income(records, names)), [0, 0, 0, 0]);
  }
});

test('v58YakumanIncome handles zero or one player on tsumo', () => {
  const records = [{ type: 'tsumo', winner: 0 }];
  assert.deepEqual(Array.from(income(records)), []);
  assert.deepEqual(Array.from(income(records, [])), []);
  assert.deepEqual(Array.from(income(records, ['A'])), [0]);
});

test('v58YakumanIncome ignores invalid winners', () => {
  for (const winner of [-1, 4, 1.5, 'invalid', undefined]) {
    const records = [{ type: 'ron', winner, from: 0 }];
    assert.deepEqual(Array.from(income(records, names)), [0, 0, 0, 0]);
  }
});

test('v58YakumanIncome credits only the winner for an invalid or identical payer', () => {
  for (const from of [-1, 4, 1.5, undefined, 2]) {
    const records = [{ type: 'ron', winner: 2, from }];
    assert.deepEqual(Array.from(income(records, names)), [0, 0, 3000, 0]);
  }
});
