'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const declarations = html.match(/^  function parseDate\([^\r\n]*\) *\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm) ?? [];
assert.equal(declarations.length, 1, 'parseDate の宣言は1つ必要');
const parseDate = runInNewContext(`${declarations[0]}\nparseDate`);

test('スラッシュ区切りの日付から4つのフィールドを返す', () => {
  assert.deepEqual({ ...parseDate('2026/12/7') }, {
    sort: '2026-12-07', day: '12/07', month: '2026/12', year: '2026',
  });
});

test('ハイフン区切りの日付の月日を2桁にそろえる', () => {
  assert.deepEqual({ ...parseDate('2026-1-5') }, {
    sort: '2026-01-05', day: '01/05', month: '2026/01', year: '2026',
  });
});

test('文字列の途中にある日付を時刻と分けて取得する', () => {
  assert.deepEqual({ ...parseDate('対局 2026/2/14 09:30:45') }, {
    sort: '2026-02-14', day: '02/14', month: '2026/02', year: '2026',
  });
});

test('日付を含まない文字列をそのまま返す', () => {
  const value = ' 日付未記録 ';
  assert.deepEqual({ ...parseDate(value) }, {
    sort: value, day: value, month: value, year: value,
  });
});

test('空文字と null は空の並べ替えキーとハイフンの表示値を返す', () => {
  for (const value of ['', null]) {
    assert.deepEqual({ ...parseDate(value) }, {
      sort: '', day: '-', month: '-', year: '-',
    }, `入力値 ${JSON.stringify(value)}`);
  }
});
