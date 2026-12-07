'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInThisContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const declarations = html.match(/^  function cloneDeep\(value\)\s*\{(?:[^\r\n]*\}|\r?\n[\s\S]*?^  \})(?=\r?$)/gm) ?? [];
assert.equal(declarations.length, 2, 'cloneDeep の宣言は2つ必要');

// 両方の宣言を個別に評価し、複製結果を同じ実行コンテキストの値と比較する。
const cloneFunctions = declarations.map((declaration) => runInThisContext(`(${declaration})`));

test('入れ子のオブジェクトと配列を独立した参照に複製する', () => {
  for (const cloneDeep of cloneFunctions) {
    const original = { rounds: [{ scores: [25_000, 30_000] }] };
    const cloned = cloneDeep(original);

    assert.deepEqual(cloned, { rounds: [{ scores: [25_000, 30_000] }] });
    assert.notStrictEqual(cloned, original);
    assert.notStrictEqual(cloned.rounds, original.rounds);
    assert.notStrictEqual(cloned.rounds[0], original.rounds[0]);
    assert.notStrictEqual(cloned.rounds[0].scores, original.rounds[0].scores);

    cloned.rounds[0].scores[0] = 20_000;
    assert.equal(original.rounds[0].scores[0], 25_000);
  }
});

test('数値・文字列・真偽値・null をそのまま返す', () => {
  for (const cloneDeep of cloneFunctions) {
    for (const value of [0, -12.5, '', '麻雀', true, false, null]) {
      assert.strictEqual(cloneDeep(value), value);
    }
  }
});

test('undefined を渡すと undefined を返す', () => {
  for (const cloneDeep of cloneFunctions) {
    assert.strictEqual(cloneDeep(undefined), undefined);
  }
});

test('関数と undefined のプロパティを複製から除く', () => {
  for (const cloneDeep of cloneFunctions) {
    const original = { score: 25_000, callback: () => 0, draft: undefined };
    assert.deepEqual(cloneDeep(original), { score: 25_000 });
  }
});

test('循環参照を複製できないときは元の参照を返す', () => {
  for (const cloneDeep of cloneFunctions) {
    const original = {};
    original.self = original;
    assert.strictEqual(cloneDeep(original), original);
  }
});
