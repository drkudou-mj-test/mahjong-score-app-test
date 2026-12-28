'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v64-ux-confirm-bonus-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v64 script block');

const declarations = [
  'v64Players', 'v64ZeroRow', 'v64SumRows', 'v64Ranks', 'v64AllNames',
  'v64YakitoriIncomeFromSelected', 'v64NormalizeYakitoriRecords', 'v64YakitoriStats',
  'v64StreakRate', 'v64NormalizeStreak', 'v64StreakIncome', 'v64StreakRecords', 'v64StreakStats',
  'v64YakumanRecords', 'v64RecordName', 'v64YakumanIncome', 'v64BaseRow', 'v64CareerRows',
  'v64FilterSet', 'v64FilteredCareerRows',
].map((name) => {
  const pattern = new RegExp('^  function ' + name + '\\([^\\r\\n]*?\\)\\{(?:[^\\r\\n]*|\\r?\\n[\\s\\S]*?^  )\\}(?=\\r?$)', 'gm');
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, 'expected one v64 declaration for ' + name);
  return matches[0];
});
const source = declarations.join('\n') + '\nv64FilteredCareerRows()';

function rows(state, archive = []) {
  // ブロック外の state と ARCHIVE_PLAYERS は架空データ、役満倍率は単役満固定のスタブ。
  return structuredClone(runInNewContext(source, {
    state, ARCHIVE_PLAYERS: archive, normalizeYakumanMultiplier: () => 1,
  }));
}

test('partial selection preserves career order and totals across seat changes', () => {
  const result = rows({
    roster: ['A', 'B', 'C', 'D'],
    historyFilterPlayers: ['C', 'unknown', 'A'],
    history: [
      { names: ['A', 'B', 'C', 'D'], score: [30, 10, -10, -30] },
      { names: ['C', 'D', 'B', 'A'], score: [20, 40, -40, -20] },
    ],
  });
  assert.deepEqual(result.map(({ name, data }) => [name, data.games, data.score, data.ranks]), [
    ['A', 2, 10, [1, 0, 1, 0]],
    ['C', 2, 10, [0, 1, 1, 0]],
  ]);
});

test('a single selected archive player remains visible with zero games', () => {
  const result = rows({ roster: ['B'], history: [], historyFilterPlayers: ['A'] }, ['A']);
  assert.deepEqual(result.map(({ name, data }) => [name, data.games, data.score]), [['A', 0, 0]]);
});

test('empty player sources produce no rows even with a stale selection', () => {
  assert.deepEqual(rows({ history: [], historyFilterPlayers: ['X'] }), []);
});

test('missing, empty, full, unknown-only and malformed selections show all players', () => {
  for (const historyFilterPlayers of [undefined, [], ['B', 'A'], ['X'], 'A']) {
    const result = rows({ roster: ['A', 'B'], historyFilterPlayers });
    assert.deepEqual(result.map(row => row.name), ['A', 'B'], String(historyFilterPlayers));
  }
});
