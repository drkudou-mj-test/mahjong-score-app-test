'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const declarations = ['zeroRow', 'ranksFromValues', 'estimateEndPointsFromPtRow'].map((name) => {
  const pattern = new RegExp(`^  function ${name}\\([^\\r\\n]*\\) \\{\\r?\\n[\\s\\S]*?^  \\}(?=\\r?$)`, 'gm');
  const matches = html.match(pattern) ?? [];
  assert.equal(matches.length, 1, `${name} の宣言は1つ必要`);
  return matches[0];
});

function estimate(row, stateOverrides = {}) {
  const state = {
    players: ['A', 'B', 'C', 'D'],
    startPoint: 25_000,
    returnPoint: 30_000,
    uma: [30, 10, -10, -30],
    ...stateOverrides,
  };
  const estimateEndPointsFromPtRow = runInNewContext(
    `${declarations.join('\n')}\nestimateEndPointsFromPtRow`,
    { state },
  );
  return Array.from(estimateEndPointsFromPtRow(row));
}

test('4人のpt行からウマとオカを差し引いて終局点を逆算する', () => {
  // オカは20pt。各ptからウマと1位のオカを引き、返し点相当の30ptを足すと36.7、30.1、20.1、13.1。
  assert.deepEqual(estimate([56.7, 10.1, -19.9, -46.9]), [36_700, 30_100, 20_100, 13_100]);
});

test('3人のpt行では3人分のオカを1位の席から差し引く', () => {
  // 順位は2、3、1。オカは15ptなので、逆算は -5 - 0 + 30、-35 + 20 + 30、40 - 15 - 20 + 30。
  const state = { players: ['A', 'B', 'C'], uma: [20, 0, -20] };
  assert.deepEqual(estimate([-5, -35, 40], state), [25_000, 15_000, 35_000]);
});

test('配列でない入力には人数分の持ち点を返す', () => {
  const state = { players: ['A', 'B', 'C'], startPoint: 27_000 };
  for (const row of [null, undefined]) {
    assert.deepEqual(estimate(row, state), [27_000, 27_000, 27_000]);
  }
});

test('推定値が上限を超えると持ち点を基準とした結果を返す', () => {
  // 1位の推定値は (161 - 20 - 30 + 30) × 1000 = 141,000で、上限140,000を超える。
  // 持ち点25,000に各ptの100倍を足すと41,100、26,040、22,940、9,920。これらを100点単位に丸める。
  assert.deepEqual(estimate([161, 10.4, -20.6, -150.8]), [41_100, 26_000, 22_900, 9_900]);
});

test('逆算した点数を最も近い100点単位に丸める', () => {
  // 丸める前の推定値は36,740、30,160、20,060、13,040。
  assert.deepEqual(estimate([56.74, 10.16, -19.94, -46.96]), [36_700, 30_200, 20_100, 13_000]);
});
