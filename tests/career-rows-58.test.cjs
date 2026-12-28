'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v58-landscape-yakuman-history-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v58 script block');

const declarations = [
  'v58NamesBase', 'v58BaseRow', 'v58ZeroRow', 'v58SumRows',
  'v58RecordName', 'v58YakumanRecords', 'v58YakumanIncome', 'v58CareerRows',
].map((name) => {
  // Match both single-line helpers and functions ending at the original indentation.
  const pattern = new RegExp(`^  function ${name}\\([^\\n]*?\\)\\s*\\{(?:[^\\r\\n]*|\\r?\\n[\\s\\S]*?^  )\\}(?=\\r?$)`, 'gm');
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, `expected one v58 declaration for ${name}`);
  return matches[0];
});
const source = declarations.join('\n') + '\nv58CareerRows()';

function careerRows(state, archive) {
  // External stubs: synthetic state and ARCHIVE_PLAYERS, plus pre-normalized multipliers.
  return structuredClone(runInNewContext(source, {
    state, ARCHIVE_PLAYERS: archive,
    normalizeYakumanMultiplier: (record) => record.multiplier,
  }));
}

test('empty state returns no rows', () => {
  assert.deepEqual(careerRows({}), []);
});

test('archive takes precedence and duplicate names get one zero row', () => {
  assert.deepEqual(careerRows({ roster: ['B'], history: [] }, ['A', 'A']), [
    { name: 'A', data: {
      score: 0, chip: 0, shugi: 0, games: 0, rankSum: 0, ranks: [0, 0, 0, 0],
      yakumanWin: 0, yakumanDealIn: 0, yakumanTypes: {},
    } },
  ]);
});

test('totals follow names across seats and tied scores retain seat order', () => {
  const rows = careerRows({ roster: ['A'], history: [
    { names: ['B', 'A', 'C', 'D'], score: [10, '10', -5, -15], chips: [-2, '2', 0, 0],
      roundExtras: [{ shugi: [-100, 100] }, { shugi: [40, -40] }] },
    { names: ['A', 'B', 'C', 'D'], score: [-20, 5, 12, 3] },
  ] });
  assert.deepEqual(rows.map(row => row.name), ['A', 'B', 'C', 'D']);
  assert.deepEqual(rows[0].data, {
    score: -10, chip: 2, shugi: 60, games: 2, rankSum: 6, ranks: [0, 1, 0, 1],
    yakumanWin: 0, yakumanDealIn: 0, yakumanTypes: {},
  });
  assert.deepEqual(rows[1].data.ranks, [1, 1, 0, 0]);
});

test('yakuman records override round extras and only ron counts as a deal-in', () => {
  const rows = careerRows({ history: [{
    names: ['A', 'B', 'C', 'D'], score: [30, 10, -10, -30],
    roundExtras: [{ shugi: [100, -100, 0, 0] }],
    yakumanRecords: [
      { type: 'ron', winner: 0, from: 1, multiplier: 2, yakumanName: '大三元' },
      { type: 'tsumo', winner: 0, from: 2, multiplier: 1 },
    ],
  }] });
  assert.deepEqual(rows.map(row => row.data.shugi), [12000, -8000, -2000, -2000]);
  assert.deepEqual(rows.map(row => row.data.yakumanDealIn), [0, 1, 0, 0]);
  assert.equal(rows[0].data.yakumanWin, 2);
  assert.deepEqual(rows[0].data.yakumanTypes, { 大三元: 1, 役満: 1 });
});

test('non-array names or scores neither create rows nor count games', () => {
  const rows = careerRows({ players: ['A'], history: [
    { names: 'A', score: [10] }, { names: ['A', 'B'], score: null },
  ] });
  assert.deepEqual(rows.map(row => [row.name, row.data.games]), [['A', 0]]);
});
