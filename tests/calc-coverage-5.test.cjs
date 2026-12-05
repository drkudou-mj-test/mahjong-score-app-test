'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const declarations = html.match(
  /^    function donutStyle\([^\r\n]*\) \{\r?\n[\s\S]*?^    \}(?=\r?$)/gm,
) ?? [];
assert.equal(declarations.length, 1, 'donutStyle の宣言は1つ必要');
const donutStyle = runInNewContext(declarations[0] + '\ndonutStyle');

test('対局数がゼロまたは欠損なら着順グラフのスタイルは空になる', () => {
  assert.equal(donutStyle([0, 0, 0, 0], 0), '');
  assert.equal(donutStyle([0, 0, 0, 0]), '');
  assert.equal(donutStyle(undefined, null), '');
});

test('着順ごとの割合を累積し、件数ゼロの区間も同じ位置で区切る', () => {
  assert.equal(
    donutStyle(Object.freeze([1, 0, 2, 1]), 4),
    'background: conic-gradient(#f1d89b 0% 25%,#17674f 25% 25%,#8f672a 25% 75%,rgba(255,255,255,.22) 75% 100%)',
  );
});

test('件数と対局数が数値文字列でも着順の割合を計算する', () => {
  assert.equal(
    donutStyle(['0', '2', '0'], '2'),
    'background: conic-gradient(#f1d89b 0% 0%,#17674f 0% 100%,#8f672a 100% 100%)',
  );
});
