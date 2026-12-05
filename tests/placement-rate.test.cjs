'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

test('通算成績の割合を小数第3位まで求める', () => {
  const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
  const declarations = html.match(/^    function rate\(num, den\) \{\r?\n[\s\S]*?^    \}(?=\r?$)/gm) ?? [];
  assert.equal(declarations.length, 1, '通算成績の rate 関数は1つだけ必要');
  const rate = runInNewContext(`(${declarations[0]})`);

  for (const [count, games, expected] of [
    [0, 0, '.000'],    // 対局なしは .000 と表示する
    [1, 8, '.125'],    // 8戦中1回はちょうど 0.125
    [1, 3, '.333'],    // 0.333… は小数第3位までで 0.333
    [2, 3, '.667'],    // 0.666… は小数第3位までで 0.667
    [4, 4, '1.000'],   // 全対局で該当する場合は 1.000
  ]) {
    assert.equal(rate(count, games), expected, `${games}戦中${count}回`);
  }
});
