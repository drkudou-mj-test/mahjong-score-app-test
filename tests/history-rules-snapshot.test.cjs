'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');

function loadFunction(name, indent, extraNames = []) {
  const names = [name, ...extraNames];
  const declarations = names.map((n) => {
    const pattern = new RegExp(`^${indent}function ${n}\\([^\\r\\n]*\\) \\{\\r?\\n[\\s\\S]*?^${indent}\\}(?=\\r?$)`, 'gm');
    const matches = html.match(pattern) ?? [];
    assert.equal(matches.length, 1, `${n} の宣言は1つ必要`);
    return matches[0];
  });
  return (state, extra = {}) => runInNewContext(`${declarations.join('\n')}\n${name}`, { state, ...extra });
}

const RULES_ONE_THREE = { uma: [30, 10, -10, -30], startPoint: 25000, returnPoint: 30000, scoreRate: 30, chipRate: 100, tableFee: 0 };
const RULES_GOTTO = { uma: [20, 10, -10, -20], startPoint: 25000, returnPoint: 30000, scoreRate: 50, chipRate: 200, tableFee: 500 };

test('scoreIncome は rules があればその単価、無ければ現在の設定で換算する', () => {
  const make = loadFunction('scoreIncome', '    ');
  const scoreIncome = make({ scoreRate: 50 });
  assert.equal(scoreIncome(82), 4100);
  assert.equal(scoreIncome(82, RULES_ONE_THREE), 2460);
  assert.equal(scoreIncome(82, null), 4100);
  assert.equal(scoreIncome(82, {}), 4100);
});

test('chipIncome は第2引数 rules があればその単価、無ければ現在の設定で換算する', () => {
  const make = loadFunction('chipIncome', '    ');
  const chipIncome = make({ chipRate: 200 });
  assert.equal(chipIncome(7), 1400);
  assert.equal(chipIncome(7, RULES_ONE_THREE), 700);
  assert.equal(chipIncome(7, null), 1400);
});

test('pointRowFromEndPoints は rules のウマで計算する（スクリーンショットのケース）', () => {
  const make = loadFunction('pointRowFromEndPoints', '    ', ['roundFiveDownSixUp']);
  const pointRowFromEndPoints = make({ startPoint: 25000, returnPoint: 30000, uma: [20, 10, -10, -20] });
  const points = [9500, 5900, 23000, 61600];
  // ワンスリー [30,10,-10,-30]・オカ20・返し30,000 → 席順に -31, -54, +3, +82
  assert.deepEqual(Array.from(pointRowFromEndPoints(points, RULES_ONE_THREE)), [-31, -54, 3, 82]);
  // ゴットー [20,10,-10,-20] → 席順に -31, -44, +3, +72
  assert.deepEqual(Array.from(pointRowFromEndPoints(points, RULES_GOTTO)), [-31, -44, 3, 72]);
  // rules 無しは現在の設定（このモックではゴットー）
  assert.deepEqual(Array.from(pointRowFromEndPoints(points)), [-31, -44, 3, 72]);
});

test('estimateEndPointsFromPtRow は rules のウマで逆算する', () => {
  const make = loadFunction('estimateEndPointsFromPtRow', '  ', ['zeroRow', 'ranksFromValues']);
  const estimate = make(
    { players: ['A', 'B', 'C', 'D'], startPoint: 25000, returnPoint: 30000, uma: [20, 10, -10, -20] },
    {},
  );
  const row = [-31, -54, 3, 82];
  assert.deepEqual(Array.from(estimate(row, RULES_ONE_THREE)), [9000, 6000, 23000, 62000]);
  assert.deepEqual(Array.from(estimate(row)), [9000, 0, 23000, 72000]);
});

function loadSnapshotBlock() {
  const match = html.match(/<script id="v124-history-rules-snapshot">([\s\S]*?)<\/script>/);
  assert.ok(match, 'v124 スナップショットの script ブロックが必要');
  return match[1];
}

function setupSummary(state) {
  const sandbox = {
    state,
    historyEditGameKey: (game) => game.__key || '',
    currentGameSummary: () => ({ date: state.date, names: [...state.players], score: [1, 2, 3, 4], chips: [0, 0, 0, 0] }),
  };
  runInNewContext(loadSnapshotBlock(), sandbox);
  return sandbox;
}

const baseState = () => ({
  players: ['A', 'B', 'C', 'D'],
  date: '2026/12/09 10:00:00',
  history: [],
  uma: [30, 10, -10, -30],
  startPoint: 25000,
  returnPoint: 30000,
  scoreRate: 30,
  chipRate: 100,
  tableFee: 0,
});

test('新規対局のサマリーには保存時点の設定が rules として付く', () => {
  const sandbox = setupSummary(baseState());
  const summary = sandbox.currentGameSummary();
  assert.equal(JSON.stringify(summary.rules), JSON.stringify(RULES_ONE_THREE));
});

test('履歴の編集中は元の対局の rules を引き継ぎ、現在の設定では上書きしない', () => {
  const state = baseState();
  const target = { __key: 'K1', date: state.date, names: [...state.players], rules: JSON.parse(JSON.stringify(RULES_GOTTO)) };
  state.history = [target];
  state.v104EditingHistoryKey = 'K1';
  state.uma = [30, 10, -10, -30];
  state.scoreRate = 30;
  const sandbox = setupSummary(state);
  const summary = sandbox.currentGameSummary();
  assert.equal(JSON.stringify(summary.rules), JSON.stringify(RULES_GOTTO));
  assert.equal(JSON.stringify(sandbox.mjContextRules()), JSON.stringify(RULES_GOTTO));
});

test('rules の無い旧対局の編集中はサマリーに rules が付かない', () => {
  const state = baseState();
  const target = { __key: 'K1', date: state.date, names: [...state.players] };
  state.history = [target];
  state.v104EditingHistoryKey = 'K1';
  const sandbox = setupSummary(state);
  const summary = sandbox.currentGameSummary();
  assert.ok(!('rules' in summary));
  assert.equal(sandbox.mjContextRules(), null);
});

test('編集キーだけ残っていても日付・メンバーが一致しなければ新規対局として扱う', () => {
  const state = baseState();
  const other = { __key: 'K1', date: '2020/01/01 10:00:00', names: [...state.players], rules: JSON.parse(JSON.stringify(RULES_GOTTO)) };
  state.history = [other];
  state.v104EditingHistoryKey = 'K1';
  const sandbox = setupSummary(state);
  const summary = sandbox.currentGameSummary();
  assert.equal(JSON.stringify(summary.rules), JSON.stringify(RULES_ONE_THREE));
  assert.equal(sandbox.mjContextRules(), null);
});
