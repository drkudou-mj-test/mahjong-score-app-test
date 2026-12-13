'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v64-ux-confirm-bonus-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v64 script block');

const declarations = ['v64Fmt', 'v64MoneySigned'].map((name) => {
  const pattern = new RegExp(`^  function ${name}\\([^\\r\\n]*\\}(?=\\r?$)`, 'gm');
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, `expected one ${name} declaration in v64`);
  return matches[0];
});
const source = `${declarations.join('\n')}\nv64MoneySigned`;

test('v64MoneySigned passes rounded amounts to the shared formatter and adds a plus for gains', () => {
  const calls = [];
  const formatted = new Map([[1235, '1,235'], [-1234, '-1,234'], [0, '0'], [NaN, '0']]);
  // Stub the external fmt availability check and formatRoundedMoney helper from the main script.
  const v64MoneySigned = runInNewContext(source, {
    fmt() {
      assert.fail('fmt should only be checked for availability');
    },
    formatRoundedMoney(value) {
      calls.push(value);
      return formatted.get(value);
    },
  });

  assert.equal(v64MoneySigned('1234.5'), '+1,235');
  assert.equal(v64MoneySigned(-1234.5), '-1,234');
  assert.equal(v64MoneySigned(0.49), '0');
  assert.equal(v64MoneySigned('invalid'), '0');
  assert.deepEqual(calls, [1235, -1234, 0, NaN]);
});

// Leave the external formatting helpers absent to exercise the fallback.
const v64MoneySigned = runInNewContext(source, {});

test('v64MoneySigned falls back to signed integers without digit grouping', () => {
  assert.equal(v64MoneySigned(999.5), '+1000');
  assert.equal(v64MoneySigned(-999.51), '-1000');
});

test('v64MoneySigned uses the rounded amount to decide the sign at zero', () => {
  assert.equal(v64MoneySigned(0.49), '0');
  assert.equal(v64MoneySigned(0.5), '+1');
  assert.equal(v64MoneySigned(-0.5), '0');
  assert.equal(v64MoneySigned(-0.51), '-1');
});

test('v64MoneySigned displays zero for omitted and empty inputs', () => {
  assert.equal(v64MoneySigned(), '0');
  assert.equal(v64MoneySigned(null), '0');
  assert.equal(v64MoneySigned(''), '0');
});

test('v64MoneySigned displays unsigned zero for invalid inputs in the fallback', () => {
  assert.equal(v64MoneySigned('invalid'), '0');
  assert.equal(v64MoneySigned(NaN), '0');
});
