'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const declarations = ['v64Players', 'v64YakitoriIncomeFromSelected', 'v64NormalizeYakitoriRecords'].map((name) => {
  const pattern = new RegExp(`^  function ${name}\\([^\\r\\n]*\\)\\s*\\{(?:[^\\r\\n]*\\}|\\r?\\n[\\s\\S]*?^  \\})(?=\\r?$)`, 'gm');
  const matches = html.match(pattern) ?? [];
  assert.equal(matches.length, 1, `${name} の宣言は1つ必要`);
  return matches[0];
});

const state = { players: ['A', 'B', 'C'] };
const normalize = runInNewContext(
  `${declarations.join('\n')}\nv64NormalizeYakitoriRecords`,
  { state },
);
const names = ['A', 'B', 'C', 'D'];

test('4人の焼き鳥を真偽値にそろえて収支を再計算する', () => {
  const records = [
    { selected: [1], income: [0, 0, 0, 0] },
    { selected: [true, true, false, false] },
  ];
  assert.deepEqual(structuredClone(normalize(records, names)), [
    { selected: [true, false, false, false], income: [-600, 200, 200, 200] },
    { selected: [true, true, false, false], income: [-400, -400, 400, 400] },
  ]);
});

test('選択なしと全員焼き鳥のレコードを収支ゼロで残す', () => {
  const records = [{}, { selected: [true, true, true, true] }];
  assert.deepEqual(structuredClone(normalize(records, names)), [
    { selected: [false, false, false, false], income: [0, 0, 0, 0] },
    { selected: [true, true, true, true], income: [0, 0, 0, 0] },
  ]);
});

test('records が配列でないか空なら空配列を返す', () => {
  for (const records of [null, {}, []]) {
    assert.deepEqual(structuredClone(normalize(records, names)), []);
  }
});

test('names の省略時は state.players の人数で正規化する', () => {
  assert.deepEqual(structuredClone(normalize([{ selected: [false, true] }])), [
    { selected: [false, true, false], income: [200, -400, 200] },
  ]);
});
