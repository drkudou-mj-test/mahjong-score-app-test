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
  /^  function v63StreakRate\(count\)\{[^\r\n]+\}(?=\r?$)/gm,
  /^  function v63NormalizeStreak\(record\)\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
  /^  function v63StreakText\(record, names\)\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
].map((pattern) => {
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, `expected one v63 declaration matching ${pattern}`);
  return matches[0];
});

function loadStreakText(state = {}) {
  // Stub the external app state and money formatter with test data and a string conversion.
  return runInNewContext(declarations.join('\n') + '\nv63StreakText', {
    state,
    formatRoundedMoney: String,
  });
}

test('v63StreakText uses the supplied names and displays 300 yen at four wins', () => {
  const streakText = loadStreakText({ players: ['Player A', 'Player B'] });
  assert.equal(streakText({ winner: '1', count: 4 }, ['Player C', 'Player D']), 'Player D 4連勝（300円オール）');
});

test('v63StreakText switches to 500 yen at five wins', () => {
  const streakText = loadStreakText({ players: ['Player A'] });
  assert.equal(streakText({ winner: 0, count: 4.9 }), 'Player A 4連勝（300円オール）');
  assert.equal(streakText({ winner: 0, count: 5 }), 'Player A 5連勝（500円オール）');
  assert.equal(streakText({ winner: 0, count: 6 }), 'Player A 6連勝（500円オール）');
});

test('v63StreakText raises a count below three to the minimum', () => {
  const streakText = loadStreakText({ players: ['Player A'] });
  assert.equal(streakText({ winner: 0, count: 2 }), 'Player A 3連勝（300円オール）');
});

test('v63StreakText handles a missing record and an explicitly empty names list', () => {
  assert.equal(loadStreakText()(), '- 3連勝（300円オール）');
  const streakText = loadStreakText({ players: ['Player A'] });
  assert.equal(streakText({ winner: 0 }, []), '- 3連勝（300円オール）');
});

test('v63StreakText uses a dash for an out-of-range or nonnumeric winner', () => {
  const streakText = loadStreakText({ players: ['Player A'] });
  assert.equal(streakText({ winner: 1, count: 5 }), '- 5連勝（500円オール）');
  assert.equal(streakText({ winner: 'invalid', count: 3 }), '- 3連勝（300円オール）');
});
