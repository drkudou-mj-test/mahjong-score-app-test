'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v62-yakitori-record-stats-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v62 script block');

const declarations = [
  /^  function v62AllNames\(\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
  /^  function v62FilterSet\(\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
].map((pattern) => {
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, 'expected one v62 declaration matching ' + pattern);
  return matches[0];
});
const source = declarations.join('\n') + '\nv62FilterSet()';

function filterSet(state, archive = []) {
  // Stub the external state and ARCHIVE_PLAYERS globals with synthetic test data.
  return runInNewContext(source, { state, ARCHIVE_PLAYERS: archive, Set });
}

test('v62FilterSet keeps known selections from all four sources only', () => {
  const result = filterSet({
    roster: ['B', 'E'],
    players: ['C'],
    history: [{}, { names: ['D'] }],
    historyFilterPlayers: ['A', 'B', 'unknown', 'C', 'D'],
  }, ['A']);
  assert.deepEqual(result, new Set(['A', 'B', 'C', 'D']));
});

test('v62FilterSet returns null when every distinct nonempty name is selected', () => {
  assert.equal(filterSet({
    roster: ['A', 'B', ''],
    players: ['A'],
    historyFilterPlayers: ['B', 'A'],
  }), null);
});

test('v62FilterSet returns null without names or a usable selection', () => {
  assert.equal(filterSet({}), null);
  for (const historyFilterPlayers of [undefined, [], 'A', ['unknown']]) {
    assert.equal(filterSet({ players: ['A', 'B'], historyFilterPlayers }), null);
  }
});

test('v62FilterSet counts repeated valid selections before constructing the Set', () => {
  const historyFilterPlayers = ['A', 'A'];
  assert.equal(filterSet({ players: ['A', 'B'], historyFilterPlayers }), null);
  assert.deepEqual(filterSet({ players: ['A', 'B', 'C'], historyFilterPlayers }), new Set(['A']));
});
