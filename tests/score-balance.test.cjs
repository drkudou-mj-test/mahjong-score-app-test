'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

test('半荘のポイント合計を符号付きで求める', () => {
  const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
  const declarations = html.match(/^    function scoreBalance\(row\) \{\r?\n[\s\S]*?^    \}(?=\r?$)/gm) ?? [];
  assert.equal(declarations.length, 1, 'scoreBalance の宣言は1つ必要');
  const scoreBalance = runInNewContext(`(${declarations[0]})`);

  for (const [row, expected] of [
    [[42, 8, -17, -33], 0],  // プラス50とマイナス50が相殺する
    [[42, 8, -17, -32], 1],  // マイナスが合計49で、1pt過剰
    [[42, 8, -17, -34], -1], // マイナスが合計51で、1pt不足
  ]) {
    assert.equal(scoreBalance(Object.freeze(row)), expected, `${row.join(', ')} の合計`);
  }
});
