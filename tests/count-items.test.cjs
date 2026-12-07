'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const declarations = ['splitItems', 'countItems'].map((name) => {
  const pattern = new RegExp(`^  function ${name}\\([^\\r\\n]*\\) *\\{\\r?\\n[\\s\\S]*?^  \\}(?=\\r?$)`, 'gm');
  const matches = html.match(pattern) ?? [];
  // HTML内の同名関数から、splitItemsを呼び出す宣言を選ぶ。
  const candidates = name === 'countItems'
    ? matches.filter((declaration) => /\bsplitItems\(/.test(declaration))
    : matches;
  assert.equal(candidates.length, 1, `${name} の対象宣言は1つ必要`);
  return candidates[0];
});

const { countItems, splitItems } = runInNewContext(
  `${declarations.join('\n')}\n({ countItems, splitItems })`,
);

test('回の前にある数字を合計し、回数のない項目は加算しない', () => {
  assert.equal(countItems('3回'), 3);
  assert.equal(countItems('国士無双2回 / 大三元1回 / 四暗刻'), 3);
  assert.equal(countItems(' 3 回 '), 3);
});

test('splitItemsは項目の前後の空白と空項目を取り除く', () => {
  assert.deepEqual(Array.from(splitItems(' / 国士無双 // 大三元 / ')), ['国士無双', '大三元']);
});

test('回数の表記がなければ空でない項目を数える', () => {
  assert.equal(countItems('国士無双/大三元'), 2);
  assert.equal(countItems(' / 国士無双 // 大三元 / '), 2);
  assert.equal(countItems('国士無双'), 1);
  assert.equal(countItems(42), 1);
});

test('空文字、空白のみ、null、ハイフンは0件とする', () => {
  for (const input of ['', '   ', null, '-', ' - ']) {
    assert.equal(countItems(input), 0, `入力 ${JSON.stringify(input)}`);
  }
});
