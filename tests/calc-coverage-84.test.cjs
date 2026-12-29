'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const script = html.match(/<script id="v103-history-edit-final-lock-script">([\s\S]*?)<\/script>/);
assert.ok(script, 'expected the v103 script block');

const declarations = ['filterSet103', 'entries103'].map((name) => {
  const pattern = new RegExp('^  function ' + name + '\\(\\)\\{\\r?\\n[\\s\\S]*?^  \\}(?=\\r?$)', 'gm');
  const matches = script[1].match(pattern) ?? [];
  assert.equal(matches.length, 1, 'expected one ' + name + ' declaration in v103');
  return matches[0];
});

function loadEntries(state) {
  // Stub external state with test fixtures and historyEditGameKey with a synthetic key lookup.
  return runInNewContext(declarations.join('\n') + '\nentries103', {
    state,
    historyEditGameKey: (game) => game.testKey,
  });
}

test('entries103 returns no entries for missing, empty or non-array history', () => {
  for (const history of [undefined, [], null, 'bad', { length: 1 }]) {
    assert.deepEqual(Array.from(loadEntries({ history })()), []);
  }
});

test('entries103 keeps all games in order when no valid filter is selected', () => {
  const first = { testKey: 'k1' };
  const second = { testKey: 'k2', names: ['B'] };
  for (const historyFilterPlayers of [undefined, [], 'A', [null, '', false, 0]]) {
    const entries = loadEntries({ history: [first, second], historyFilterPlayers })();
    assert.deepEqual(structuredClone(entries), [
      { game: first, historyIndex: 0, key: 'k1' },
      { game: second, historyIndex: 1, key: 'k2' },
    ]);
    assert.equal(entries[0].game, first);
    assert.equal(entries[1].game, second);
  }
});

test('entries103 matches any selected name once and preserves original indices and keys', () => {
  const a = { names: ['X', 'A'], testKey: 'alpha' };
  const both = { names: ['B', 'A'], testKey: 'both' };
  const b = { names: ['B'], testKey: 'beta' };
  const entries = loadEntries({
    history: [{ names: ['AA', ''] }, a, {}, both, { names: null }, b],
    historyFilterPlayers: ['A', '', 'B', 'A'],
  })();
  assert.deepEqual(structuredClone(entries), [
    { game: a, historyIndex: 1, key: 'alpha' },
    { game: both, historyIndex: 3, key: 'both' },
    { game: b, historyIndex: 5, key: 'beta' },
  ]);
});

test('entries103 returns an empty list when no player matches', () => {
  const entries = loadEntries({ history: [{ names: [] }, { names: ['C'] }], historyFilterPlayers: ['A'] });
  assert.deepEqual(Array.from(entries()), []);
});
