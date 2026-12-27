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
  /^  function v64Players\([^\r\n]+\}(?=\r?$)/gm,
  /^  function v64ZeroRow\([^\r\n]+\}(?=\r?$)/gm,
  /^  function v64StreakRate\([^\r\n]+\}(?=\r?$)/gm,
  /^  function v64NormalizeStreak\(record\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
  /^  function v64StreakIncome\(records, names\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
  /^  function v64StreakRecords\(game\)[^\r\n]+\}(?=\r?$)/gm,
  /^  function v64StreakStats\(game\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
].map((pattern) => {
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, `expected one v64 declaration matching ${pattern}`);
  return matches[0];
});

// Stub external state.players for games without names. All v64 helpers come from the same block.
const streakStats = runInNewContext(declarations.join('\n') + '\nv64StreakStats', {
  state: { players: ['A', 'B', 'C', 'D'] },
});

function checkStats(game, income, winCount, maxStreak) {
  assert.deepEqual(structuredClone(streakStats(game)), { income, winCount, maxStreak });
}

test('v64StreakStats counts records separately from the longest streak for each winner', () => {
  checkStats({
    names: ['A', 'B', 'C'],
    streakRecords: [
      { winner: 0, count: 5, rate: 1 },
      { winner: 2, count: 4 },
      { winner: 0, count: 3 },
    ],
  }, [1300, -1100, -200], [2, 0, 1], [5, 0, 4]);
});

test('v64StreakStats floors counts and charges 300 below five and 500 at five', () => {
  checkStats({ streakRecords: [
    { winner: '1', count: '4.9' },
    { winner: 3, count: 5 },
  ] }, [-800, 400, -800, 1200], [0, 1, 0, 1], [0, 4, 0, 5]);
});

test('v64StreakStats treats missing and low counts as three', () => {
  checkStats({ names: ['A', 'B'], streakRecords: [
    { winner: 0 }, { winner: 0, count: 2 },
  ] }, [600, -600], [2, 0], [3, 0]);
});

test('v64StreakStats skips invalid winners in all three rows', () => {
  const invalid = ['', null, undefined, -1, 1.5, 3, 'bad'].map(winner => ({ winner, count: 9 }));
  checkStats({
    names: ['A', 'B', 'C'],
    streakRecords: [null, ...invalid, { winner: 1, count: 3 }],
  }, [-300, 600, -300], [0, 1, 0], [0, 3, 0]);
});

test('v64StreakStats uses state players for missing games or empty and malformed records', () => {
  const zero = [0, 0, 0, 0];
  for (const game of [null, {}, { streakRecords: [] }, { streakRecords: { winner: 0 } }]) {
    checkStats(game, zero, zero, zero);
  }
});

test('v64StreakStats respects an explicitly empty player list', () => {
  checkStats({ names: [], streakRecords: [{ winner: 0, count: 5 }] }, [], [], []);
});
