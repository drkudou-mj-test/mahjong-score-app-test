'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { isSet } = require('node:util/types');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const script = html.match(/<script id="v104-history-edit-last-wins-script">([\s\S]*?)<\/script>/);
assert.ok(script, 'expected the v104 script block');
const declarations = script[1].match(/^  function filterSet104\(\)\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm) ?? [];
assert.equal(declarations.length, 1, 'expected one filterSet104 declaration in v104');

function runFilter(state) {
  // Each test supplies a stub for the external application state.
  return runInNewContext(declarations[0] + '\nfilterSet104()', { state });
}

test('filterSet104 returns unique players in first selection order', () => {
  const result = runFilter({ historyFilterPlayers: ['B', '', 'A', 'B', null] });
  assert.ok(isSet(result));
  assert.deepEqual([...result], ['B', 'A']);
});

test('filterSet104 keeps a single selection without trimming it', () => {
  const result = runFilter({ historyFilterPlayers: [' A '] });
  assert.ok(isSet(result));
  assert.deepEqual([...result], [' A ']);
});

test('filterSet104 disables filtering for empty or entirely falsy selections', () => {
  assert.equal(runFilter({ historyFilterPlayers: [] }), null);
  assert.equal(runFilter({ historyFilterPlayers: ['', null, undefined, false, 0, NaN] }), null);
});

test('filterSet104 disables filtering for missing or non-array selections', () => {
  assert.equal(runFilter({}), null);
  for (const historyFilterPlayers of [null, 'A', 1, { 0: 'A', length: 1 }]) {
    assert.equal(runFilter({ historyFilterPlayers }), null);
  }
});
