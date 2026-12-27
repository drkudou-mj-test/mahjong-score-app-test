'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v63-streak-settlement-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v63 script block');

const declarations = block.match(/^  function v63AllNames\(\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm) ?? [];
assert.equal(declarations.length, 1, 'expected one v63AllNames declaration');
const source = declarations[0] + '\nv63AllNames()';

function allNames(state) {
  // Each test supplies a stub for the only external dependency, the app's state.
  return Array.from(runInNewContext(source, { state }));
}

test('v63AllNames keeps first occurrences in roster, players and history order', () => {
  assert.deepEqual(allNames({
    roster: ['C', 'A', 'C'],
    players: ['A', 'B'],
    history: [{ names: ['D', 'B'] }, { names: ['E', 'D'] }],
  }), ['C', 'A', 'B', 'D', 'E']);
});

test('v63AllNames returns no names for absent or empty lists', () => {
  assert.deepEqual(allNames({}), []);
  assert.deepEqual(allNames({ roster: [], players: [], history: [] }), []);
});

test('v63AllNames skips missing name lists and falsy entries in every source', () => {
  assert.deepEqual(allNames({
    roster: [null, ''],
    players: [false, 0],
    history: [{}, { names: null }, { names: [undefined, '', 'A'] }],
  }), ['A']);
});

test('v63AllNames treats case and whitespace as significant', () => {
  assert.deepEqual(allNames({ players: ['A', 'a', ' A ', ' ', 'A'] }), ['A', 'a', ' A ', ' ']);
});
