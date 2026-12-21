'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v59-filter-implemented-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v59 script block');

const declarations = [
  /^  function v59AllNames\(\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
  /^  function v59FilterArray\(\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
  /^  function v59FilterSet\(\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
  /^  function v59GameMatchesFilter\(game\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
].map((pattern) => {
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, 'expected one v59 declaration matching ' + pattern);
  return matches[0];
});

function loadMatcher(historyFilterPlayers) {
  // Stub the external app state with synthetic names from all three sources.
  const state = {
    roster: ['A', 'B'],
    players: ['B', 'C'],
    history: [{ names: ['D'] }],
    historyFilterPlayers,
  };
  return runInNewContext(declarations.join('\n') + '\nv59GameMatchesFilter', { state });
}

test('v59GameMatchesFilter accepts any one selected player and requires exact names', () => {
  const matches = loadMatcher(['C', 'D']);
  assert.equal(matches({ names: ['A', 'D'] }), true);
  assert.equal(matches({ names: ['C'] }), true);
  assert.equal(matches({ names: ['A', 'B', 'CC', 'd'] }), false);
});

test('v59GameMatchesFilter rejects missing or empty names under a partial filter', () => {
  const matches = loadMatcher(['A']);
  for (const game of [{}, { names: null }, { names: [] }]) {
    assert.equal(matches(game), false);
  }
});

test('v59GameMatchesFilter disables missing, empty, malformed or entirely stale selections', () => {
  for (const selection of [undefined, [], 'A', ['unknown']]) {
    assert.equal(loadMatcher(selection)({ names: ['B'] }), true);
  }
});

test('v59GameMatchesFilter ignores stale selections while retaining known players', () => {
  const matches = loadMatcher(['A', 'unknown']);
  assert.equal(matches({ names: ['unknown'] }), false);
  assert.equal(matches({ names: ['A'] }), true);
});

test('v59GameMatchesFilter includes unnamed games only after all distinct players are selected', () => {
  assert.equal(loadMatcher(['A', 'B', 'C'])({ names: [] }), false);
  assert.equal(loadMatcher(['A', 'B', 'C', 'D'])({ names: [] }), true);
});
