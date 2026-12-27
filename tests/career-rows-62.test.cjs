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
  'v62ZeroRow', 'v62AllNames', 'v62Ranks', 'v62SumRows', 'v62YakitoriStats',
  'v62YakumanRecords', 'v62YakumanIncome', 'v62RecordName', 'v62BaseRow', 'v62CareerRows',
].map((name) => {
  const pattern = new RegExp('^  function ' + name + '\\([^)]*\\)\\{(?:[^\\r\\n]*|[\\s\\S]*?^  )\\}\\r?$', 'gm');
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, 'expected one declaration of ' + name);
  return matches[0];
});
const source = declarations.join('\n') + '\nv62CareerRows()';

function careerRows(state, archive = []) {
  // Stub external state and ARCHIVE_PLAYERS with synthetic data, and fix all yakuman to single value.
  return structuredClone(runInNewContext(source, {
    state, ARCHIVE_PLAYERS: archive, normalizeYakumanMultiplier: () => 1,
  }));
}

test('empty state returns no career rows', () => {
  assert.deepEqual(careerRows({}), []);
});

test('empty history keeps one zero row per registered name in first-seen order', () => {
  const rows = careerRows({ roster: ['B', 'A'], players: ['C', 'B'], history: [] }, ['A']);
  assert.deepEqual(rows.map(row => row.name), ['A', 'B', 'C']);
  assert.deepEqual(rows[0].data, {
    score: 0, chip: 0, shugi: 0, yakitoriIncome: 0, yakitoriCount: 0, yakitoriPaid: 0,
    games: 0, rankSum: 0, ranks: [0, 0, 0, 0], yakumanWin: 0, yakumanDealIn: 0, yakumanTypes: {},
  });
});

test('seat changes preserve player totals and tied scores rank in seat order', () => {
  const rows = careerRows({ history: [
    { names: ['A', 'B', 'C', 'D'], score: [20, 20, -10, -30], chips: [3, -3, 0, 0],
      roundExtras: [{ yakitori: [-300, 100, 100, 100], shugi: [500, -500, 0, 0] },
        { yakitori: [100, -300, 100, 100], shugi: [-100, 100, 0, 0] }] },
    { names: ['D', 'C', 'B', 'A'], score: [15, 5, 0, -20], chips: [1, 0, 0, -1],
      roundExtras: [{ yakitori: [100, 100, 100, -300] }] },
  ] });
  assert.deepEqual(rows[0], { name: 'A', data: {
    score: 0, chip: 2, shugi: 400, yakitoriIncome: -500, yakitoriCount: 2, yakitoriPaid: 600,
    games: 2, rankSum: 5, ranks: [1, 0, 0, 1], yakumanWin: 0, yakumanDealIn: 0, yakumanTypes: {},
  } });
  assert.deepEqual(rows[1].data.ranks, [0, 1, 1, 0]);
});

test('yakuman records override round shugi and only ron counts as a deal-in', () => {
  const rows = careerRows({ history: [{
    names: ['A', 'B', 'C', 'D'], score: [30, 0, -10, -20],
    roundExtras: [{ shugi: [100, -100, 0, 0] }],
    yakumanRecords: [
      { type: 'ron', winner: 0, from: 1, yakumanName: '大三元' },
      { type: 'tsumo', winner: 0, from: 2, name: '大三元' },
    ],
  }] });
  assert.deepEqual(rows.map(row => row.data.shugi), [9000, -5000, -2000, -2000]);
  assert.deepEqual(rows.map(row => row.data.yakumanDealIn), [0, 1, 0, 0]);
  assert.equal(rows[0].data.yakumanWin, 2);
  assert.deepEqual(rows[0].data.yakumanTypes, { 大三元: 2 });
});

test('invalid scores still register names but do not contribute games or chips', () => {
  const rows = careerRows({ history: [
    { names: ['A'], score: '10', chips: [9] },
    { score: [20] },
  ] });
  assert.deepEqual(rows.map(row => [row.name, row.data.games, row.data.chip]), [['A', 0, 0]]);
});
