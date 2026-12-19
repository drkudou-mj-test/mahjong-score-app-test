'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v80-input-wind-history-delete-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v80 script block');
const matches = block.match(/^  function winnerTypes80\(game, playerIndex\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm) ?? [];
assert.equal(matches.length, 1, 'expected one winnerTypes80 declaration in v80');

function loadWinnerTypes80(sandbox = {}) {
  // v59WinnerTypesForGame belongs to another script. Tests stub it or omit it to check the fallback.
  return runInNewContext(matches[0] + '\nwinnerTypes80', sandbox);
}

test('winnerTypes80 forwards the game and first or last seat and returns the helper text', () => {
  const game = { yakumanRecords: [{ winner: 0, name: '大三元' }, { winner: 3, name: '四暗刻' }] };
  const calls = [];
  const winnerTypes80 = loadWinnerTypes80({
    v59WinnerTypesForGame(...args) {
      calls.push(args);
      return args[1] === 0 ? '大三元' : '四暗刻';
    },
  });
  assert.equal(winnerTypes80(game, 0), '大三元');
  assert.equal(winnerTypes80(game, 3), '四暗刻');
  assert.deepEqual(calls, [[game, 0], [game, 3]]);
  for (const [received] of calls) assert.equal(received, game);
});

test('winnerTypes80 preserves an empty helper result for an empty record list', () => {
  const winnerTypes80 = loadWinnerTypes80({ v59WinnerTypesForGame: () => '' });
  assert.equal(winnerTypes80({ yakumanRecords: [] }, 0), '');
});

test('winnerTypes80 returns a dash when the helper is missing or not callable', () => {
  for (const sandbox of [{}, { v59WinnerTypesForGame: 'invalid' }]) {
    assert.equal(loadWinnerTypes80(sandbox)({}, 0), '-');
  }
});

test('winnerTypes80 returns a dash when the helper throws on invalid input', () => {
  const calls = [];
  const winnerTypes80 = loadWinnerTypes80({
    v59WinnerTypesForGame(...args) {
      calls.push(args);
      throw new TypeError('invalid game');
    },
  });
  assert.equal(winnerTypes80(null, -1), '-');
  assert.deepEqual(calls, [[null, -1]]);
});
