'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v58-landscape-yakuman-history-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v58 script block');

const declarations = block.match(/^  function v58NamesBase\(\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm) ?? [];
assert.equal(declarations.length, 1, 'expected one v58NamesBase declaration');
const source = declarations[0] + '\nv58NamesBase()';

// Stub the external globals state and ARCHIVE_PLAYERS with synthetic data.
// Omit ARCHIVE_PLAYERS entirely to exercise the undeclared global case.
function names(globals) {
  return Array.from(runInNewContext(source, globals));
}

test('v58NamesBase prefers archive names and keeps the first occurrence in order', () => {
  const state = { roster: ['R'], players: ['P'] };
  assert.deepEqual(names({ state, ARCHIVE_PLAYERS: ['B', 'A', 'B', 'C', 'A'] }), ['B', 'A', 'C']);
});

test('v58NamesBase respects an empty archive even with a populated roster', () => {
  assert.deepEqual(names({ state: { roster: ['R'] }, ARCHIVE_PLAYERS: [] }), []);
});

test('v58NamesBase ignores a non-array archive and prefers roster over players', () => {
  const state = { roster: ['R', 'R'], players: ['P'] };
  assert.deepEqual(names({ state, ARCHIVE_PLAYERS: 'invalid' }), ['R']);
});

test('v58NamesBase respects an empty roster when the archive is absent', () => {
  assert.deepEqual(names({ state: { roster: [], players: ['P'] } }), []);
});

test('v58NamesBase falls back to players when roster is null', () => {
  assert.deepEqual(names({ state: { roster: null, players: ['P', 'Q', 'P'] } }), ['P', 'Q']);
});

test('v58NamesBase returns an empty list when all name sources are absent', () => {
  assert.deepEqual(names({ state: {} }), []);
});
