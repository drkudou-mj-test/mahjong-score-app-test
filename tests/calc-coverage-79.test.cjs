'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const script = html.match(/<script id="v53-detail-income-yakuman-script">([\s\S]*?)<\/script>/);
assert.ok(script, 'expected the v53 script block');

const declarations = [
  'v53ZeroRow', 'v53SumRows', 'v53RecordMultiplier', 'v53YakumanIncome',
  'v53YakumanRecordsForGame', 'v53CareerRows',
].map((name) => {
  const pattern = new RegExp('^  function ' + name + '\\([^\\r\\n]*\\) \\{\\r?\\n[\\s\\S]*?^  \\}(?=\\r?$)', 'gm');
  const matches = script[1].match(pattern) ?? [];
  assert.equal(matches.length, 1, 'expected one ' + name + ' declaration in v53');
  return matches[0];
});

function careerRows(history, archive = []) {
  // Stub the external ARCHIVE_PLAYERS and state globals with synthetic test data.
  return structuredClone(runInNewContext(declarations.join('\n') + '\nv53CareerRows()', {
    ARCHIVE_PLAYERS: archive,
    state: { history },
  }));
}

test('v53CareerRows keeps zeroed archive rows in order for empty history', () => {
  assert.deepEqual(careerRows([]), []);
  const zero = {
    score: 0, chip: 0, shugi: 0, games: 0, rankSum: 0, ranks: [0, 0, 0, 0],
    yakumanWin: 0, yakumanDealIn: 0,
  };
  assert.deepEqual(careerRows([], ['B', 'A']), [{ name: 'B', data: zero }, { name: 'A', data: zero }]);
});

test('v53CareerRows skips invalid names or scores and continues with valid games', () => {
  const rows = careerRows([
    { names: 'X', score: [10] },
    { names: ['Y'], score: null },
    { names: ['A'], score: [0] },
  ]);
  assert.deepEqual(rows.map(({ name, data }) => [name, data.games, data.chip, data.shugi]), [
    ['A', 1, 0, 0],
  ]);
});

test('v53CareerRows totals by name across seat changes and breaks ties in seat order', () => {
  const rows = careerRows([
    { names: ['A', 'B', 'C', 'D'], score: ['10', 10, -5, -15], chips: ['2', -2, 0, 0],
      yakumanRecords: [], roundExtras: [{ shugi: [3000, -3000] }, { shugi: [-1000, 1000] }] },
    { names: ['D', 'C', 'B', 'A'], score: [20, 5, -10, -15], chips: [0, 0, 3, -3] },
  ], ['B']);
  assert.deepEqual(rows.map(({ name, data }) => [
    name, data.score, data.chip, data.shugi, data.games, data.rankSum, data.ranks,
  ]), [
    ['B', 0, 1, -2000, 2, 5, [0, 1, 1, 0]],
    ['A', -5, -1, 2000, 2, 5, [1, 0, 0, 1]],
    ['C', 0, 0, 0, 2, 5, [0, 1, 1, 0]],
    ['D', 5, 0, 0, 2, 5, [1, 0, 0, 1]],
  ]);
});

test('v53CareerRows prefers yakuman records and counts deal-ins only for ron', () => {
  const rows = careerRows([{
    names: ['A', 'B', 'C', 'D'], score: [30, 10, -10, -30],
    roundExtras: [{ shugi: [999, -999, 0, 0] }],
    yakumanRecords: [
      { type: 'ron', winner: 0, from: 2, multiplier: 2 },
      { type: 'tsumo', winner: 1, from: 3 },
    ],
  }]);
  assert.deepEqual(rows.map(({ name, data }) => [
    name, data.shugi, data.yakumanWin, data.yakumanDealIn,
  ]), [
    ['A', 4000, 1, 0], ['B', 6000, 1, 0], ['C', -8000, 0, 1], ['D', -2000, 0, 0],
  ]);
});
