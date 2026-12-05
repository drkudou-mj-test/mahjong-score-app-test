'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');

function loadCalculations(scriptId, names) {
  const scripts = [...html.matchAll(new RegExp(`<script id="${scriptId}">([\\s\\S]*?)</script>`, 'g'))];
  assert.equal(scripts.length, 1, scriptId);
  const declarations = names.map((name) => {
    const pattern = new RegExp(
      `^  (?:const ${name} = [^\\r\\n]+|function ${name}\\([^\\r\\n]*?\\)\\s*\\{(?:[^\\r\\n]+|\\r?\\n[\\s\\S]*?^  \\}))(?=\\r?$)`,
      'gm',
    );
    const matches = scripts[0][1].match(pattern) ?? [];
    assert.equal(matches.length, 1, `${scriptId}: ${name}`);
    return matches[0];
  });
  // 対象の宣言と依存関数だけを読み込み、ブラウザ用の初期化は実行しない。
  return runInNewContext(`${declarations.join('\n')}\n({ ${names.join(', ')} })`);
}

const { streakRate, normalizeStreak, yakitoriIncome, ranks } = loadCalculations(
  'v68-yakitori-keypad-landscape-script',
  ['players', 'zeroRow', 'yakitoriIncomeFromSelected', 'normalizeYakitoriRecords',
    'yakitoriIncome', 'streakRate', 'normalizeStreakCount', 'normalizeStreak', 'ranks'],
);
const multiplierDeclarations = html.match(/^    function normalizeYakumanMultiplier\(record\) \{\r?\n[^\r\n]+\r?\n    \}(?=\r?$)/gm) ?? [];
assert.equal(multiplierDeclarations.length, 1);
const normalizeYakumanMultiplier = runInNewContext(`(${multiplierDeclarations[0]})`);

test('連勝単価は3・4連勝で300円、5連勝以上で500円', () => {
  for (const [count, expected] of [[3, 300], [4, 300], [5, 500], ['6', 500]]) {
    assert.equal(streakRate(count), expected, JSON.stringify(count));
  }
});

test('連勝記録の下限・端数・勝者の表現を正規化する', () => {
  for (const [record, count, winner, rate] of [
    [null, 3, null, 300],
    [{ count: '', winner: '' }, 3, null, 300],
    [{ count: 2, winner: 0 }, 3, 0, 300],
    [{ count: 4.9, winner: '3' }, 4, 3, 300],
    [{ count: '5.9', winner: null }, 5, null, 500],
    // 勝者の範囲チェックは正規化の後に行われる。
    [{ count: 4, winner: -1 }, 4, -1, 300],
    [{ count: 5, winner: '4' }, 5, 4, 500],
  ]) {
    assert.deepEqual({ ...normalizeStreak(record) }, { count, winner, rate }, JSON.stringify(record));
  }
});

test('焼き鳥の空欄を除き、複数の記録を席ごとに合計する', () => {
  const names = ['A', 'B', 'C', 'D'];
  const first = { selected: [true] }; // [-600, 200, 200, 200]
  const second = { selected: [false, true, true, false] }; // [200, -200, -200, 200]
  const opposite = { selected: [false, true, true, true] }; // [600, -200, -200, -200]
  for (const [records, expected] of [
    [[], [0, 0, 0, 0]],
    [[null, {}, { selected: [false, false, false, false, true] }], [0, 0, 0, 0]],
    [[first, {}, second], [-400, 0, 0, 400]],
    [[first, opposite], [0, 0, 0, 0]],
    [[first, second, first], [-1000, 200, 200, 600]],
  ]) {
    assert.deepEqual(Array.from(yakitoriIncome(records, names)), expected, JSON.stringify(records));
  }
});

test('通算成績の順位は得点の降順で、同点では入力順に連番を付ける', () => {
  for (const [scores, expected] of [
    [[], []],
    [[0], [1]],
    [[-10, 20, 0, 10], [4, 1, 3, 2]],
    [[10, -5, '10', -5], [1, 3, 2, 4]],
    [[0, null, '', '0'], [1, 2, 3, 4]],
  ]) {
    assert.deepEqual(Array.from(ranks(scores)), expected, JSON.stringify(scores));
  }
});

test('役満倍率の既定値・下限・旧形式との優先順を判定する', () => {
  for (const [record, expected] of [
    [null, 1], [{}, 1], [{ multiplier: 0 }, 1], [{ multiplier: -2 }, 1],
    [{ multiplier: 2 }, 2], [{ double: '2' }, 2],
    [{ multiplier: 0, double: 2 }, 2], [{ multiplier: 1, double: 2 }, 1],
  ]) {
    assert.equal(normalizeYakumanMultiplier(record), expected, JSON.stringify(record));
  }
});
