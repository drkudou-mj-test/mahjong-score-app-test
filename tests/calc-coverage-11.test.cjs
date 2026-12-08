'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const declarations = [
  ['historyDateLabelFromText', /^function historyDateLabelFromText\(text\)\s*\{\r?\n[\s\S]*?^\}(?=\r?$)/gm],
  ['dateOnly80', /^  function dateOnly80\(value\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm],
  ['dateOnly81', /^  function dateOnly81\(value\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm],
  ['dateOnly82', /^  function dateOnly82\(value\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm],
].map(([name, pattern]) => {
  const matches = html.match(pattern) ?? [];
  assert.equal(matches.length, 1, 'expected one ' + name + ' declaration');
  return matches[0];
});

// As in the dateOnly105 tests, the VM omits v59DateOnly and v58DateOnly.
// All three functions exercise only their fallback to historyDateLabelFromText.
const { dateOnly80, dateOnly81, dateOnly82 } = runInNewContext(
  declarations.join('\n') + '\n({ dateOnly80, dateOnly81, dateOnly82 })',
);

for (const dateOnly of [dateOnly80, dateOnly81, dateOnly82]) {
  const name = dateOnly.name;

  test(name + ' fallback returns the first ten characters of a leading YYYY/MM/DD date', () => {
    assert.equal(dateOnly('2026/01/05 09:30'), '2026/01/05');
    assert.equal(dateOnly('2026/12/31'), '2026/12/31');
    assert.equal(dateOnly('2026/01/05T09:30'), '2026/01/05');
    assert.equal(dateOnly('2026/00/99suffix'), '2026/00/99');
  });

  test(name + ' fallback splits other text only at the first ASCII space', () => {
    assert.equal(dateOnly('2026/1/05 09:30'), '2026/1/05');
    assert.equal(dateOnly('2026/01/5 09:30'), '2026/01/5');
    assert.equal(dateOnly('2026/1/5\t09:30'), '2026/1/5\t09:30');
    assert.equal(dateOnly('played 2026/01/05'), 'played');
    assert.equal(dateOnly('2026-01-05 09:30'), '2026-01-05');
    assert.equal(dateOnly(' 2026/01/05'), '');
    assert.equal(dateOnly(' '), '');
    assert.equal(dateOnly('unknown\tdate here'), 'unknown\tdate');
  });

  test(name + ' fallback uses the missing-date label for omitted and falsy values', () => {
    assert.equal(dateOnly(), '日付なし');
    for (const value of ['', null, undefined, 0, false, NaN]) {
      assert.equal(dateOnly(value), '日付なし', String(value));
    }
  });

  test(name + ' fallback converts truthy non-string inputs to text before extracting the date', () => {
    assert.equal(dateOnly(20260105), '20260105');
    assert.equal(dateOnly(true), 'true');
    assert.equal(dateOnly(['2026/01/05T09:30']), '2026/01/05');
  });
}
