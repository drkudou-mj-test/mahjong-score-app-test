'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const declarations = html.match(/^  function dateOnly108\(value\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm) ?? [];
assert.equal(declarations.length, 1, 'expected one dateOnly108 declaration');

// Results can differ when v59DateOnly or v58DateOnly is available.
// Run in a fresh context without either delegate to test only the fallback.
const dateOnly108 = runInNewContext(`(${declarations[0]})`);

test('pads single-digit months and days', () => {
  assert.equal(dateOnly108('2026/1/5'), '2026/01/05');
});

test('strips the time from a date', () => {
  assert.equal(dateOnly108('2026/12/6 09:30'), '2026/12/06');
});

test('preserves an already formatted date', () => {
  assert.equal(dateOnly108('2026/12/06'), '2026/12/06');
});

test('preserves an empty string', () => {
  assert.equal(dateOnly108(''), '');
});

test('returns the first whitespace-delimited token when there is no date', () => {
  assert.equal(dateOnly108('unknown\tdate here'), 'unknown');
});
