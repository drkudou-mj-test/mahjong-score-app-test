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
  /^  function mapIndex80\(index, a, b\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
].map((pattern) => {
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, `expected one v80 declaration matching ${pattern}`);
  return matches[0];
});

// Both functions use only their arguments and standard JS built-ins, so no stubs are needed.
const { swapInArray80, mapIndex80 } = runInNewContext(
  declarations.join('\n') + '\n({ swapInArray80, mapIndex80 })',
);

test('swapInArray80 exchanges the first and last seats in place', () => {
  const seats = ['東', '南', '西', '北'];
  swapInArray80(seats, 0, 3);
  assert.deepEqual(seats, ['北', '南', '西', '東']);
});

test('swapInArray80 leaves a seat unchanged when swapped with itself', () => {
  const seats = ['東'];
  swapInArray80(seats, 0, 0);
  assert.deepEqual(seats, ['東']);
});

test('swapInArray80 ignores negative and past-the-end positions', () => {
  for (const [a, b] of [[-1, 1], [0, -1], [2, 1], [0, 2]]) {
    const seats = ['東', '南'];
    swapInArray80(seats, a, b);
    assert.deepEqual(seats, ['東', '南'], `positions ${a} and ${b}`);
  }
});

test('swapInArray80 ignores empty arrays and non-array inputs', () => {
  const empty = [];
  swapInArray80(empty, 0, 1);
  assert.deepEqual(empty, []);

  const arrayLike = { 0: '東', 1: '南', length: 2 };
  swapInArray80(arrayLike, 0, 1);
  assert.deepEqual(arrayLike, { 0: '東', 1: '南', length: 2 });
  assert.doesNotThrow(() => swapInArray80(null, 0, 1));
});

test('mapIndex80 maps both swapped seats and preserves the other seats', () => {
  assert.equal(mapIndex80(0, 0, 3), 3);
  assert.equal(mapIndex80(3, 0, 3), 0);
  assert.equal(mapIndex80(1, 0, 3), 1);
  assert.equal(mapIndex80(2, 0, 3), 2);
  assert.equal(mapIndex80(1, 1, 1), 1);
});

test('mapIndex80 converts numeric strings and the empty string before mapping', () => {
  assert.equal(mapIndex80('3', 0, 3), 0);
  assert.equal(mapIndex80('2', 0, 3), 2);
  assert.equal(mapIndex80('', 0, 3), 3);
});

test('mapIndex80 returns converted non-integers without mapping', () => {
  assert.equal(mapIndex80('1.5', 1.5, 3), 1.5);
  assert.equal(mapIndex80('invalid', 0, 3), NaN);
  assert.equal(mapIndex80(undefined, 0, 3), NaN);
});
