'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const script = html.match(/<script id="v63-streak-settlement-script">([\s\S]*?)<\/script>/);
assert.ok(script, 'expected the v63 script block');

const declarations = [
  'v63ZeroRow', 'v63AllNames', 'v63FilterSet', 'v63Ranks', 'v63SumRows',
  'v63StreakRate', 'v63NormalizeStreak', 'v63StreakRecords', 'v63StreakIncome',
  'v63StatsNames', 'v63StreakStats', 'v63YakitoriStats', 'v63YakumanRecords',
  'v63YakumanIncome', 'v63RecordName', 'v63BaseRow', 'v63CareerRows',
  'v63FilteredCareerRows',
].map((name) => {
  const pattern = new RegExp('^  function ' + name + '\\([^\\r\\n]*?\\)\\{(?:[^\\r\\n]*|\\r?\\n[\\s\\S]*?^  )\\}(?=\\r?$)', 'gm');
  const matches = script[1].match(pattern) ?? [];
  assert.equal(matches.length, 1, 'expected one ' + name + ' declaration in v63');
  return matches[0];
});

function filteredRows(state) {
  // External stubs: synthetic app state and a single yakuman multiplier.
  const rows = runInNewContext(declarations.join('\n') + '\nv63FilteredCareerRows()', {
    state,
    normalizeYakumanMultiplier: () => 1,
  });
  return JSON.parse(JSON.stringify(rows));
}

test('v63FilteredCareerRows returns no rows without any names', () => {
  assert.deepEqual(filteredRows({ history: [], historyFilterPlayers: ['X'] }), []);
});

test('v63FilteredCareerRows keeps source order and full-game results for selected names', () => {
  const rows = filteredRows({
    roster: ['A', 'B'],
    players: ['B', 'C'],
    history: [
      { names: ['A', 'B', 'C', 'D'], score: [10, 30, -10, -30],
        yakumanRecords: [{ winner: 0, type: 'ron', from: 1 }] },
      { names: ['D', 'C', 'B', 'A'], score: [20, 10, -5, -25] },
    ],
    historyFilterPlayers: ['D', 'X', 'A'],
  });
  assert.deepEqual(rows.map(({ name, data }) => [name, data.games, data.score, data.ranks, data.shugi]), [
    ['A', 2, -15, [0, 1, 0, 1], 3000],
    ['D', 2, -10, [1, 0, 0, 1], 0],
  ]);
});

test('v63FilteredCareerRows retains a selected roster member with no games', () => {
  const rows = filteredRows({ roster: ['A', 'B'], historyFilterPlayers: ['B'] });
  assert.deepEqual(rows.map(({ name, data }) => [name, data.games, data.score]), [['B', 0, 0]]);
});

test('v63FilteredCareerRows shows all names for absent, empty, invalid or full selections', () => {
  for (const historyFilterPlayers of [undefined, [], 'B', ['X'], ['C', 'B', 'A']]) {
    const rows = filteredRows({ roster: ['A', 'B'], players: ['B', 'C'], historyFilterPlayers });
    assert.deepEqual(rows.map(row => row.name), ['A', 'B', 'C']);
  }
});
