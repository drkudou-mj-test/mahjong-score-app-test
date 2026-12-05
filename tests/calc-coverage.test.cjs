'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const multiplierDeclarations = html.match(/^    function normalizeYakumanMultiplier\(record\) \{\r?\n[^\r\n]+\r?\n    \}(?=\r?$)/gm) ?? [];
assert.equal(multiplierDeclarations.length, 1);
const names = Object.freeze(['A', 'B', 'C', 'D']);

function loadCalculations(scriptId, bindingNames, dependencies = []) {
  const scripts = [...html.matchAll(new RegExp(`<script id="${scriptId}">([\\s\\S]*?)</script>`, 'g'))];
  assert.equal(scripts.length, 1, `${scriptId} のスクリプトは1つ必要`);
  const declarations = bindingNames.map((name) => {
    const pattern = new RegExp(`^  (?:const ${name} = [^\\r\\n]+|function ${name}\\([^\\r\\n]*?\\)\\s*\\{(?:[^\\r\\n]+|\\r?\\n[\\s\\S]*?^  \\}))(?=\\r?$)`, 'gm');
    const matches = scripts[0][1].match(pattern) ?? [];
    assert.equal(matches.length, 1, `${scriptId} 内の ${name} の宣言は1つ必要`);
    return matches[0];
  });
  // ブラウザ用スクリプトは起動せず、精算関数と依存する宣言だけを実行する。
  return runInNewContext(`${[...dependencies, ...declarations].join('\n')}\n({ ${bindingNames.join(', ')} })`);
}

const { yakumanIncome } = loadCalculations('v74-stats-yakuman-fixed-preview-script', [
  'players', 'zeroRow', 'yakumanIncome',
], multiplierDeclarations);
const { yakitoriIncomeFromSelected, streakIncome } = loadCalculations('v68-yakitori-keypad-landscape-script', [
  'players', 'zeroRow', 'yakitoriIncomeFromSelected', 'streakRate', 'normalizeStreakCount', 'normalizeStreak', 'streakIncome',
]);

for (const [label, records, expected] of [
  ['記録なし', [], [0, 0, 0, 0]],
  ['単独ロンは放銃者だけが3,000円を支払う',
    [{ type: 'ron', winner: 0, from: 3 }], [3000, 0, 0, -3000]],
  ['単独ツモは3人が2,000円ずつ支払う',
    [{ type: 'tsumo', winner: 3 }], [-2000, -2000, -2000, 6000]],
  ['ダブルロンとダブルツモを合算する', [
    { type: 'ron', winner: 0, from: 3, multiplier: 2 }, // [+6000, 0, 0, -6000]
    { type: 'tsumo', winner: 3, multiplier: 2 }, // [-4000, -4000, -4000, +12000]
  ], [2000, -4000, -4000, 6000]],
  ['範囲外の勝者と自分へのロンは精算しない', [
    { type: 'tsumo', winner: -1 },
    { type: 'tsumo', winner: 4 },
    { type: 'ron', winner: 2, from: 2 },
  ], [0, 0, 0, 0]],
]) {
  test(`役満収支 ${label}`, () => {
    assert.deepEqual(Array.from(yakumanIncome(records, names)), expected);
  });
}

for (const [label, selected, expected] of [
  ['0人', [false, false, false, false], [0, 0, 0, 0]],
  ['1人が残り3人に200円ずつ支払う', [true, false, false, false], [-600, 200, 200, 200]],
  ['2人の場合は各200円を支払う', [false, true, false, true], [200, -200, 200, -200]],
  ['3人が残り1人に200円ずつ支払う', [true, true, false, true], [-200, -200, 600, -200]],
  ['全員', [true, true, true, true], [0, 0, 0, 0]],
]) {
  test(`焼き鳥収支 ${label}`, () => {
    assert.deepEqual(Array.from(yakitoriIncomeFromSelected(selected, names)), expected);
  });
}

for (const [label, records, expected] of [
  ['記録なし', [], [0, 0, 0, 0]],
  ['4連勝は300円オール', [{ count: 4, winner: 0 }], [900, -300, -300, -300]],
  ['5連勝は500円オール', [{ count: 5, winner: 0 }], [1500, -500, -500, -500]],
  ['異なる勝者の3連勝と6連勝を合算する', [
    { count: 3, winner: 0 }, // [+900, -300, -300, -300]
    { count: 6, winner: 2 }, // [-500, -500, +1500, -500]
  ], [400, -800, 1200, -800]],
]) {
  test(`連勝収支 ${label}`, () => {
    assert.deepEqual(Array.from(streakIncome(records, names)), expected);
  });
}
