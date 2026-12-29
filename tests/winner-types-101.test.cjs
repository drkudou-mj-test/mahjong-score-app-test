'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v101-history-edit-target-fix-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v101 script block');
const declarations = block.match(/^  function winnerTypes101\(game, playerIndex\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm) ?? [];
assert.equal(declarations.length, 1, 'expected one winnerTypes101 declaration');

// v59WinnerTypesForGame と winnerTypesForGame は別ブロックの外部依存。
// 各ケースでスタブを渡し、省略した関数は未定義のままにする。
function loadWinnerTypes(stubs = {}) {
  return runInNewContext(declarations[0] + '\nwinnerTypes101', stubs);
}

const game = { names: ['A', 'B', 'C', 'D'] };

test('winnerTypes101 prefers v59 and forwards player index zero', () => {
  const calls = [];
  const winnerTypes = loadWinnerTypes({
    v59WinnerTypesForGame(...args) { calls.push(args); return '大三元'; },
    winnerTypesForGame() { calls.push('legacy'); return '四暗刻'; },
  });
  assert.equal(winnerTypes(game, 0), '大三元');
  assert.deepEqual(calls, [[game, 0]]);
});

test('winnerTypes101 preserves an empty v59 result', () => {
  const winnerTypes = loadWinnerTypes({
    v59WinnerTypesForGame: () => '',
    winnerTypesForGame: () => '四暗刻',
  });
  assert.equal(winnerTypes({}, 0), '');
});

test('winnerTypes101 uses the legacy helper when v59 is missing', () => {
  const winnerTypes = loadWinnerTypes({ winnerTypesForGame: () => '国士無双' });
  assert.equal(winnerTypes(game, 1), '国士無双');
});

test('winnerTypes101 retries with the same game and last player when v59 throws', () => {
  const calls = [];
  const winnerTypes = loadWinnerTypes({
    v59WinnerTypesForGame() { calls.push('v59'); throw new Error('v59 failed'); },
    winnerTypesForGame(...args) { calls.push(args); return '四暗刻'; },
  });
  assert.equal(winnerTypes(game, 3), '四暗刻');
  assert.deepEqual(calls, ['v59', [game, 3]]);
});

test('winnerTypes101 returns a dash without helpers or arguments', () => {
  assert.equal(loadWinnerTypes()(), '-');
});

test('winnerTypes101 returns a dash when both helpers reject invalid input', () => {
  const reject = () => { throw new TypeError('invalid game'); };
  const winnerTypes = loadWinnerTypes({
    v59WinnerTypesForGame: reject,
    winnerTypesForGame: reject,
  });
  assert.equal(winnerTypes(null, -1), '-');
});
