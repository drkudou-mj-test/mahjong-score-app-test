'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v59-filter-implemented-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v59 script block');

const declarations = block.match(/^  function v59YakumanIncome\(records, names\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm) ?? [];
assert.equal(declarations.length, 1, 'expected one v59YakumanIncome declaration in v59');

function loadIncome(players) {
  // Stub external state and normalizeYakumanMultiplier with already normalized test multipliers.
  return runInNewContext(declarations[0] + '\nv59YakumanIncome', {
    state: { players },
    normalizeYakumanMultiplier: (record) => record?.multiplier ?? 1,
  });
}

const four = ['A', 'B', 'C', 'D'];

test('v59YakumanIncome pays a double tsumo from all three opponents using explicit names', () => {
  const income = loadIncome(['A', 'B', 'C']);
  assert.deepEqual(income([{ winner: '3', type: 'tsumo', multiplier: 2 }], four),
    [-4000, -4000, -4000, 12000]);
});

test('v59YakumanIncome charges only the discarder for ron and defaults unknown types to ron', () => {
  const income = loadIncome(four);
  for (const type of ['ron', undefined, 'unknown']) {
    assert.deepEqual(income([{ winner: '0', from: '3', type, multiplier: 2 }]),
      [6000, 0, 0, -6000]);
  }
});

test('v59YakumanIncome accumulates tsumo and ron across three state players', () => {
  const income = loadIncome(['A', 'B', 'C']);
  assert.deepEqual(income([
    { winner: 1, type: 'tsumo' },
    { winner: 2, type: 'ron', from: 1 },
  ]), [-2000, 1000, 1000]);
});

test('v59YakumanIncome returns zeros for missing or empty records', () => {
  const income = loadIncome(four);
  for (const records of [undefined, null, []]) {
    assert.deepEqual(income(records), [0, 0, 0, 0]);
  }
});

test('v59YakumanIncome respects empty and single-player lists', () => {
  const records = [{ winner: 0, type: 'tsumo' }];
  assert.deepEqual(loadIncome(four)(records, []), []);
  assert.deepEqual(Array.from(loadIncome()(records)), []);
  assert.deepEqual(loadIncome(four)(records, ['A']), [0]);
});

test('v59YakumanIncome skips invalid seats and self-payment without losing later records', () => {
  const income = loadIncome(four);
  const valid = { winner: 2, type: 'ron', from: 0 };
  for (const seat of [-1, 4, 1.5, 'bad', undefined]) {
    assert.deepEqual(income([{ winner: seat, type: 'tsumo' }, valid]), [-3000, 0, 3000, 0]);
    assert.deepEqual(income([{ winner: 1, type: 'ron', from: seat }, valid]), [-3000, 0, 3000, 0]);
  }
  assert.deepEqual(income([{ winner: 1, from: 1 }, valid]), [-3000, 0, 3000, 0]);
});
