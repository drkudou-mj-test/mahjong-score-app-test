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
  /^  function v53RecordMultiplier\(record\) \{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
  /^  function v53YakumanIncome\(records, names\) \{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
].map((pattern) => {
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, 'expected one v53 declaration matching ' + pattern);
  return matches[0];
});

function loadIncome(players) {
  // Stub the external app state used when names are omitted.
  return runInNewContext(declarations.join('\n') + '\nv53YakumanIncome', {
    state: { players },
  });
}

const four = ['A', 'B', 'C', 'D'];

test('v53YakumanIncome charges only the discarder for ron', () => {
  const income = loadIncome(four);
  assert.deepEqual(income([{ type: 'ron', winner: '0', from: '3' }]), [3000, 0, 0, -3000]);
});

test('v53YakumanIncome charges each opponent for tsumo using the explicit roster', () => {
  const income = loadIncome(four);
  const records = [{ type: 'tsumo', winner: 2, double: 2 }];
  assert.deepEqual(income(records, ['A', 'B', 'C']), [-4000, -4000, 8000]);
  assert.deepEqual(income(records, []), []);
  assert.deepEqual(income([{ type: 'tsumo', winner: 0 }], ['A']), [0]);
});

test('v53YakumanIncome accumulates tsumo and ron with multiplier taking priority over double', () => {
  const income = loadIncome(four);
  assert.deepEqual(income([
    { type: 'tsumo', winner: 3 },
    { type: 'ron', winner: 1, from: 3, multiplier: '3', double: 2 },
  ]), [-2000, 7000, -2000, -3000]);
});

test('v53YakumanIncome treats unknown types as ron and clamps negative multipliers to one', () => {
  const income = loadIncome(four);
  assert.deepEqual(income([{ type: 'other', winner: 2, from: 0, multiplier: -2 }]),
    [-3000, 0, 3000, 0]);
});

test('v53YakumanIncome returns zero balances for empty or missing records', () => {
  const income = loadIncome(four);
  for (const records of [[], null, undefined]) {
    assert.deepEqual(income(records), [0, 0, 0, 0]);
  }
  assert.deepEqual(Array.from(loadIncome()([])), []);
});

test('v53YakumanIncome skips invalid winners, invalid discarders and self-payment', () => {
  const income = loadIncome(four);
  for (const index of [-1, 4, 1.5, 'bad', undefined]) {
    assert.deepEqual(income([{ type: 'tsumo', winner: index }]), [0, 0, 0, 0]);
    assert.deepEqual(income([{ type: 'ron', winner: 0, from: index }]), [0, 0, 0, 0]);
  }
  assert.deepEqual(income([{ type: 'ron', winner: 1, from: 1 }]), [0, 0, 0, 0]);
});
