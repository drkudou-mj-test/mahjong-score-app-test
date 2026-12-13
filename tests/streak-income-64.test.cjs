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
].map((pattern) => {
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, `expected one v64 declaration matching ${pattern}`);
  return matches[0];
});

function loadStreakIncome(players) {
  // Stub the app's external state with only the player list used by v64Players.
  return runInNewContext(declarations.join('\n') + '\nv64StreakIncome', {
    state: { players },
  });
}

const names = ['A', 'B', 'C', 'D'];
const streakIncome = loadStreakIncome(names);

test('v64StreakIncome charges 300 per opponent through four wins and 500 from five', () => {
  for (const count of [2, 3, 4, 4.9, undefined]) {
    assert.deepEqual(streakIncome([{ count, winner: 0 }], names), [900, -300, -300, -300]);
  }
  for (const count of [5, '6']) {
    assert.deepEqual(streakIncome([{ count, winner: 3 }], names), [-500, -500, -500, 1500]);
  }
});

test('v64StreakIncome combines settlements and recalculates the stored rate', () => {
  const records = [{ count: 4, winner: 0, rate: 500 }, { count: 5, winner: '1', rate: 300 }];
  // A receives 900 and pays 500, B pays 300 and receives 1500, and C and D each pay 800.
  assert.deepEqual(streakIncome(records, names), [400, 1200, -800, -800]);
});

test('v64StreakIncome ignores records with missing or invalid winners', () => {
  for (const record of [null, {}, ...['', null, -1, 1.5, 4, 'invalid'].map((winner) => ({
    count: 5,
    winner,
  }))]) {
    assert.deepEqual(streakIncome([record], names), [0, 0, 0, 0]);
  }
});

test('v64StreakIncome returns a zero row for empty or absent records', () => {
  for (const records of [[], null, undefined]) {
    assert.deepEqual(streakIncome(records, names), [0, 0, 0, 0]);
  }
});

test('v64StreakIncome uses the supplied roster and falls back to state when omitted', () => {
  const records = [{ count: 5, winner: 1 }];
  assert.deepEqual(streakIncome(records, names.slice(0, 3)), [-500, 1000, -500]);
  assert.deepEqual(streakIncome(records), [-500, 1500, -500, -500]);
  assert.deepEqual(streakIncome(records, []), []);
  // The empty fallback roster is created inside the VM.
  assert.deepEqual(Array.from(loadStreakIncome()(records)), []);
});
