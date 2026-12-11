'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v64-ux-confirm-bonus-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v64 script block');

const names = ['v64Fmt', 'v64Money'];
const declarations = names.map((name) => {
  const pattern = new RegExp(`^  function ${name}\\([^\\r\\n]*\\}(?=\\r?$)`, 'gm');
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, `expected one ${name} declaration in v64`);
  return matches[0];
});
const source = `${declarations.join('\n')}\n[${names.join(', ')}]`;

test('both v64 money functions pass the original value to the shared formatter', () => {
  const formatted = '1,235';
  const calls = [];
  // Stub the external fmt guard and formatRoundedMoney helper from the main script.
  const functions = runInNewContext(source, {
    fmt() {
      assert.fail('fmt should only be checked for availability');
    },
    formatRoundedMoney(value) {
      calls.push(value);
      return formatted;
    },
  });

  for (const format of functions) {
    assert.equal(format('1234.5'), formatted);
  }
  assert.deepEqual(calls, ['1234.5', '1234.5']);
});

// Omit the external formatting dependencies to exercise the fallback.
const fallbackFunctions = runInNewContext(source, {});

test('the fallback rounds around half-integer boundaries and omits grouping', () => {
  for (const format of fallbackFunctions) {
    assert.equal(format(999.49), '999');
    assert.equal(format('999.5'), '1000');
    assert.equal(format(-999.5), '-999');
    assert.equal(format(-999.51), '-1000');
    assert.equal(format(-0.5), '0');
  }
});

test('the fallback displays zero for missing and empty values', () => {
  for (const format of fallbackFunctions) {
    assert.equal(format(), '0');
    assert.equal(format(null), '0');
    assert.equal(format(''), '0');
    assert.equal(format(0), '0');
  }
});

test('the fallback distinguishes invalid text from a falsy NaN input', () => {
  for (const format of fallbackFunctions) {
    assert.equal(format('invalid'), 'NaN');
    assert.equal(format(NaN), '0');
  }
});
