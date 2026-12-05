'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const names = ['fmt', 'formatRoundedMoney', 'fmtPt', 'rankForGame'];
const declarations = names.map((name) => {
  const pattern = new RegExp(
    `^    function ${name}\\([^\\r\\n]*\\) \\{\\r?\\n[\\s\\S]*?^    \\}(?=\\r?$)`,
    'gm',
  );
  const matches = html.match(pattern) ?? [];
  assert.equal(matches.length, 1, `${name} の宣言は1つ必要`);
  return matches[0];
});
const { formatRoundedMoney, fmtPt, rankForGame } = runInNewContext(
  `${declarations.join('\n')}\n({ ${names.join(', ')} })`,
);

test('金額表示は円単位に丸めてから桁を区切る', () => {
  for (const [value, expected] of [
    [null, '0'],
    [0.49, '0'],
    [0.5, '1'],
    [-0.5, '0'],
    [-0.51, '-1'],
    [999.49, '999'],
    ['999.5', '1,000'],
    [-999.5, '-999'],
    [-999.51, '-1,000'],
    [1234567, '1,234,567'],
  ]) {
    assert.equal(formatRoundedMoney(value), expected, JSON.stringify(value));
  }
});

test('ポイント表示は小数第1位への丸め後に符号と表示形式を決める', () => {
  for (const [value, expected] of [
    [0, '0'],
    [0.04, '0'],
    [0.05, '+0.1'],
    [-0.05, '0'],
    [-0.06, '-0.1'],
    [12.94, '+12.9'],
    ['12.96', '+13'],
    [-12.96, '-13'],
    [1000.1, '+1000.1'],
    [999.96, '+1,000'],
    [-999.96, '-1,000'],
  ]) {
    assert.equal(fmtPt(value), expected, JSON.stringify(value));
  }
});

test('対局内順位は得点の降順で同点なら元の順番を保つ', () => {
  for (const [score, expected] of [
    [[0], [1]],
    [[-25, 40, -15], [3, 1, 2]],
    [[0, -20, 20, 0], [2, 4, 1, 3]],
    [[10, -10, 10, -10], [1, 3, 2, 4]],
    [[0, 0, 0, 0], [1, 2, 3, 4]],
  ]) {
    const game = { score: Object.freeze(score) };
    const actual = score.map((_, index) => rankForGame(game, index));
    assert.deepEqual(actual, expected, JSON.stringify(score));
  }
});

test('対局内順位は対象選手がいない場合に0を返す', () => {
  assert.equal(rankForGame({ score: [] }, 0), 0);
  assert.equal(rankForGame({ score: [10, 0, -10] }, -1), 0);
  assert.equal(rankForGame({ score: [10, 0, -10] }, 3), 0);
});
