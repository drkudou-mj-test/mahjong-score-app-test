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
  ['v63StreakRate', /^  function v63StreakRate\(count\)\{[^\r\n]*\}(?=\r?$)/gm],
  ['v63NormalizeStreak', /^  function v63NormalizeStreak\(record\)\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm],
  ['v63StreakIncome', /^  function v63StreakIncome\(records, names\)\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm],
  ['v63CurrentStreakIncome', /^  function v63CurrentStreakIncome\(\)\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm],
].map(([name, pattern]) => {
  const matches = script[1].match(pattern) ?? [];
  assert.equal(matches.length, 1, 'expected one ' + name + ' declaration in v63');
  return matches[0];
});

function loadCurrentIncome(state) {
  // Each test stubs the external app state. All calculation helpers come from v63.
  return runInNewContext(declarations.join('\n') + '\nv63CurrentStreakIncome', { state });
}

test('v63CurrentStreakIncome reads the latest records and players at the 4/5 boundary', () => {
  const state = {
    players: ['A', 'B', 'C', 'D'],
    streakRecords: [{ winner: 0, count: 4 }],
    history: [{ streakRecords: [{ winner: 1, count: 5 }] }],
  };
  const income = loadCurrentIncome(state);
  assert.deepEqual([...income()], [900, -300, -300, -300]);

  state.players = ['A', 'B', 'C'];
  state.streakRecords = [{ winner: '2', count: '5' }];
  assert.deepEqual([...income()], [-500, -500, 1000]);
});

test('v63CurrentStreakIncome combines different winners and ignores stored rates', () => {
  const income = loadCurrentIncome({
    players: ['A', 'B', 'C', 'D'],
    streakRecords: [{ winner: 1, count: 3, rate: 999 }, { winner: 3, count: 6 }],
  });
  assert.deepEqual([...income()], [-800, 400, -800, 1200]);
});

test('v63CurrentStreakIncome returns one zero per player without records', () => {
  for (const streakRecords of [undefined, null, []]) {
    const income = loadCurrentIncome({ players: ['A', 'B', 'C'], streakRecords });
    assert.deepEqual([...income()], [0, 0, 0]);
  }
});

test('v63CurrentStreakIncome returns an empty row without players', () => {
  for (const players of [undefined, null, []]) {
    const income = loadCurrentIncome({ players, streakRecords: [{ winner: 0, count: 5 }] });
    assert.deepEqual([...income()], []);
  }
});

test('v63CurrentStreakIncome skips invalid winners and still settles a missing count', () => {
  const income = loadCurrentIncome({
    players: ['A', 'B', 'C'],
    streakRecords: [
      { winner: -1 }, { winner: 3 }, { winner: 1.5 }, { winner: 'invalid' }, {},
      { winner: 1 },
    ],
  });
  assert.deepEqual([...income()], [-300, 600, -300]);
});
