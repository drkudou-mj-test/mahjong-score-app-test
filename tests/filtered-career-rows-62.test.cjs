'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v62-yakitori-record-stats-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v62 script block');

const declarations = [
  'v62ZeroRow', 'v62AllNames', 'v62FilterSet', 'v62Ranks', 'v62SumRows',
  'v62YakitoriStats', 'v62YakumanRecords', 'v62YakumanIncome', 'v62RecordName',
  'v62BaseRow', 'v62CareerRows', 'v62FilteredCareerRows',
].map((name) => {
  const pattern = new RegExp('^  function ' + name + '\\([^\\r\\n]*?\\)\\{(?:[^\\r\\n]*|[\\s\\S]*?^  )\\}\\r?$', 'gm');
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, 'expected one declaration of ' + name);
  return matches[0];
});
const source = declarations.join('\n') + '\nv62FilteredCareerRows()';

function rows(state) {
  // External stubs: synthetic state, empty archive and single yakuman multiplier.
  return Array.from(runInNewContext(source, {
    state, ARCHIVE_PLAYERS: [], normalizeYakumanMultiplier: () => 1,
  }));
}

const roster = ['A', 'B', 'C'];

test('partial selection keeps career order and totals across games', () => {
  const result = rows({
    roster, historyFilterPlayers: ['C', 'unknown', 'A'],
    history: [
      { names: ['A', 'B', 'C'], score: [30, -10, -20] },
      { names: ['B', 'C', 'A'], score: [15, 5, -20] },
    ],
  });
  assert.deepEqual(result.map(({ name, data }) => [name, data.games, data.score, data.rankSum]), [
    ['A', 2, 10, 4],
    ['C', 2, -15, 5],
  ]);
});

test('a single selected player without games retains a zero row', () => {
  const result = rows({ roster, historyFilterPlayers: ['B'] });
  assert.deepEqual(result.map(({ name, data }) => [name, data.games, data.score]), [['B', 0, 0]]);
});

test('empty state has no career rows', () => {
  assert.deepEqual(rows({}), []);
});

for (const historyFilterPlayers of [[], ['C', 'B', 'A'], ['unknown'], 'A']) {
  test('returns all players for filter ' + JSON.stringify(historyFilterPlayers), () => {
    const result = rows({ roster, historyFilterPlayers });
    assert.deepEqual(result.map((row) => row.name), ['A', 'B', 'C']);
  });
}
