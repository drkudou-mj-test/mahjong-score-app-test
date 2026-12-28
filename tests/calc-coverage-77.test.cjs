'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const script = html.match(/<script id="v59-filter-implemented-script">([\s\S]*?)<\/script>/);
assert.ok(script, 'expected the v59 script block');

const declarations = [
  'v59AllNames', 'v59FilterArray', 'v59FilterSet', 'v59FilteredCareerRows',
].map((name) => {
  const pattern = new RegExp('^  function ' + name + String.raw`\(\)\{\r?\n[\s\S]*?^  \}(?=\r?$)`, 'gm');
  const matches = script[1].match(pattern) ?? [];
  assert.equal(matches.length, 1, 'expected one ' + name + ' declaration in v59');
  return matches[0];
});

function filteredRows(historyFilterPlayers, careerRows) {
  // Stub external state and the careerRows provider. All v59 filter helpers run unchanged.
  const state = {
    roster: ['A'], players: ['A', 'B'], history: [{ names: ['B', 'C'] }],
    historyFilterPlayers,
  };
  return runInNewContext(declarations.join('\n') + '\nv59FilteredCareerRows()', {
    state, careerRows,
  });
}

test('v59FilteredCareerRows preserves row order and repeated matches, ignoring stale selections', () => {
  const a = { name: 'A', data: { score: 10 } };
  const c = { name: 'C', data: { score: -5 } };
  const otherC = { name: 'C', data: { score: 2 } };
  const rows = [c, { name: 'B' }, a, { name: 'X' }, otherC];
  assert.deepEqual(filteredRows(['A', 'X', 'C'], () => rows), [c, a, otherC]);
});

test('v59FilteredCareerRows matches a current player by exact name', () => {
  const rows = [{ name: 'b' }, { name: 'B' }, { name: 'B ' }, {}];
  assert.deepEqual(filteredRows(['B'], () => rows), [{ name: 'B' }]);
});

test('v59FilteredCareerRows returns the original rows for empty, invalid or all-player filters', () => {
  const rows = [{ name: 'A' }, { name: 'B' }];
  for (const filter of [undefined, null, 'A', [], ['X'], ['C', 'B', 'A']]) {
    assert.strictEqual(filteredRows(filter, () => rows), rows);
  }
});

test('v59FilteredCareerRows returns no rows for an empty source or no match', () => {
  assert.deepEqual(filteredRows(['C'], () => []), []);
  assert.deepEqual(filteredRows(['C'], () => [{ name: 'A' }]), []);
});

test('v59FilteredCareerRows falls back to an empty array without a callable provider', () => {
  assert.deepEqual(Array.from(filteredRows([])), []);
  assert.deepEqual(Array.from(filteredRows(['A'], 42)), []);
});
