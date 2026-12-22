'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v64-ux-confirm-bonus-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v64 script block');

const declarations = [
  /^  function v64Players\(names\)\s*\{[^\r\n]+\}(?=\r?$)/gm,
  /^  function v64ZeroRow\(names\)\s*\{[^\r\n]+\}(?=\r?$)/gm,
  /^  function v64YakumanIncome\(records, names\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
].map((pattern) => {
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, 'expected one v64 declaration matching ' + pattern);
  return matches[0];
});

// External stubs: state supplies three fallback players, and the multiplier
// helper returns the fixture's already normalized multiplier or a single yakuman.
const v64YakumanIncome = runInNewContext(declarations.join('\n') + '\nv64YakumanIncome', {
  state: { players: ['A', 'B', 'C'] },
  normalizeYakumanMultiplier: (record) => record?.multiplier ?? 1,
});

const four = ['A', 'B', 'C', 'D'];

test('tsumo collects 2000 from each opponent at a four-player table', () => {
  assert.deepEqual(v64YakumanIncome([{ type: 'tsumo', winner: 0 }], four), [6000, -2000, -2000, -2000]);
});

test('double tsumo uses the three fallback players when names are omitted', () => {
  assert.deepEqual(v64YakumanIncome([{ type: 'tsumo', winner: 2, multiplier: 2 }]), [-4000, -4000, 8000]);
});

test('double ron transfers 6000 only between the last and first seats', () => {
  const records = [{ type: 'ron', winner: '3', from: '0', multiplier: 2 }];
  assert.deepEqual(v64YakumanIncome(records, four), [-6000, 0, 0, 6000]);
});

test('mixed records accumulate and a missing type uses ron settlement', () => {
  const records = [{ type: 'tsumo', winner: 1 }, { winner: 0, from: 1 }];
  assert.deepEqual(v64YakumanIncome(records), [1000, 1000, -2000]);
});

test('empty or missing records leave every seat at zero', () => {
  for (const records of [[], null, undefined]) {
    assert.deepEqual(v64YakumanIncome(records, four), [0, 0, 0, 0]);
  }
});

test('explicit empty and single-player tables have no opponents to pay', () => {
  const records = [{ type: 'tsumo', winner: 0 }];
  assert.deepEqual(v64YakumanIncome(records, []), []);
  assert.deepEqual(v64YakumanIncome(records, ['A']), [0]);
});

test('invalid seats and self-discard are skipped without dropping a later valid ron', () => {
  for (const seat of [-1, 3, 1.5, 'bad', undefined]) {
    const records = [
      { type: 'tsumo', winner: seat },
      { type: 'ron', winner: 0, from: seat },
      { type: 'ron', winner: 1, from: 1 },
      { type: 'ron', winner: 2, from: 1 },
    ];
    assert.deepEqual(v64YakumanIncome(records), [0, -3000, 3000], 'invalid seat ' + seat);
  }
});
