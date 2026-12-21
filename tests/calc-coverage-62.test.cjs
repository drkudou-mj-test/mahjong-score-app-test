'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v63-streak-settlement-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v63 script block');

const matches = block.match(/^  function v63StatsNames\(game\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm) ?? [];
assert.equal(matches.length, 1, 'expected one v63StatsNames declaration in v63');

function loadStatsNames(state) {
  // Each test supplies a stub for the external application state.
  return runInNewContext(matches[0] + '\nv63StatsNames', { state });
}

test('v63StatsNames prefers the game names over current players', () => {
  const statsNames = loadStatsNames({ players: ['A', 'B', 'C'] });
  const names = ['C', 'D', 'A', 'B'];
  assert.equal(statsNames({ names }), names);
});

test('v63StatsNames keeps an explicitly empty game roster', () => {
  const statsNames = loadStatsNames({ players: ['A'] });
  const names = [];
  assert.equal(statsNames({ names }), names);
});

test('v63StatsNames falls back to current players for missing games or falsy names', () => {
  const players = ['A', 'B', 'C'];
  const statsNames = loadStatsNames({ players });
  for (const game of [undefined, null, {}, { names: null }, { names: '' }, { names: false }]) {
    assert.equal(statsNames(game), players);
  }
});

test('v63StatsNames passes through truthy non-array names without validation', () => {
  const statsNames = loadStatsNames({ players: ['A'] });
  assert.equal(statsNames({ names: 'invalid' }), 'invalid');
});

test('v63StatsNames returns an empty array when neither roster is available', () => {
  const statsNames = loadStatsNames({});
  const result = statsNames();
  assert.ok(Array.isArray(result));
  assert.equal(result.length, 0);
});
