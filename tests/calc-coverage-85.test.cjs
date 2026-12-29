'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { isSet } = require('node:util/types');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const script = html.match(/<script id="v101-history-edit-target-fix-script">([\s\S]*?)<\/script>/);
assert.ok(script, 'expected the v101 script block');

const declarations = script[1].match(/^  function filterSet101\(\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm) ?? [];
assert.equal(declarations.length, 1, 'expected one filterSet101 declaration in v101');

function loadFilterSet101(state) {
  // Each test supplies a stub for the external application state.
  return runInNewContext(declarations[0] + '\nfilterSet101', { state });
}

test('filterSet101 keeps unique selections in first occurrence order and skips falsy entries', () => {
  const selected = Object.freeze(['B', '', 'A', null, 'B', false, 0, 'C']);
  const result = loadFilterSet101({ historyFilterPlayers: selected })();
  assert.ok(isSet(result));
  assert.deepEqual([...result], ['B', 'A', 'C']);
});

test('filterSet101 activates the filter for a single selection', () => {
  const result = loadFilterSet101({ historyFilterPlayers: ['A'] })();
  assert.ok(isSet(result));
  assert.deepEqual([...result], ['A']);
});

test('filterSet101 returns null for empty or entirely falsy selections', () => {
  for (const historyFilterPlayers of [[], ['', false, 0, null, undefined, NaN]]) {
    assert.equal(loadFilterSet101({ historyFilterPlayers })(), null);
  }
});

test('filterSet101 returns null for missing or non-array selections', () => {
  assert.equal(loadFilterSet101({})(), null);
  for (const historyFilterPlayers of [null, 'AB', 1, { 0: 'A', length: 1 }]) {
    assert.equal(loadFilterSet101({ historyFilterPlayers })(), null);
  }
});
