'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v80-input-wind-history-delete-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v80 script block');

const declarations = [
  /^  function swapInArray80\(arr, a, b\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
  /^  function swapObjectRows80\(obj, a, b\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
].map((pattern) => {
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, `expected one v80 declaration matching ${pattern}`);
  return matches[0];
});

// Both declarations use only built-ins, so no external dependencies need stubs.
const swapObjectRows80 = runInNewContext(declarations.join('\n') + '\nswapObjectRows80');

test('swapObjectRows80 swaps the first and last seats in each array in place', () => {
  const shugi = [7, 0, -2, 4];
  const yakitori = [false, true, true, true];
  const extra = { shugi, yakitori, memo: 'keep', nested: { values: [1, 2, 3, 4] }, empty: null };

  swapObjectRows80(extra, 0, 3);

  assert.deepEqual(extra, {
    shugi: [4, 0, -2, 7],
    yakitori: [true, true, true, false],
    memo: 'keep',
    nested: { values: [1, 2, 3, 4] },
    empty: null,
  });
  assert.equal(extra.shugi, shugi);
  assert.equal(extra.yakitori, yakitori);
});

test('swapObjectRows80 skips rows too short for the requested seats', () => {
  const extra = { full: [10, 20, 30], short: [40, 50], empty: [] };

  swapObjectRows80(extra, 2, 0);

  assert.deepEqual(extra, { full: [30, 20, 10], short: [40, 50], empty: [] });
});

test('swapObjectRows80 leaves rows unchanged for equal seats or out-of-range indices', () => {
  for (const [a, b] of [[1, 1], [-1, 0], [0, -1], [3, 0], [0, 3]]) {
    const extra = { values: [10, 20, 30] };

    swapObjectRows80(extra, a, b);

    assert.deepEqual(extra, { values: [10, 20, 30] }, `seats ${a}, ${b}`);
  }
});

test('swapObjectRows80 leaves inherited and non-enumerable rows unchanged', () => {
  const inherited = [1, 2];
  const hidden = [3, 4];
  const extra = Object.create({ inherited });
  Object.defineProperty(extra, 'hidden', { value: hidden });
  extra.visible = [5, 6];

  swapObjectRows80(extra, 0, 1);

  assert.deepEqual(extra.visible, [6, 5]);
  assert.deepEqual(inherited, [1, 2]);
  assert.deepEqual(hidden, [3, 4]);
});

test('swapObjectRows80 accepts an empty object and ignores non-object inputs', () => {
  const empty = {};
  swapObjectRows80(empty, 0, 1);
  assert.deepEqual(empty, {});

  for (const input of [undefined, null, false, 0, 42, '', 'invalid']) {
    assert.doesNotThrow(() => swapObjectRows80(input, 0, 1));
  }
});
