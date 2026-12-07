'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const declarations = ['recordName', 'typeText'].map((name) => {
  const pattern = new RegExp(
    `^([ \\t]*)function ${name}\\([^\\r\\n]*?\\)[ \\t]*\\{(?:[^\\r\\n]*\\}|[\\s\\S]*?^\\1\\})(?=[ \\t]*\\r?$)`,
    'gm',
  );
  const matches = html.match(pattern) ?? [];
  assert.ok(matches.length > 0, `${name} の宣言が見つからない`);
  const [declaration, ...duplicates] = matches.map((match) => match.trimStart());
  for (const duplicate of duplicates) {
    assert.equal(duplicate, declaration, `${name} の複数の宣言は内容が一致すること`);
  }
  return declaration;
});

const { recordName, typeText } = runInNewContext(
  `${declarations.join('\n')}\n({ recordName, typeText })`,
);

test('recordName は yakumanName を優先し、未設定や空文字なら name を返す', () => {
  assert.equal(recordName({ yakumanName: '国士無双', name: '大三元' }), '国士無双');
  assert.equal(recordName({ name: '大三元' }), '大三元');
  assert.equal(recordName({ yakumanName: '', name: '大三元' }), '大三元');
});

test('recordName は表示名がなければ「役満」を返す', () => {
  assert.equal(recordName({}), '役満');
  assert.equal(recordName({ yakumanName: '', name: '' }), '役満');
  assert.equal(recordName(null), '役満');
  assert.equal(recordName(), '役満');
});

test('typeText は正の回数だけを整形して連結する', () => {
  assert.equal(typeText({ 国士無双: 2, 四暗刻: 0, 大三元: 1, 字一色: -1 }), '国士無双×2 / 大三元×1');
  assert.equal(typeText({ 大三元: 1 }), '大三元×1');
  assert.equal(typeText({ 国士無双: '2', 四暗刻: '0', 字一色: '-1' }), '国士無双×2');
});

test('typeText は正の回数がなければ「-」を返す', () => {
  assert.equal(typeText({ 四暗刻: 0, 字一色: -1 }), '-');
  assert.equal(typeText({}), '-');
  assert.equal(typeText(null), '-');
});
