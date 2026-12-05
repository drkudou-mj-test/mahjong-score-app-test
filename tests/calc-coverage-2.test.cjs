'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');

function loadCalculation(name, state) {
  const pattern = new RegExp(
    `^    function ${name}\\([^\\r\\n]*\\) \\{\\r?\\n[\\s\\S]*?^    \\}(?=\\r?$)`,
    'gm',
  );
  const declarations = html.match(pattern) ?? [];
  assert.equal(declarations.length, 1, `${name} の宣言は1つ必要`);
  return runInNewContext(`(${declarations[0]})`, { state: Object.freeze(state) });
}

test('スコア精算額を単価で換算し、正負の端数を円単位で丸める', () => {
  for (const [score, scoreRate, expected] of [
    [0, 30, 0],
    [12, 0, 0],
    [12, '30', 360],
    [1.24, 10, 12],
    [1.25, 10, 13],
    [1.26, 10, 13],
    [-1.24, 10, -12],
    [-1.25, 10, -12],
    [-1.26, 10, -13],
  ]) {
    const scoreIncome = loadCalculation('scoreIncome', { scoreRate });
    assert.equal(scoreIncome(score), expected, `${score}pt × ${scoreRate}円`);
  }
});

test('半荘をまたいで席ごとに合計し、通算ポイントを精算する', () => {
  for (const [players, rounds, expectedTotals, expectedIncome] of [
    [['A', 'B', 'C'], [], [0, 0, 0], [0, 0, 0]],
    [
      ['A', 'B', 'C'],
      [[25, -10, -15], [-25, 17, 8]],
      [0, 7, -7],
      [0, 210, -210],
    ],
    [
      ['A', 'B', 'C', 'D'],
      [[40, 10, -20, -30], [-15, 15, 35, -35], [0, -25, -15, 40]],
      [25, 0, 0, -25],
      [750, 0, 0, -750],
    ],
  ]) {
    const totals = loadCalculation('totals', {
      players: Object.freeze(players),
      rounds: Object.freeze(rounds.map((row) => Object.freeze(row))),
    });
    const scoreIncome = loadCalculation('scoreIncome', { scoreRate: 30 });
    const scores = Array.from(totals());
    assert.deepEqual(scores, expectedTotals);
    assert.deepEqual(scores.map(scoreIncome), expectedIncome);
  }
});

test('持ち点入力は絶対値1000を境に換算し、半荘編集では入力値を使う', () => {
  for (const [inputBuffer, expectedPoint, expectedEdit] of [
    ['', null, null],
    ['-', null, null],
    ['00', null, null],
    ['-00', null, null],
    ['0', 0, 0],
    ['999', 99900, 999],
    ['1000', 1000, 1000],
    ['1001', 1001, 1001],
    ['-999', -99900, -999],
    ['-1000', -1000, -1000],
    [' -1001 ', -1001, -1001],
  ]) {
    for (const [inputMode, expected] of [['point', expectedPoint], ['editRound', expectedEdit]]) {
      const bufferToPoint = loadCalculation('bufferToPoint', { inputBuffer, inputMode });
      assert.equal(bufferToPoint(), expected, `${inputMode}で「${inputBuffer}」を入力`);
    }
  }
});
