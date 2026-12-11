'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v64-ux-confirm-bonus-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v64 script block');

const declarations = block.match(/^  function v64BaseRow\([^\r\n]*$/gm) ?? [];
assert.equal(declarations.length, 1, 'expected one v64BaseRow declaration in v64');

// v64BaseRow has no helper or external dependencies, so the VM needs no stubs.
const v64BaseRow = runInNewContext(declarations[0] + '\nv64BaseRow', {});

const expected = {
  score: 0,
  chip: 0,
  shugi: 0,
  yakitoriIncome: 0,
  yakitoriCount: 0,
  yakitoriPaid: 0,
  streakIncome: 0,
  streakWin: 0,
  streakMax: 0,
  games: 0,
  rankSum: 0,
  ranks: [0, 0, 0, 0],
  yakumanWin: 0,
  yakumanDealIn: 0,
  yakumanTypes: {},
};

test('v64BaseRow initializes every field when called without arguments', () => {
  // Copy the result into the test realm for strict comparison of nested values.
  assert.deepEqual(structuredClone(v64BaseRow()), expected);
});

test('v64BaseRow ignores unexpected arguments', () => {
  for (const input of [undefined, null, 'invalid', { score: 100, ranks: [1] }]) {
    assert.deepEqual(structuredClone(v64BaseRow(input)), expected);
  }
});

test('v64BaseRow keeps rows independent when first and fourth place counts are updated', () => {
  const first = v64BaseRow();
  const second = v64BaseRow();

  first.score = -10;
  first.ranks[0] += 1;
  first.ranks[3] += 1;
  first.yakumanTypes.example = 1;

  assert.deepEqual(structuredClone(first.ranks), [1, 0, 0, 1]);
  assert.equal(first.yakumanTypes.example, 1);
  assert.deepEqual(structuredClone(second), expected);
  assert.deepEqual(structuredClone(v64BaseRow()), expected);
});
