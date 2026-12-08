'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const declarations = ['splitYakumanItem', 'yakumanNameSize'].map((name) => {
  const pattern = new RegExp(
    `^([ \\t]*)function ${name}\\([^\\r\\n]*?\\)[ \\t]*\\{(?:[^\\r\\n]*\\}|[\\s\\S]*?^\\1\\})(?=[ \\t]*\\r?$)`,
    'gm',
  );
  const matches = html.match(pattern) ?? [];
  assert.equal(matches.length, 1, `${name} の宣言は1か所にあること`);
  return matches[0];
});

const { splitYakumanItem, yakumanNameSize } = runInNewContext(
  `${declarations.join('\n')}\n({ splitYakumanItem, yakumanNameSize })`,
);

test('splitYakumanItem は末尾の回数を分離し、空白を取り除く', () => {
  assert.deepEqual({ ...splitYakumanItem('国士無双×2') }, { name: '国士無双', count: '×2' });
  assert.deepEqual({ ...splitYakumanItem('  大三元 × 3  ') }, { name: '大三元', count: '×3' });
  assert.deepEqual({ ...splitYakumanItem('字一色×12') }, { name: '字一色', count: '×12' });
});

test('splitYakumanItem は末尾に回数表記がなければ名前全体を返す', () => {
  assert.deepEqual({ ...splitYakumanItem('  四暗刻  ') }, { name: '四暗刻', count: '' });
  assert.deepEqual({ ...splitYakumanItem('四暗刻2') }, { name: '四暗刻2', count: '' });
  assert.deepEqual({ ...splitYakumanItem('四暗刻×2（単騎）') }, { name: '四暗刻×2（単騎）', count: '' });
  assert.deepEqual({ ...splitYakumanItem(2) }, { name: '2', count: '' });
});

test('splitYakumanItem は空文字、null、未指定を空の結果として返す', () => {
  const expected = { name: '', count: '' };
  assert.deepEqual({ ...splitYakumanItem('') }, expected);
  assert.deepEqual({ ...splitYakumanItem(null) }, expected);
  assert.deepEqual({ ...splitYakumanItem() }, expected);
});

test('yakumanNameSize は各文字数の境界でサイズを切り替える', () => {
  const cases = [[14, 18], [15, 14], [17, 14], [18, 12], [20, 12], [21, 11], [23, 11], [24, 10]];
  for (const [length, expected] of cases) {
    assert.equal(yakumanNameSize('役'.repeat(length)), expected, `${length}文字の場合`);
  }
});

test('yakumanNameSize は空文字、null、未指定を0文字として扱う', () => {
  assert.equal(yakumanNameSize(''), 18);
  assert.equal(yakumanNameSize(null), 18);
  assert.equal(yakumanNameSize(), 18);
});

test('yakumanNameSize はサロゲートペアの絵文字を1文字として数える', () => {
  assert.equal(yakumanNameSize('役'.repeat(13) + '🀄'), 18);
  assert.equal(yakumanNameSize('役'.repeat(14) + '🀄'), 14);
});
