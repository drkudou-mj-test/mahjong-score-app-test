'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');

function extractDeclarations(name) {
  const pattern = new RegExp(`^  function ${name}\\([^\\r\\n]*\\) *\\{(?:[^\\r\\n]*\\}|\\r?\\n[\\s\\S]*?^  \\})(?=\\r?$)`, 'gm');
  return html.match(pattern) ?? [];
}

const rates = extractDeclarations('streakRate');
const normalizers = extractDeclarations('normalizeStreak');
const countHelpers = extractDeclarations('normalizeStreakCount');
assert.equal(rates.length, 2);
assert.equal(normalizers.length, 2);
assert.equal(countHelpers.length, 1);

// 2か所の定義を別々のコンテキストで実行する。
const implementations = [
  [rates[0], normalizers[0]],
  [countHelpers[0], rates[1], normalizers[1]],
].map((declarations) => runInNewContext(`${declarations.join('\n')}\nnormalizeStreak`));

function assertNormalized(record, expected) {
  for (const [index, normalizeStreak] of implementations.entries()) {
    assert.deepEqual({ ...normalizeStreak(record) }, expected, `定義 ${index + 1} / 入力 ${JSON.stringify(record)}`);
  }
}

test('3・4連勝は300、5連勝は500となり、勝者の0を保持する', () => {
  assertNormalized({ count: 3, winner: 0 }, { count: 3, winner: 0, rate: 300 });
  assertNormalized({ count: 4, winner: 2 }, { count: 4, winner: 2, rate: 300 });
  assertNormalized({ count: 5, winner: 1 }, { count: 5, winner: 1, rate: 500 });
});

test('3未満または未指定の連勝数を3にそろえる', () => {
  assertNormalized({ count: 2, winner: 1 }, { count: 3, winner: 1, rate: 300 });
  assertNormalized({ winner: 1 }, { count: 3, winner: 1, rate: 300 });
});

test('連勝数を数値化し、小数点以下を切り捨てる', () => {
  assertNormalized({ count: 7.9, winner: 1 }, { count: 7, winner: 1, rate: 500 });
  assertNormalized({ count: '4.9', winner: 1 }, { count: 4, winner: 1, rate: 300 });
});

test('空文字・null・未指定の勝者をnullにし、文字列の勝者を数値化する', () => {
  const expected = { count: 3, winner: null, rate: 300 };
  assertNormalized({ count: 3, winner: '' }, expected);
  assertNormalized({ count: 3, winner: null }, expected);
  assertNormalized({ count: 3 }, expected);
  assertNormalized({ count: 3, winner: '2' }, { count: 3, winner: 2, rate: 300 });
});
