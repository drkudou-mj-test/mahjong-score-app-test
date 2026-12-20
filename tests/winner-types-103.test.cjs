'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v103-history-edit-final-lock-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v103 script block');

const matches = block.match(/^  function winnerTypes103\(game, playerIndex\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm) ?? [];
assert.equal(matches.length, 1, 'expected one winnerTypes103 declaration in v103');

function loadWinnerTypes(stubs = {}) {
  // v59WinnerTypesForGame and winnerTypesForGame belong to other scripts.
  // Each test supplies external stubs or omits them to simulate unavailable helpers.
  return runInNewContext(matches[0] + '\nwinnerTypes103', stubs);
}

test('winnerTypes103 prefers v59 and passes the original game and index zero', () => {
  const game = { yakumanRecords: [] };
  const calls = [];
  const winnerTypes103 = loadWinnerTypes({
    v59WinnerTypesForGame(g, i) { calls.push(['v59', g, i]); return '国士無双'; },
    winnerTypesForGame() { calls.push(['legacy']); return '大三元'; },
  });
  assert.equal(winnerTypes103(game, 0), '国士無双');
  assert.deepEqual(calls, [['v59', game, 0]]);
  assert.equal(calls[0][1], game);
});

test('winnerTypes103 preserves an empty v59 result without trying the fallback', () => {
  let fallbackCalls = 0;
  const winnerTypes103 = loadWinnerTypes({
    v59WinnerTypesForGame: () => '',
    winnerTypesForGame() { fallbackCalls++; return '大三元'; },
  });
  assert.equal(winnerTypes103({}, 0), '');
  assert.equal(fallbackCalls, 0);
});

test('winnerTypes103 uses the legacy helper when v59 is absent', () => {
  const winnerTypes103 = loadWinnerTypes({ winnerTypesForGame: () => '四暗刻' });
  assert.equal(winnerTypes103({}, 1), '四暗刻');
});

test('winnerTypes103 retries with the same arguments after a v59 error', () => {
  const game = { names: ['A', 'B', 'C', 'D'] };
  const calls = [];
  const winnerTypes103 = loadWinnerTypes({
    v59WinnerTypesForGame(g, i) { calls.push(['v59', g, i]); throw new Error('v59 failed'); },
    winnerTypesForGame(g, i) { calls.push(['legacy', g, i]); return '大三元'; },
  });
  assert.equal(winnerTypes103(game, 3), '大三元');
  assert.deepEqual(calls, [['v59', game, 3], ['legacy', game, 3]]);
  assert.equal(calls[1][1], game);
});

test('winnerTypes103 returns a dash with no arguments or helpers', () => {
  assert.equal(loadWinnerTypes()(), '-');
});

test('winnerTypes103 returns a dash when both helpers reject invalid input', () => {
  const calls = [];
  const winnerTypes103 = loadWinnerTypes({
    v59WinnerTypesForGame() { calls.push('v59'); throw new TypeError('invalid game'); },
    winnerTypesForGame() { calls.push('legacy'); throw new RangeError('invalid index'); },
  });
  assert.equal(winnerTypes103(null, -1), '-');
  assert.deepEqual(calls, ['v59', 'legacy']);
});
