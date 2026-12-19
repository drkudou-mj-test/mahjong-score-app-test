'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v82-history-delete-persist-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v82 script block');

const matches = block.match(/^  function winnerTypes82\(game, playerIndex\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm) ?? [];
assert.equal(matches.length, 1, 'expected one winnerTypes82 declaration in v82');

function loadWinnerTypes82(sandbox = {}) {
  // v59WinnerTypesForGame belongs to another script block. Tests supply a stub or omit it.
  return runInNewContext(matches[0] + '\nwinnerTypes82', sandbox);
}

test('winnerTypes82 passes the original game and player index to v59 once per call', () => {
  const game = { yakumanRecords: [] };
  const calls = [];
  const winnerTypes82 = loadWinnerTypes82({
    v59WinnerTypesForGame(...args) {
      calls.push(args);
      return '大三元・四暗刻';
    },
  });
  for (const index of [0, 3]) {
    assert.equal(winnerTypes82(game, index), '大三元・四暗刻');
  }
  assert.deepEqual(calls, [[game, 0], [game, 3]]);
  for (const [received] of calls) assert.equal(received, game);
});

test('winnerTypes82 preserves an empty result from v59', () => {
  const winnerTypes82 = loadWinnerTypes82({ v59WinnerTypesForGame: () => '' });
  assert.equal(winnerTypes82({ yakumanRecords: [] }, 0), '');
});

test('winnerTypes82 returns a dash when v59 is missing or not callable', () => {
  assert.equal(loadWinnerTypes82()({}, 0), '-');
  const winnerTypes82 = loadWinnerTypes82({ v59WinnerTypesForGame: 'invalid' });
  assert.equal(winnerTypes82({}, 0), '-');
});

test('winnerTypes82 returns a dash when v59 throws on invalid input', () => {
  const winnerTypes82 = loadWinnerTypes82({
    v59WinnerTypesForGame() { throw new TypeError('invalid game'); },
  });
  assert.equal(winnerTypes82(null, -1), '-');
});
