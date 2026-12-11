'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v63-streak-settlement-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v63 script block');

const declarations = block.match(/^  function v63BaseRow\(\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm) ?? [];
assert.equal(declarations.length, 1, 'expected one v63BaseRow declaration in v63');

// v63BaseRow has no external dependencies and needs no stubs.
const v63BaseRow = runInNewContext(declarations[0] + '\nv63BaseRow');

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

test('v63BaseRow initializes a complete empty statistics row with no arguments', () => {
  // Copy VM-created values to the test realm before comparing prototypes.
  assert.deepEqual(structuredClone(v63BaseRow()), expected);
});

test('v63BaseRow gives each row independent counters for first through fourth place', () => {
  const first = v63BaseRow();
  const second = v63BaseRow();

  first.games += 2;
  first.ranks[0] += 1;
  first.ranks[3] += 1;

  assert.deepEqual(structuredClone(first), { ...expected, games: 2, ranks: [1, 0, 0, 1] });
  assert.deepEqual(structuredClone(second), expected);
});

test('v63BaseRow gives each row an independent yakuman type tally', () => {
  const first = v63BaseRow();
  const second = v63BaseRow();

  first.yakumanTypes.example = 1;

  assert.deepEqual(structuredClone(first.yakumanTypes), { example: 1 });
  assert.deepEqual(structuredClone(second.yakumanTypes), {});
});

test('v63BaseRow ignores unexpected arguments', () => {
  for (const argument of [null, '', { score: 100, ranks: [1], yakumanTypes: { example: 1 } }]) {
    assert.deepEqual(structuredClone(v63BaseRow(argument)), expected);
  }
});
