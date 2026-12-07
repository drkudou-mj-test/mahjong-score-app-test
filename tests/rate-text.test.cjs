'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const declarations = html.match(/^  function rateText\([^\r\n]*\)\s*\{[^\r\n]*\}(?=\r?$)/gm) ?? [];
assert.equal(declarations.length, 1, 'expected one rateText declaration');

// rateText delegates to rate when it is available in scope. As in the
// dateOnly105 tests, the VM omits the delegate to exercise only the fallback.
const rateText = runInNewContext(`${declarations[0]}\nrateText`);

test('rateText formats whole percentages without a decimal digit', () => {
  assert.equal(rateText(1, 4), '25%');
  assert.equal(rateText(0, 5), '0%');
  assert.equal(rateText(5, 5), '100%');
});

test('rateText rounds fractional percentages to one decimal place', () => {
  assert.equal(rateText(1, 3), '33.3%');
  assert.equal(rateText(2, 3), '66.7%');
});

test('rateText returns 0% for a zero or omitted denominator', () => {
  assert.equal(rateText(5, 0), '0%');
  assert.equal(rateText(5), '0%');
});
