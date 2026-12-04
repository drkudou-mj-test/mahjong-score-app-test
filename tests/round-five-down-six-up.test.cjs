'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

test('五捨六入で素点を千点単位に丸める', () => {
  const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
  // 実装を複製せず、対象の関数宣言だけを取り出す。
  const declarations = html.match(/^    function roundFiveDownSixUp\(pointsValue\) \{\r?\n[\s\S]*?^    \}(?=\r?$)/gm) ?? [];
  assert.equal(declarations.length, 1, '対象の関数宣言が1つだけ必要');
  const round = runInNewContext(`(${declarations[0]})`);

  for (const [points, expected] of [
    [25_000, 25_000], // 端数なし
    [25_500, 25_000], // 500点は切り捨て
    [25_600, 26_000], // 600点は切り上げ
    [25_900, 26_000], // 900点は切り上げ
  ]) {
    assert.equal(round(points), expected, `${points}点 → ${expected}点`);
  }
});
