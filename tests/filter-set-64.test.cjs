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
  /^  function v64AllNames\(\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
  /^  function v64FilterSet\(\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
].map((pattern) => {
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, `expected one v64 declaration matching ${pattern}`);
  return matches[0];
});
const source = declarations.join('\n') + '\nv64FilterSet()';

function filterSet(state, archive = []) {
  // Stub the external state and ARCHIVE_PLAYERS globals with synthetic test data.
  return runInNewContext(source, { state, ARCHIVE_PLAYERS: archive, Set });
}

const candidates = {
  roster: ['B', 'A', ''],
  players: ['C', 'B'],
  history: [{}, { names: ['D', 'C', null] }],
};

test('v64FilterSet keeps known selections from all four sources and drops unknown names', () => {
  const state = { ...candidates, historyFilterPlayers: ['A', 'B', 'C', 'D', 'X'] };
  assert.deepEqual(filterSet(state, ['A', 'E']), new Set(['A', 'B', 'C', 'D']));
});

test('v64FilterSet returns null when all distinct nonempty candidates are selected', () => {
  const state = { ...candidates, historyFilterPlayers: ['D', 'C', 'B', 'A', 'X'] };
  assert.equal(filterSet(state, ['A']), null);
});

test('v64FilterSet returns null without candidates or a valid selection', () => {
  assert.equal(filterSet({ historyFilterPlayers: ['A'] }), null);
  assert.equal(filterSet(candidates), null);
  for (const historyFilterPlayers of [[], ['X'], null, 'A']) {
    assert.equal(filterSet({ ...candidates, historyFilterPlayers }), null);
  }
});

test('v64FilterSet deduplicates a partial selection in the returned Set', () => {
  assert.deepEqual(filterSet({ ...candidates, historyFilterPlayers: ['B', 'B'] }), new Set(['B']));
});

test('v64FilterSet compares the saved count before deduplication', () => {
  assert.equal(filterSet({ players: ['A', 'B'], historyFilterPlayers: ['A', 'A'] }), null);
});
