'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

test('点数の高い順に順位を付け、入力順で返す', () => {
  const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
  // アプリを起動せず、外部の状態に依存しない関数宣言だけを実行する。
  const declarations = html.match(/^  function ranksFromValues\(values\) \{\r?\n[\s\S]*?^  \}(?=\r?$)/gm) ?? [];
  assert.equal(declarations.length, 1, '対象の関数宣言が1つだけ必要');
  const ranksFromValues = runInNewContext(`(${declarations[0]})`);

  for (const [scores, expected] of [
    [[24_000, 38_000, 16_000, 22_000], [2, 1, 4, 3]], // 38,000 > 24,000 > 22,000 > 16,000
    [[-55, -15, 0, 70], [4, 3, 2, 1]], // 70 > 0 > -15 > -55
    [[-10, -5, -30, -20], [2, 1, 4, 3]], // -5 > -10 > -20 > -30
  ]) {
    assert.deepEqual(Array.from(ranksFromValues(scores)), expected, `点数 [${scores.join(', ')}]`);
  }
});
