'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const script = html.match(/<script id="v62-yakitori-record-stats-script">([\s\S]*?)<\/script>/);
assert.ok(script, 'expected the v62 script block');

const declarations = script[1].match(/^  function v62AllNames\(\)\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm) ?? [];
assert.equal(declarations.length, 1, 'expected one v62AllNames declaration in v62');

function allNames(state, archive) {
  // Stub the external state and ARCHIVE_PLAYERS globals, leaving the archive undeclared when omitted.
  const sandbox = { state };
  if (archive !== undefined) sandbox.ARCHIVE_PLAYERS = archive;
  return Array.from(runInNewContext(declarations[0] + '\nv62AllNames()', sandbox));
}

test('v62AllNames keeps first occurrences in archive, roster, player and game order', () => {
  const state = {
    roster: ['B', 'D'],
    players: ['C', 'B'],
    history: [{ names: ['D', 'A'] }, { names: ['A', 'F'] }],
  };
  assert.deepEqual(allNames(state, ['D', 'E', 'D']), ['D', 'E', 'B', 'C', 'A', 'F']);
});

test('v62AllNames returns an empty list for missing or empty sources', () => {
  assert.deepEqual(allNames({}), []);
  assert.deepEqual(allNames({ roster: [], players: [], history: [] }, []), []);
});

test('v62AllNames ignores a non-array archive and games without names', () => {
  const history = [{}, { names: null }, { names: ['A'] }];
  assert.deepEqual(allNames({ history }, 'B'), ['A']);
});

test('v62AllNames skips falsy entries but preserves case and whitespace', () => {
  const state = {
    roster: [null, 'a'],
    players: [false, ' A '],
    history: [{ names: [0, undefined, 'A'] }],
  };
  assert.deepEqual(allNames(state, ['', 'A']), ['A', 'a', ' A ']);
});
