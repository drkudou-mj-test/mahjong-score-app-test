'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v63-streak-settlement-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v63 streak settlement script block');

const declarations = block.match(/^  function v63MoneySigned\(value\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm) ?? [];
assert.equal(declarations.length, 1, 'expected one v63MoneySigned declaration in v63');

function checkMoneySigned(input, rounded, formatted, expected) {
  const calls = [];
  const moneySigned = runInNewContext(declarations[0] + '\nv63MoneySigned', {
    // fmt is defined outside the v63 block. Stub it with the expected display text.
    fmt(value) {
      calls.push(value);
      return formatted;
    },
  });

  assert.equal(moneySigned(input), expected);
  assert.deepEqual(calls, [rounded]);
}

test('v63MoneySigned prefixes positive amounts and preserves formatter output', () => {
  checkMoneySigned('1234.5', 1235, '1,235', '+1,235');
});

test('v63MoneySigned rounds negative amounts without adding a plus sign', () => {
  checkMoneySigned(-1.5, -1, '-1', '-1');
  checkMoneySigned(-1.51, -2, '-2', '-2');
});

test('v63MoneySigned only adds a plus sign after rounding above zero', () => {
  checkMoneySigned(0.49, 0, '0', '0');
  checkMoneySigned(0.5, 1, '1', '+1');
  checkMoneySigned(-0.5, -0, '0', '0');
});

test('v63MoneySigned treats empty inputs as zero', () => {
  for (const input of [undefined, null, '']) {
    checkMoneySigned(input, 0, '0', '0');
  }
});

test('v63MoneySigned passes NaN from invalid numeric text to the formatter', () => {
  checkMoneySigned('invalid', NaN, '0', '0');
});
