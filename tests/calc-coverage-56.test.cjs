'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v81-last-history-delete-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v81 script block');

const declarations = block.match(/^  function winnerTypes81\(game, playerIndex\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm) ?? [];
assert.equal(declarations.length, 1, 'expected one winnerTypes81 declaration in v81');

function loadWinnerTypes81(sandbox = {}) {
  // v59WinnerTypesForGame belongs to another script. Tests supply a stub or omit it.
  return runInNewContext(declarations[0] + '\nwinnerTypes81', sandbox);
}

test('winnerTypes81 forwards the same game and player index for the first and last seats', () => {
  const game = { names: ['A', 'B', 'C', 'D'] };
  const calls = [];
  const winnerTypes81 = loadWinnerTypes81({
    v59WinnerTypesForGame(receivedGame, index) {
      calls.push([receivedGame, index]);
      return '大三元・字一色';
    },
  });

  assert.equal(winnerTypes81(game, 0), '大三元・字一色');
  assert.equal(winnerTypes81(game, 3), '大三元・字一色');
  assert.deepEqual(calls.map(([, index]) => index), [0, 3]);
  for (const [receivedGame] of calls) assert.equal(receivedGame, game);
});

test('winnerTypes81 preserves an empty result for an empty game', () => {
  const winnerTypes81 = loadWinnerTypes81({ v59WinnerTypesForGame: () => '' });
  assert.equal(winnerTypes81({}, 0), '');
});

test('winnerTypes81 returns a dash when the helper is missing or not callable', () => {
  assert.equal(loadWinnerTypes81()({}, 0), '-');
  assert.equal(loadWinnerTypes81({ v59WinnerTypesForGame: 'invalid' })({}, 0), '-');
});

test('winnerTypes81 returns a dash when the helper throws on invalid input', () => {
  let received;
  const winnerTypes81 = loadWinnerTypes81({
    v59WinnerTypesForGame(...args) {
      received = args;
      throw new TypeError('invalid game');
    },
  });

  assert.equal(winnerTypes81(null, -1), '-');
  assert.deepEqual(received, [null, -1]);
});
