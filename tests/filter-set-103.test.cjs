'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v103-history-edit-final-lock-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v103 script block');

const declarations = block.match(/^  function filterSet103\(\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm) ?? [];
assert.equal(declarations.length, 1, 'expected one v103 filterSet103 declaration');

function runFilter(state) {
  // The only external dependency is the app state, stubbed by each test.
  return runInNewContext(declarations[0] + '\nfilterSet103()', { state, Set });
}

test('filterSet103 removes duplicates and falsy entries in first-selection order', () => {
  const result = runFilter({ historyFilterPlayers: ['B', '', 'A', null, 'B'] });
  assert.ok(result instanceof Set);
  assert.deepEqual([...result], ['B', 'A']);
});

test('filterSet103 keeps a single truthy selection unchanged', () => {
  assert.deepEqual(runFilter({ historyFilterPlayers: [' A '] }), new Set([' A ']));
});

test('filterSet103 returns null for an empty selection', () => {
  assert.equal(runFilter({ historyFilterPlayers: [] }), null);
});

test('filterSet103 returns null when all entries are falsy', () => {
  assert.equal(runFilter({ historyFilterPlayers: ['', null, undefined, false, 0, NaN] }), null);
});

test('filterSet103 ignores missing and non-array selections', () => {
  assert.equal(runFilter({}), null);
  for (const historyFilterPlayers of [null, 'A', 1, { 0: 'A', length: 1 }]) {
    assert.equal(runFilter({ historyFilterPlayers }), null);
  }
});
