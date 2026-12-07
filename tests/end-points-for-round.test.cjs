'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const declarations = html.match(/^  function endPointsForRound\([^\r\n]*\) \{\r?\n[\s\S]*?^  \}(?=\r?$)/gm) ?? [];
assert.equal(declarations.length, 1, 'endPointsForRound の宣言は1つ必要');

function setup(stateOverrides) {
  const state = {
    players: ['A', 'B', 'C', 'D'],
    rounds: [[30, 10, -10, -30], [45, 5, -15, -35]],
    ...stateOverrides,
  };
  const estimated = [40_000, 30_000, 20_000, 10_000];
  const calls = [];
  const endPointsForRound = runInNewContext(
    `${declarations[0]}\nendPointsForRound`,
    {
      state,
      estimateEndPointsFromPtRow(row) {
        calls.push(row);
        return estimated;
      },
    },
  );
  return { state, endPointsForRound, estimated, calls };
}

test('人数分の保存済み終局点を数値に変換して返す', () => {
  const { endPointsForRound, calls } = setup({
    roundEndPoints: [[25_000, 25_000, 25_000, 25_000], ['42000', null, '', 18_000]],
  });

  assert.deepEqual(Array.from(endPointsForRound(1)), [42_000, 0, 0, 18_000]);
  assert.deepEqual(calls, []);
});

test('保存済み終局点の長さが人数と異なる場合は対象のpt行で推定する', () => {
  const { state, endPointsForRound, estimated, calls } = setup({
    roundEndPoints: [[], [40_000, 30_000, 20_000]],
  });

  assert.equal(endPointsForRound(1), estimated);
  assert.equal(calls.length, 1);
  assert.equal(calls[0], state.rounds[1]);
});

test('保存済み終局点が無い場合は対象のpt行で推定する', () => {
  const { state, endPointsForRound, estimated, calls } = setup({});

  assert.equal(endPointsForRound(1), estimated);
  assert.equal(calls.length, 1);
  assert.equal(calls[0], state.rounds[1]);
});

test('対象の回戦が無い場合は空配列で推定する', () => {
  const { endPointsForRound, estimated, calls } = setup({ roundEndPoints: [] });

  assert.equal(endPointsForRound(2), estimated);
  assert.equal(calls.length, 1);
  assert.ok(Array.isArray(calls[0]));
  assert.equal(calls[0].length, 0);
});
