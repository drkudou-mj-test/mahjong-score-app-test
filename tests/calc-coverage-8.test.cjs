'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const declarations = [
  ['fmt101', /^  function fmt101\(value\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm],
  ['fmt108', /^  function fmt108\(value\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm],
  ['dateOnly101', /^  function dateOnly101\(value\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm],
].map(([name, pattern]) => {
  const matches = html.match(pattern) ?? [];
  assert.equal(matches.length, 1, `expected one ${name} declaration`);
  return matches[0];
});

// As in the dateOnly105 tests, the VM omits the delegate. Without fmt,
// these tests exercise only the fallback paths of fmt101 and fmt108.
const { fmt101, fmt108, dateOnly101 } = runInNewContext(
  `${declarations.join('\n')}\n({ fmt101, fmt108, dateOnly101 })`,
);

test('fmt101 fallback rounds to one decimal place around positive and negative ties', () => {
  assert.equal(fmt101(42), '42');
  assert.equal(fmt101(1.2), '1.2');
  assert.equal(fmt101(1.24), '1.2');
  assert.equal(fmt101(1.25), '1.3');
  assert.equal(fmt101(1.26), '1.3');
  assert.equal(fmt101(-1.24), '-1.2');
  assert.equal(fmt101(-1.25), '-1.2');
  assert.equal(fmt101(-1.26), '-1.3');
  assert.equal(fmt101(-0.04), '0');
  assert.equal(fmt101(' 12.375 '), '12.4');
});

test('fmt108 fallback preserves fractional digits after numeric conversion', () => {
  assert.equal(fmt108(42), '42');
  assert.equal(fmt108(1.2), '1.2');
  assert.equal(fmt108(1.26), '1.26');
  assert.equal(fmt108(-1.26), '-1.26');
  assert.equal(fmt108(-0.04), '-0.04');
  assert.equal(fmt108(' 12.375 '), '12.375');
});

for (const format of [fmt101, fmt108]) {
  test(`${format.name} fallback handles zero, missing values, and other input types`, () => {
    for (const value of [0, -0, null, undefined, '', false, NaN]) {
      assert.equal(format(value), '0', String(value));
    }
    assert.equal(format(true), '1');
    assert.equal(format('invalid'), 'NaN');
  });
}

test('dateOnly101 returns the first token separated by whitespace', () => {
  assert.equal(dateOnly101('2026/1/5 09:30'), '2026/1/5');
  assert.equal(dateOnly101('2026/1/5\t09:30'), '2026/1/5');
  assert.equal(dateOnly101('2026/1/5\n09:30'), '2026/1/5');
  assert.equal(dateOnly101('2026/1/5'), '2026/1/5');
});

test('dateOnly101 preserves the original text when the first token is empty', () => {
  assert.equal(dateOnly101(' 2026/1/5 09:30'), ' 2026/1/5 09:30');
  assert.equal(dateOnly101(' \t'), ' \t');
});

test('dateOnly101 handles missing values and coerces non-string inputs', () => {
  for (const value of ['', null, undefined, 0, false]) {
    assert.equal(dateOnly101(value), '', String(value));
  }
  assert.equal(dateOnly101(20260105), '20260105');
  assert.equal(dateOnly101(true), 'true');
});
