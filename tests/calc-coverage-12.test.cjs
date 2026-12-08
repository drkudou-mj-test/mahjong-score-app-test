'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const declarations = [
  ['fmtV100', /^  function fmtV100\(value\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm],
  ['dateOnly103', /^  function dateOnly103\(value\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm],
  ['dateOnly104', /^  function dateOnly104\(value\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm],
].map(([name, pattern]) => {
  const matches = html.match(pattern) ?? [];
  assert.equal(matches.length, 1, 'expected one ' + name + ' declaration');
  return matches[0];
});

// As in the dateOnly105 tests, the VM omits the delegates. Without fmt,
// v59DateOnly, and v58DateOnly, all three functions exercise only their fallbacks.
const { fmtV100, dateOnly103, dateOnly104 } = runInNewContext(
  declarations.join('\n') + '\n({ fmtV100, dateOnly103, dateOnly104 })',
);

test('fmtV100 fallback formats integers and rounds to one decimal place', () => {
  assert.equal(fmtV100(12), '12');
  assert.equal(fmtV100(12.3), '12.3');
  assert.equal(fmtV100(1.24), '1.2');
  assert.equal(fmtV100(1.25), '1.3');
  assert.equal(fmtV100(1.26), '1.3');
  assert.equal(fmtV100(-1.24), '-1.2');
  assert.equal(fmtV100(-1.25), '-1.2');
  assert.equal(fmtV100(-1.26), '-1.3');
  assert.equal(fmtV100(-0.04), '0');
});

test('fmtV100 fallback formats omitted and falsy inputs as zero', () => {
  assert.equal(fmtV100(), '0');
  for (const value of [0, null, undefined, '', false, NaN]) {
    assert.equal(fmtV100(value), '0', String(value));
  }
});

test('fmtV100 fallback converts truthy non-number inputs', () => {
  assert.equal(fmtV100(' 1.26 '), '1.3');
  assert.equal(fmtV100(true), '1');
  assert.equal(fmtV100('invalid'), 'NaN');
});

for (const dateOnly of [dateOnly103, dateOnly104]) {
  const name = dateOnly.name;

  test(name + ' fallback takes the first whitespace-delimited token', () => {
    assert.equal(dateOnly('2026/01/05 09:30'), '2026/01/05');
    assert.equal(dateOnly('2026/01/05'), '2026/01/05');
    assert.equal(dateOnly('2026/01/05\t\n09:30'), '2026/01/05');
    assert.equal(dateOnly('2026-01-05T09:30'), '2026-01-05T09:30');
  });

  test(name + ' fallback preserves the text when the first token is empty', () => {
    assert.equal(dateOnly(' 2026/01/05 09:30'), ' 2026/01/05 09:30');
    assert.equal(dateOnly('\t2026/01/05'), '\t2026/01/05');
    assert.equal(dateOnly(' \t'), ' \t');
  });

  test(name + ' fallback returns empty text for omitted and falsy inputs', () => {
    assert.equal(dateOnly(), '');
    for (const value of ['', null, undefined, 0, false, NaN]) {
      assert.equal(dateOnly(value), '', String(value));
    }
  });

  test(name + ' fallback converts truthy non-string inputs to text', () => {
    assert.equal(dateOnly(20260105), '20260105');
    assert.equal(dateOnly(true), 'true');
    assert.equal(dateOnly(['2026/01/05 09:30']), '2026/01/05');
  });
}
