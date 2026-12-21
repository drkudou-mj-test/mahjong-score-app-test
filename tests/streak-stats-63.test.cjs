'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v63-streak-settlement-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v63 script block');

const declarations = [
  'v63ZeroRow', 'v63StreakRate', 'v63NormalizeStreak', 'v63StreakRecords',
  'v63StreakIncome', 'v63StatsNames', 'v63StreakStats',
].map((name) => {
  const pattern = new RegExp('^  function ' + name + '\\([^)]*\\)\\s*\\{(?:[^\\r\\n]*|\\r?\\n[\\s\\S]*?^  )\\}$', 'gm');
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, 'expected one ' + name + ' declaration in v63');
  return matches[0];
});

function stats(game, players = ['A', 'B', 'C']) {
  // Stub the external app state used when game.names is absent.
  const calculate = runInNewContext(declarations.join('\n') + '\nv63StreakStats', { state: { players } });
  return structuredClone(calculate(game));
}

test('uses game names and counts each streak once while retaining the longest', () => {
  // A receives 1500 + 900 and pays 300. D receives 900 and pays 500 + 300.
  assert.deepEqual(stats({
    names: ['A', 'B', 'C', 'D'],
    streakRecords: [{ winner: 0, count: 5 }, { winner: 0, count: 4 }, { winner: 3, count: 3 }],
  }), { income: [2100, -1100, -1100, 100], winCount: [2, 0, 0, 1], maxStreak: [5, 0, 0, 3] });
});

test('uses state players, floors fractional counts and enforces a minimum of three', () => {
  assert.deepEqual(stats({
    streakRecords: [{ winner: '1', count: '4.9' }, { winner: 2, count: 1 }],
  }), { income: [-600, 300, 300], winCount: [0, 1, 1], maxStreak: [0, 4, 3] });
});

test('ignores invalid winners and defaults a missing count to three', () => {
  assert.deepEqual(stats({
    streakRecords: [{ winner: -1 }, { winner: 3 }, { winner: 1.5 }, {}, { winner: 'x' }, { winner: 0 }],
  }), { income: [600, -300, -300], winCount: [1, 0, 0], maxStreak: [3, 0, 0] });
});

test('missing games, empty records and non-array records yield zero rows', () => {
  for (const game of [null, {}, { streakRecords: [] }, { streakRecords: {} }]) {
    assert.deepEqual(stats(game), { income: [0, 0, 0], winCount: [0, 0, 0], maxStreak: [0, 0, 0] });
  }
});

test('an explicit empty roster takes precedence over state players', () => {
  assert.deepEqual(stats({ names: [], streakRecords: [{ winner: 0, count: 5 }] }),
    { income: [], winCount: [], maxStreak: [] });
});
