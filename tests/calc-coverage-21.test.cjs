'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInThisContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const declarations = html.match(/^  function baseRow\(\)\{[^\r\n]*\}(?=\r?$)/gm) ?? [];
assert.equal(declarations.length, 1);
const baseRow = runInThisContext(`(${declarations[0]})`);

test('baseRow は集計行の初期値を返す', () => {
  assert.deepEqual(baseRow(), {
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
    legacyScore: 0,
    legacyChip: 0,
    legacyGames: 0,
    snapScoreMoney: 0,
    snapChipMoney: 0,
    snapFee: 0,
  });
});

test('baseRow は呼び出しごとに同じ初期値を持つ別の行を返す', () => {
  const first = baseRow();
  const second = baseRow();

  assert.deepEqual(first, second);
  assert.ok(first !== second);
});

test('baseRow の ranks と yakumanTypes は行ごとに独立している', () => {
  const first = baseRow();
  const second = baseRow();

  first.ranks[0] = 1;
  first.yakumanTypes['国士無双'] = 1;

  assert.equal(second.ranks[0], 0);
  assert.deepEqual(second.yakumanTypes, {});
});
