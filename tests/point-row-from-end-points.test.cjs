'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

test('終局時の持ち点をウマ・オカ込みのポイントに換算する', () => {
  const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
  const declarations = ['roundFiveDownSixUp', 'pointRowFromEndPoints'].map((name) => {
    const pattern = new RegExp(`^    function ${name}\\([^\\r\\n]*\\) \\{\\r?\\n[\\s\\S]*?^    \\}(?=\\r?$)`, 'gm');
    const matches = html.match(pattern) ?? [];
    assert.equal(matches.length, 1, `${name} の宣言は1つ必要`);
    return matches[0];
  });

  const cases = [
    // 基礎点は [-10, 10, -20, 0]。順位別のウマと、2席目のトップにオカ20を加える。
    [30000, [20, 10, -10, -20], [-20, 50, -40, 10]],
    // 返し点と持ち点の開始値が同じならオカは0。順位別のウマは加える。
    [25000, [20, 10, -10, -20], [-15, 35, -35, 15]],
    // ウマもオカも0なら、返し点との差を千点単位に換算する。
    [25000, [0, 0, 0, 0], [-5, 15, -15, 5]],
  ];
  for (const [returnPoint, uma, expected] of cases) {
    const state = Object.freeze({ startPoint: 25000, returnPoint, uma: Object.freeze(uma) });
    const pointRowFromEndPoints = runInNewContext(`${declarations.join('\n')}\npointRowFromEndPoints`, { state });
    const points = Object.freeze([20000, 40000, 10000, 30000]);
    assert.deepEqual(Array.from(pointRowFromEndPoints(points)), expected);
  }
});
