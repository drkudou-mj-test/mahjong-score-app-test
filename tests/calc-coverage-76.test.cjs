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
  'v63ZeroRow', 'v63AllNames', 'v63Ranks', 'v63SumRows', 'v63StreakRate',
  'v63NormalizeStreak', 'v63StreakRecords', 'v63StreakIncome', 'v63StatsNames',
  'v63StreakStats', 'v63YakitoriStats', 'v63YakumanRecords', 'v63YakumanIncome',
  'v63RecordName', 'v63BaseRow', 'v63CareerRows',
].map((name) => {
  const pattern = new RegExp('^  function ' + name + String.raw`\([^)]*\)\{(?:[^\r\n]*|\r?\n[\s\S]*?^  )\}(?=\r?$)`, 'gm');
  const matches = script[1].match(pattern) ?? [];
  assert.equal(matches.length, 1, 'expected one ' + name + ' declaration in v63');
  return matches[0];
});

function careerRows(state) {
  // Stub external app state and treat every yakuman as a single yakuman.
  const rows = runInNewContext(declarations.join('\n') + '\nv63CareerRows()', {
    state, normalizeYakumanMultiplier: () => 1,
  });
  return structuredClone(rows);
}

const empty = {
  score: 0, chip: 0, shugi: 0, yakitoriIncome: 0, yakitoriCount: 0, yakitoriPaid: 0,
  streakIncome: 0, streakWin: 0, streakMax: 0, games: 0, rankSum: 0,
  ranks: [0, 0, 0, 0], yakumanWin: 0, yakumanDealIn: 0, yakumanTypes: {},
};

test('v63CareerRows returns no rows without names or history', () => {
  assert.deepEqual(careerRows({}), []);
});

test('v63CareerRows keeps unique names but skips games missing names or array scores', () => {
  assert.deepEqual(careerRows({
    roster: ['A', '', 'A'], players: ['B', 'A'],
    history: [{ score: [10] }, { names: ['C', 'B'], score: 'invalid' }],
  }), [
    { name: 'A', data: empty }, { name: 'B', data: empty }, { name: 'C', data: empty },
  ]);
});

test('v63CareerRows combines seats by name and keeps the longest streak across games', () => {
  const rows = careerRows({ history: [
    {
      names: ['A', 'B'], score: ['10', -10], chips: [2, -2],
      roundExtras: [{ yakitori: [-100, 100], shugi: [50, -50] }, { shugi: [20, -20] }],
      streakRecords: [{ winner: 0, count: 5 }],
    },
    {
      names: ['B', 'A'], score: [4, -4], chips: [1, -1],
      roundExtras: [{ yakitori: [-40, 40] }],
      streakRecords: [{ winner: 1, count: 4 }],
    },
  ] });
  assert.deepEqual(rows, [
    { name: 'A', data: {
      ...empty, score: 6, chip: 1, shugi: 70, games: 2, rankSum: 3, ranks: [1, 1, 0, 0],
      yakitoriIncome: -60, yakitoriCount: 1, yakitoriPaid: 100,
      streakIncome: 800, streakWin: 2, streakMax: 5,
    } },
    { name: 'B', data: {
      ...empty, score: -6, chip: -1, shugi: -70, games: 2, rankSum: 3, ranks: [1, 1, 0, 0],
      yakitoriIncome: 60, yakitoriCount: 1, yakitoriPaid: 40, streakIncome: -800,
    } },
  ]);
});

test('v63CareerRows uses yakuman records over shugi and counts only ron deal-ins', () => {
  const rows = careerRows({ history: [{
    names: ['A', 'B', 'C', 'D'], score: [0, 0, 0, 0],
    roundExtras: [{ shugi: [100, -100, 0, 0] }],
    yakumanRecords: [
      { winner: 0, type: 'ron', from: 1, yakumanName: '大三元' },
      { winner: 0, type: 'tsumo', from: 2, name: '大三元' },
    ],
  }] });
  assert.deepEqual(rows.map(({ data }) => data.shugi), [9000, -5000, -2000, -2000]);
  assert.deepEqual(rows.map(({ data }) => data.yakumanDealIn), [0, 1, 0, 0]);
  assert.equal(rows[0].data.yakumanWin, 2);
  assert.deepEqual(rows[0].data.yakumanTypes, { 大三元: 2 });
  assert.deepEqual(rows[3].data.ranks, [0, 0, 0, 1]);
});

test('v63CareerRows counts participation without inventing a rank for a missing score', () => {
  const rows = careerRows({ history: [{ names: ['A'], score: [] }] });
  assert.deepEqual(rows, [{ name: 'A', data: { ...empty, games: 1 } }]);
});
