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
assert.equal(displayScripts.length, 1, '表示関数のスクリプトは1つ必要');

const declarations = [
  [displayScripts[0][2], 'fmt', /^    function fmt\([^\r\n]*\) \{\r?\n[\s\S]*?^    \}(?=\r?$)/gm],
  [html, 'v61MoneySigned', /^  function v61MoneySigned\([^\r\n]*\)\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm],
].map(([source, name, pattern]) => {
  const matches = source.match(pattern) ?? [];
  assert.equal(matches.length, 1, `${name} の宣言は1つ必要`);
  return matches[0];
});
const v61MoneySigned = runInNewContext(`${declarations.join('\n')}\nv61MoneySigned`);

test('正の金額を整数に丸めてプラス符号と桁区切りを付ける', () => {
  assert.equal(v61MoneySigned(1234), '+1,234');
  assert.equal(v61MoneySigned(1234.4), '+1,234');
  assert.equal(v61MoneySigned(1234.5), '+1,235');
});

test('負の金額を整数に丸めてマイナス符号と必要な桁区切りを付ける', () => {
  assert.equal(v61MoneySigned(-500), '-500');
  assert.equal(v61MoneySigned(-1234.4), '-1,234');
  assert.equal(v61MoneySigned(-1234.5), '-1,234');
  assert.equal(v61MoneySigned(-1234.6), '-1,235');
});

test('ゼロに丸まる金額と欠損値を符号なしのゼロで表示する', () => {
  assert.equal(v61MoneySigned(-0.4), '0');
  assert.equal(v61MoneySigned(0), '0');
  assert.equal(v61MoneySigned(null), '0');
  assert.equal(v61MoneySigned(undefined), '0');
});

test('数値文字列を数値化してから丸めて表示する', () => {
  assert.equal(v61MoneySigned('25000.5'), '+25,001');
});
