'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const scripts = Array.from(html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi));
const displayScripts = scripts.filter(([, , source]) =>
  /^    function formatRoundedMoney\(/m.test(source) && /^    function fmtPt\(/m.test(source),
);
const extraScripts = scripts.filter(([, attributes]) =>
  /\bid="v113-history-scroll-and-bonus-isolation"/.test(attributes),
);
assert.equal(displayScripts.length, 1, '表示関数のスクリプトは1つ必要');
assert.equal(extraScripts.length, 1, '回戦追加情報のスクリプトは1つ必要');

const displaySource = displayScripts[0][2];
const extraSource = extraScripts[0][2];
const declarations = [
  [displaySource, 'fmt', /^    function fmt\([^\r\n]*\) \{\r?\n[\s\S]*?^    \}(?=\r?$)/gm],
  [displaySource, 'formatPointDraft', /^    function formatPointDraft\([^\r\n]*\) \{\r?\n[\s\S]*?^    \}(?=\r?$)/gm],
  [extraSource, 'arr', /^  const arr = [^\r\n]+;(?=\r?$)/gm],
  [extraSource, 'normalizeRoundExtra', /^  function normalizeRoundExtra\([^\r\n]*\) \{\r?\n[\s\S]*?^  \}(?=\r?$)/gm],
].map(([source, name, pattern]) => {
  const matches = source.match(pattern) ?? [];
  assert.equal(matches.length, 1, `${name} の宣言は1つ必要`);
  return matches[0];
});
const { fmt, formatPointDraft, normalizeRoundExtra } = runInNewContext(
  `${declarations.join('\n')}\n({ fmt, formatPointDraft, normalizeRoundExtra })`,
);

test('fmt は整数の桁区切りと小数の表示を ja-JP で整える', () => {
  for (const [value, expected] of [
    [0, '0'],
    [999, '999'],
    [1000, '1,000'],
    [1234567, '1,234,567'],
    [-1234, '-1,234'],
    [1234.5678, '1,234.568'],
    ['25000.5', '25,000.5'],
  ]) {
    assert.equal(fmt(value), expected, String(value));
  }
});

test('fmt は欠損値と数値化できない文字列を実装どおりに表示する', () => {
  assert.equal(fmt(null), '0');
  assert.equal(fmt(undefined), '0');
  assert.equal(fmt(NaN), '0');
  assert.equal(fmt('invalid'), 'NaN');
});

test('formatPointDraft は欠損値を 00 で表示する', () => {
  assert.equal(formatPointDraft(null), '00');
  assert.equal(formatPointDraft(undefined), '00');
});

test('formatPointDraft は持ち点を100点単位に丸めて文字列にする', () => {
  for (const [value, expected] of [
    [0, '0'],
    [25000, '250'],
    [-25000, '-250'],
    [49, '0'],
    [50, '1'],
    [150, '2'],
    [-50, '0'],
    [-51, '-1'],
    [-150, '-1'],
    ['25050', '251'],
    ['invalid', 'NaN'],
  ]) {
    assert.equal(formatPointDraft(value), expected, String(value));
  }
});

test('normalizeRoundExtra は欠損値と配列以外の項目を空配列にする', () => {
  for (const extra of [null, undefined, {}, { yakitori: '2', shugi: { 0: 3, length: 1 } }]) {
    const { yakitori, shugi } = normalizeRoundExtra(extra);
    assert.deepEqual(Array.from(yakitori), []);
    assert.deepEqual(Array.from(shugi), []);
  }
});

test('normalizeRoundExtra は各配列の順序を保ち、要素を Number で変換する', () => {
  const { yakitori, shugi } = normalizeRoundExtra({
    yakitori: [1, '2', 'invalid', null],
    shugi: ['-3', 0, '1.5', true, undefined],
  });
  assert.deepEqual(Array.from(yakitori), [1, 2, NaN, 0]);
  assert.deepEqual(Array.from(shugi), [-3, 0, 1.5, 1, NaN]);
});

test('normalizeRoundExtra は一方の項目だけがある場合も変換する', () => {
  const { yakitori, shugi } = normalizeRoundExtra({ shugi: ['2'] });
  assert.deepEqual(Array.from(yakitori), []);
  assert.deepEqual(Array.from(shugi), [2]);
});
