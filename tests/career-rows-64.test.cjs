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
].map((name) => {
  const pattern = new RegExp('^  function ' + name + '\\([^\\r\\n]*?\\)\\{(?:[^\\r\\n]*|\\r?\\n[\\s\\S]*?^  )\\}(?=\\r?$)', 'gm');
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, 'expected one v64 declaration for ' + name);
  return matches[0];
});
const source = declarations.join('\n') + '\nv64CareerRows()';

function rows(state, archive = []) {
  // ブロック外の state と ARCHIVE_PLAYERS は架空データ、役満倍率は単役満固定のスタブ。
  return structuredClone(runInNewContext(source, {
    state, ARCHIVE_PLAYERS: archive, normalizeYakumanMultiplier: () => 1,
  }));
}

test('empty history keeps unique archive, roster and current players with zero games', () => {
  assert.deepEqual(rows({ history: [] }), []);
  const result = rows({ roster: ['B', 'A'], players: ['B', 'C'] }, ['A']);
  assert.deepEqual(result.map(({ name, data }) => [name, data.games, data.score]),
    [['A', 0, 0], ['B', 0, 0], ['C', 0, 0]]);
});

test('missing names and non-array scores do not count as games', () => {
  const [a] = rows({ history: [{ score: [10] }, { names: ['A'], score: '10' }] });
  assert.equal(a.name, 'A');
  assert.equal(a.data.games, 0);
  assert.deepEqual(a.data.ranks, [0, 0, 0, 0]);
});

test('seat changes preserve player totals, tied seat order and longest streak', () => {
  const [a, b] = rows({ history: [
    { names: ['A', 'B', 'C', 'D'], score: [-30, 10, 10, 10], chips: [-2, 2, 0, 0],
      streakRecords: [{ winner: 0, count: 5 }], yakitoriRecords: [{ selected: [true] }] },
    { names: ['B', 'A', 'D', 'C'], score: [0, 20, -10, -10], chips: [-1, 1, 0, 0],
      streakRecords: [{ winner: 1, count: 4 }] },
  ] });
  assert.equal(a.name, 'A');
  assert.deepEqual(a.data, {
    score: -10, chip: -1, shugi: 0, games: 2, rankSum: 5, ranks: [1, 0, 0, 1],
    yakitoriIncome: -600, yakitoriCount: 1, yakitoriPaid: 600,
    streakIncome: 2400, streakWin: 2, streakMax: 5,
    yakumanWin: 0, yakumanDealIn: 0, yakumanTypes: {},
  });
  assert.deepEqual(b.data.ranks, [1, 1, 0, 0]);
});

test('ron and tsumo records override round shugi and only ron counts as a deal-in', () => {
  const [a, b, c] = rows({ history: [{
    names: ['A', 'B', 'C'], score: [10, 0, -10], roundExtras: [{ shugi: [99, -99, 0] }],
    yakumanRecords: [
      { type: 'ron', winner: 0, from: 1, yakumanName: '大三元' },
      { type: 'tsumo', winner: 0, from: 2, name: '大三元' },
    ],
  }] });
  assert.deepEqual([a.data.shugi, b.data.shugi, c.data.shugi], [7000, -5000, -2000]);
  assert.equal(a.data.yakumanWin, 2);
  assert.deepEqual(a.data.yakumanTypes, { 大三元: 2 });
  assert.equal(b.data.yakumanDealIn, 1);
  assert.equal(c.data.yakumanDealIn, 0);
});

test('round extras supply shugi and yakitori when records are absent', () => {
  const [a] = rows({ history: [{
    names: ['A', 'B', 'C'], score: [0, 0, 0], roundExtras: [
      { shugi: [3000, -3000, 0], yakitori: [-400, 200, 200] },
      { shugi: [-2000, 4000, -2000], yakitori: [200, -400, 200] },
    ],
  }] });
  assert.equal(a.data.shugi, 1000);
  assert.equal(a.data.yakitoriIncome, -200);
  assert.equal(a.data.yakitoriPaid, 400);
  assert.equal(a.data.yakitoriCount, 1);
});
