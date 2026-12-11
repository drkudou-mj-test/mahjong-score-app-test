'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v57-detail-history-compact-fix-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v57 script block');

const declarations = block.match(/^  function v57Multiplier\(record\)\s*\{[^\r\n]*\}(?=\r?$)/gm) ?? [];
assert.equal(declarations.length, 1, 'expected one v57Multiplier declaration in v57');

// The function uses only VM built-ins (Math and Number), so no external stubs are needed.
const v57Multiplier = runInNewContext(declarations[0] + '\nv57Multiplier');

test('v57Multiplier prefers multiplier and converts numeric strings', () => {
  assert.equal(v57Multiplier({ multiplier: 3, double: 2 }), 3);
  assert.equal(v57Multiplier({ multiplier: '2.5' }), 2.5);
});

test('v57Multiplier falls back to double when multiplier is falsy', () => {
  assert.equal(v57Multiplier({ double: 2 }), 2);
  assert.equal(v57Multiplier({ multiplier: 0, double: '3' }), 3);
  assert.equal(v57Multiplier({ multiplier: '', double: 2 }), 2);
});

test('v57Multiplier defaults to one for empty records and fields', () => {
  assert.equal(v57Multiplier(), 1);
  assert.equal(v57Multiplier(null), 1);
  assert.equal(v57Multiplier({}), 1);
  assert.equal(v57Multiplier({ multiplier: '', double: 0 }), 1);
});

test('v57Multiplier clamps selected values below one and preserves one', () => {
  assert.equal(v57Multiplier({ multiplier: -2, double: 3 }), 1);
  assert.equal(v57Multiplier({ multiplier: '0', double: 3 }), 1);
  assert.equal(v57Multiplier({ double: 0.5 }), 1);
  assert.equal(v57Multiplier({ multiplier: 1, double: 3 }), 1);
});

test('v57Multiplier returns NaN for a selected nonnumeric string', () => {
  assert.equal(v57Multiplier({ multiplier: 'invalid', double: 2 }), NaN);
  assert.equal(v57Multiplier({ double: 'invalid' }), NaN);
});
