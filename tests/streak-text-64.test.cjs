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
  /^  function v64Fmt\([^\r\n]+\}(?=\r?$)/gm,
  /^  function v64Money\([^\r\n]+\}(?=\r?$)/gm,
  /^  function v64StreakRate\([^\r\n]+\}(?=\r?$)/gm,
  /^  function v64NormalizeStreak\(record\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
  /^  function v64StreakText\(record, names\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
].map((pattern) => {
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, `expected one v64 declaration matching ${pattern}`);
  return matches[0];
});

const names = ['A', 'B', 'C', 'D'];
const streakText = runInNewContext(declarations.join('\n') + '\nv64StreakText', {
  // Stub the external app state and money formatters. v64Fmt checks for fmt
  // and delegates to formatRoundedMoney, which receives only 300 or 500 here.
  state: { players: ['E', 'F', 'G', 'H'] },
  fmt: String,
  formatRoundedMoney: String,
});

test('v64StreakText switches from 300 to 500 yen per opponent at five wins', () => {
  assert.equal(streakText({ count: 3, winner: 0 }, names), 'A 3連勝（300円オール）');
  assert.equal(streakText({ count: 4.9, winner: 1, rate: 500 }, names), 'B 4連勝（300円オール）');
  assert.equal(streakText({ count: 5, winner: 2, rate: 300 }, names), 'C 5連勝（500円オール）');
  assert.equal(streakText({ count: '6', winner: '03' }, names), 'D 6連勝（500円オール）');
});

test('v64StreakText uses three wins for missing, empty, or below-minimum counts', () => {
  for (const count of [undefined, '', 2]) {
    assert.equal(streakText({ count, winner: 0 }, names), 'A 3連勝（300円オール）');
  }
  for (const record of [undefined, null, {}]) {
    assert.equal(streakText(record, names), '- 3連勝（300円オール）');
  }
});

test('v64StreakText displays a hyphen for missing or invalid winners', () => {
  for (const winner of [undefined, null, '', -1, 1.5, 4, 'invalid']) {
    assert.equal(streakText({ count: 5, winner }, names), '- 5連勝（500円オール）');
  }
});

test('v64StreakText displays NaN and the lower rate for a nonnumeric count', () => {
  assert.equal(streakText({ count: 'invalid', winner: 1 }, names), 'B NaN連勝（300円オール）');
});

test('v64StreakText falls back to state when names are omitted and respects an empty roster', () => {
  const record = { count: 5, winner: 0 };
  assert.equal(streakText(record), 'E 5連勝（500円オール）');
  assert.equal(streakText(record, []), '- 5連勝（500円オール）');
});
