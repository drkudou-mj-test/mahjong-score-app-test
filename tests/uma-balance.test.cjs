'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const blocks = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)]
  .map((match) => match[1])
  .filter((block) => /^    function mjUmaBalance\(/m.test(block));
assert.equal(blocks.length, 1, 'expected one script block containing mjUmaBalance');

const declarations = [
  /^    function mjUmaBalance\(uma\)\s*\{\r?\n[\s\S]*?^    \}(?=\r?$)/gm,
  /^    function mjUmaBalanceMessage\(sum\)\s*\{\r?\n[\s\S]*?^    \}(?=\r?$)/gm,
].map((pattern) => {
  const matches = blocks[0].match(pattern) ?? [];
  assert.equal(matches.length, 1, `expected one declaration matching ${pattern}`);
  return matches[0];
});

// Both functions use only built-ins, so the VM needs no external stubs.
const source = declarations.join('\n') + '\n({ mjUmaBalance, mjUmaBalanceMessage })';
const { mjUmaBalance, mjUmaBalanceMessage } = runInNewContext(source, {});

test('mjUmaBalance accepts zero-sum uma including numeric strings', () => {
  assert.deepEqual({ ...mjUmaBalance(['20', 10, -10, '-20']) }, { sum: 0, balanced: true });
});

test('mjUmaBalance checks the rounded sum at the half-tenth boundary', () => {
  assert.deepEqual({ ...mjUmaBalance([0.049]) }, { sum: 0, balanced: true });
  assert.deepEqual({ ...mjUmaBalance([0.05]) }, { sum: 0.1, balanced: false });
  assert.deepEqual({ ...mjUmaBalance([-0.05]) }, { sum: -0, balanced: true });
  assert.deepEqual({ ...mjUmaBalance([-0.051]) }, { sum: -0.1, balanced: false });
});

test('mjUmaBalance treats missing, empty and non-array input as zero', () => {
  for (const input of [undefined, [], ['', null, undefined, 0], '20']) {
    assert.deepEqual({ ...mjUmaBalance(input) }, { sum: 0, balanced: true });
  }
});

test('mjUmaBalance rejects a non-numeric entry in an array', () => {
  assert.deepEqual({ ...mjUmaBalance([10, -10, 'invalid']) }, { sum: NaN, balanced: false });
});

test('mjUmaBalanceMessage formats positive, negative and zero sums', () => {
  for (const [sum, display] of [[1.2, '+1.2'], [-1.2, '-1.2'], [0, '0']]) {
    assert.equal(
      mjUmaBalanceMessage(sum),
      `ウマの合計が0になっていません（現在 ${display}）。合計が0になるよう直してください`,
    );
  }
});
