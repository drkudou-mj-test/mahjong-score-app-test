'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

test('チップ枚数に単価を掛けて精算額を求める', () => {
  const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
  const declarations = html.match(/^    function chipIncome\(chip\) \{\r?\n[\s\S]*?^    \}(?=\r?$)/gm) ?? [];
  assert.equal(declarations.length, 1, 'chipIncome の宣言は1つ必要');

  for (const [chips, chipRate, expected] of [
    [7, 100, 700],
    [-3, 200, -600],
    [0, 100, 0],
    [7, 0, 0],
  ]) {
    // 対象関数にテスト用の単価だけを渡し、ブラウザーは起動しない。
    const state = Object.freeze({ chipRate });
    const chipIncome = runInNewContext(`(${declarations[0]})`, { state });
    assert.equal(chipIncome(chips), expected, `${chips}枚 × ${chipRate}円`);
  }
});
