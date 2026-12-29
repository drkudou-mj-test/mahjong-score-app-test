'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v104-history-edit-last-wins-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v104 script block');

const declarations = [
  /^  function filterSet104\(\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
  /^  function entries104\(\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
].map((pattern) => {
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, 'expected one v104 declaration matching ' + pattern);
  return matches[0];
});
const source = declarations.join('\n') + '\nentries104()';

function entries(state) {
  // Stub external app state and historyEditGameKey with synthetic data and keys.
  const result = runInNewContext(source, { state, historyEditGameKey: game => 'key-' + game.id });
  // Copy VM wrappers into this realm while keeping the original game references.
  return Array.from(result, entry => ({ ...entry }));
}

test('entries104 returns all games in history order without a valid filter', () => {
  const first = { id: 7, names: ['A'] };
  const second = { id: 2 };
  for (const historyFilterPlayers of [undefined, [], [null, '', false], 'B']) {
    const result = entries({ history: [first, second], historyFilterPlayers });
    assert.deepEqual(result, [
      { game: first, historyIndex: 0, key: 'key-7' },
      { game: second, historyIndex: 1, key: 'key-2' },
    ]);
    assert.equal(result[0].game, first);
    assert.equal(result[1].game, second);
  }
});

test('entries104 matches any selected player once and preserves original indices', () => {
  const one = { id: 8, names: ['C', 'B'] };
  const both = { id: 4, names: ['A', 'B'] };
  const history = [{ id: 1, names: ['AA', ''] }, one, { id: 3 }, both];
  assert.deepEqual(entries({ history, historyFilterPlayers: ['A', '', 'B', 'B'] }), [
    { game: one, historyIndex: 1, key: 'key-8' },
    { game: both, historyIndex: 3, key: 'key-4' },
  ]);
});

test('entries104 returns no entries when no player matches', () => {
  const history = [{ id: 1, names: [] }, { id: 2, names: ['A'] }];
  assert.deepEqual(entries({ history, historyFilterPlayers: ['B'] }), []);
});

test('entries104 treats empty, missing and non-array history as empty', () => {
  for (const history of [[], undefined, null, { length: 1 }, 'invalid']) {
    assert.deepEqual(entries({ history }), []);
  }
});
