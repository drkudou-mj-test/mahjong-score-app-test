'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const script = html.match(/<script id="v63-streak-settlement-script">([\s\S]*?)<\/script>/);
assert.ok(script, 'expected the v63 script block');

const declarations = ['v63AllNames', 'v63FilterSet'].map((name) => {
  const pattern = new RegExp('^  function ' + name + '\\(\\)\\{\\r?\\n[\\s\\S]*?^  \\}(?=\\r?$)', 'gm');
  const matches = script[1].match(pattern) ?? [];
  assert.equal(matches.length, 1, 'expected one ' + name + ' declaration in v63');
  return matches[0];
});

function filterSet(state) {
  // Each test supplies a stub for the external application state.
  return runInNewContext(declarations.join('\n') + '\nv63FilterSet()', { state, Set });
}

test('v63FilterSet keeps selected roster, current and historical names only', () => {
  const result = filterSet({
    roster: ['A', 'B'], players: ['C'], history: [{ names: ['D'] }],
    historyFilterPlayers: ['D', 'unknown', 'A', 'C'],
  });
  assert.deepEqual(result, new Set(['D', 'A', 'C']));
});

test('v63FilterSet disables filtering when all distinct nonempty names are selected', () => {
  assert.equal(filterSet({
    roster: ['A', ''], players: ['A', 'B'], history: [{}, { names: ['B', 'C'] }],
    historyFilterPlayers: ['C', 'A', 'B', 'unknown'],
  }), null);
});

test('v63FilterSet returns null without candidates or valid selections', () => {
  assert.equal(filterSet({ historyFilterPlayers: ['A'] }), null);
  for (const historyFilterPlayers of [undefined, null, 'A', [], ['unknown']]) {
    assert.equal(filterSet({ roster: ['A', 'B'], historyFilterPlayers }), null);
  }
});

test('v63FilterSet compares the saved count before removing duplicates', () => {
  const roster = ['A', 'B'];
  assert.equal(filterSet({ roster, historyFilterPlayers: ['A', 'A'] }), null);
  assert.deepEqual(filterSet({ roster, historyFilterPlayers: ['A', 'A', 'A'] }), new Set(['A']));
});
