'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v101-history-edit-target-fix-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v101 script block');

const declarations = [
  /^  function filterSet101\(\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
  /^  function entries101\(\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
].map((pattern) => {
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, 'expected one v101 declaration matching ' + pattern);
  return matches[0];
});
const source = declarations.join('\n') + '\nentries101()';

function entries(state) {
  // Stub the external app state and historyEditGameKey with synthetic data and fixed keys.
  const result = runInNewContext(source, { state, historyEditGameKey: (game) => game.id });
  return Array.from(result, (entry) => ({ ...entry }));
}

const first = { id: 'k1', names: ['A', 'B'] };
const second = { id: 'k2', names: ['C', 'D'] };
const third = { id: 'k3', names: ['E', 'F'] };
const history = [first, second, third];

test('entries101 returns every game in history order without an active filter', () => {
  for (const historyFilterPlayers of [undefined, [], [null, ''], 'A']) {
    assert.deepEqual(entries({ history, historyFilterPlayers }), [
      { game: first, historyIndex: 0, key: 'k1' },
      { game: second, historyIndex: 1, key: 'k2' },
      { game: third, historyIndex: 2, key: 'k3' },
    ]);
  }
});

test('entries101 matches any selected player once and preserves original indices', () => {
  assert.deepEqual(entries({ history, historyFilterPlayers: ['F', 'C', 'D'] }), [
    { game: second, historyIndex: 1, key: 'k2' },
    { game: third, historyIndex: 2, key: 'k3' },
  ]);
});

test('entries101 ignores blank selections and games without matching names', () => {
  const games = [{ id: 'missing' }, { id: 'blank', names: [''] }, first];
  assert.deepEqual(entries({ history: games, historyFilterPlayers: ['', 'AA'] }), []);
});

test('entries101 returns no entries for empty, missing or invalid history', () => {
  for (const history of [[], undefined, null, 'invalid', {}]) {
    assert.deepEqual(entries({ history }), []);
  }
});
