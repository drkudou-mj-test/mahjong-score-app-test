'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const declarations = html.match(/^([ \t]*)function yakumanCount\([^\r\n]*\)[ \t]*\{\r?\n[\s\S]*?^\1\}(?=[ \t]*\r?$)/gm) ?? [];
assert.equal(declarations.length, 2, 'yakumanCount の宣言は2か所にあること');
const countFunctions = declarations.map((declaration) => runInNewContext(`(${declaration})`));

test('yakumanCount は × に続く数字を合計し、間の空白を許容する', () => {
  for (const yakumanCount of countFunctions) {
    assert.equal(yakumanCount('国士無双×2'), 2);
    assert.equal(yakumanCount('大三元×1 / 四暗刻×2'), 3);
    assert.equal(yakumanCount('× 3'), 3);
  }
});

test('yakumanCount は ×0 があれば項目数に切り替えずに 0 を返す', () => {
  for (const yakumanCount of countFunctions) {
    assert.equal(yakumanCount('国士無双×0 / 大三元'), 0);
  }
});

test('yakumanCount は回数表記がなければ空でない項目だけを数える', () => {
  for (const yakumanCount of countFunctions) {
    assert.equal(yakumanCount('国士無双 / 大三元'), 2);
    assert.equal(yakumanCount('/ 国士無双 // 大三元 / '), 2);
    assert.equal(yakumanCount(' / / '), 0);
  }
});

test('yakumanCount は空文字・null・引数なしに対して 0 を返す', () => {
  for (const yakumanCount of countFunctions) {
    assert.equal(yakumanCount(''), 0);
    assert.equal(yakumanCount(null), 0);
    assert.equal(yakumanCount(), 0);
  }
});

test('yakumanCount は数値入力を文字列化して1項目と数える', () => {
  for (const yakumanCount of countFunctions) {
    assert.equal(yakumanCount(2), 1);
  }
});
