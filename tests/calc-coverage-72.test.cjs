'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const script = html.match(/<script id="v64-ux-confirm-bonus-script">([\s\S]*?)<\/script>/);
assert.ok(script, 'expected the v64 script block');
const declarations = script[1].match(/^  function v64AllNames\(\)\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm) ?? [];
assert.equal(declarations.length, 1, 'expected one v64AllNames declaration in v64');

function allNames(sandbox) {
  // Tests stub the external state and optionally ARCHIVE_PLAYERS, leaving it undeclared when omitted.
  return Array.from(runInNewContext(declarations[0] + '\nv64AllNames()', sandbox));
}

test('v64AllNames keeps first appearances across all sources and games', () => {
  const state = {
    roster: ['B', 'D', 'B'],
    players: ['C', 'B'],
    history: [{ names: ['E', 'C'] }, { names: ['A', 'F', 'E'] }],
  };
  assert.deepEqual(allNames({ state, ARCHIVE_PLAYERS: ['D', 'A'] }), ['D', 'A', 'B', 'C', 'E', 'F']);
});

test('v64AllNames returns an empty list when all sources are absent or empty', () => {
  assert.deepEqual(allNames({ state: {} }), []);
  assert.deepEqual(allNames({ state: { roster: [], players: [], history: [] }, ARCHIVE_PLAYERS: [] }), []);
});

test('v64AllNames ignores a non-array archive and games without names', () => {
  const state = { roster: null, players: ['B'], history: [{}, { names: null }, { names: ['A'] }] };
  assert.deepEqual(allNames({ state, ARCHIVE_PLAYERS: 'XYZ' }), ['B', 'A']);
});

test('v64AllNames skips falsy entries but preserves case and whitespace', () => {
  const state = {
    roster: [null, 'a'],
    players: [false, ' A '],
    history: [{ names: [undefined, 0, ' ', 'A'] }],
  };
  assert.deepEqual(allNames({ state, ARCHIVE_PLAYERS: ['', 'A'] }), ['A', 'a', ' A ', ' ']);
});
