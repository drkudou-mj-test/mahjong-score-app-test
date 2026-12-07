'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const declarations = [
  ['normalizeDate107', /^  function normalizeDate107\(value\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm],
  ['day107', /^  function day107\(value\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm],
  ['dateOnly105', /^  function dateOnly105\(value\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm],
].map(([name, pattern]) => {
  const matches = html.match(pattern) ?? [];
  assert.equal(matches.length, 1, `expected one ${name} declaration`);
  return matches[0];
});

// v59DateOnly and v58DateOnly are scoped to their respective IIFEs.
// As in history-date-only.test.cjs, the VM omits both delegates to test only the fallback.
const { normalizeDate107, day107, dateOnly105 } = runInNewContext(
  `${declarations.join('\n')}\n({ normalizeDate107, day107, dateOnly105 })`,
);

test('normalizeDate107 pads month and day independently', () => {
  assert.equal(normalizeDate107('2026/1/1'), '2026/01/01');
  assert.equal(normalizeDate107('2026/9/10'), '2026/09/10');
  assert.equal(normalizeDate107('2026/10/9'), '2026/10/09');
  assert.equal(normalizeDate107('2026/12/31'), '2026/12/31');
});

test('normalizeDate107 preserves matched time and discards surrounding text', () => {
  assert.equal(normalizeDate107('2026/12/6 09:30'), '2026/12/06 09:30');
  assert.equal(normalizeDate107('2026/1/5\t7:08:09'), '2026/01/05 7:08:09');
  assert.equal(normalizeDate107('  played 2026/9/3 23:59:59 closed  '), '2026/09/03 23:59:59');
  assert.equal(normalizeDate107('2026/1/5 7:8'), '2026/01/05');
});

test('normalizeDate107 uses the first token or the original text when the first token is empty', () => {
  assert.equal(normalizeDate107('unknown\tdate here'), 'unknown');
  assert.equal(normalizeDate107('2026-01-05 09:30'), '2026-01-05');
  assert.equal(normalizeDate107('  unknown date'), '  unknown date');
  assert.equal(normalizeDate107(' \t'), ' \t');
});

test('day107 returns the normalized date without the time', () => {
  assert.equal(day107('2026/1/1'), '2026/01/01');
  assert.equal(day107('2026/12/6 09:30'), '2026/12/06');
  assert.equal(day107('  played 2026/9/3 23:59:59 closed  '), '2026/09/03');
});

test('day107 returns the first token of the fallback text', () => {
  assert.equal(day107('unknown\tdate here'), 'unknown');
  assert.equal(day107('  unknown date'), '');
  assert.equal(day107(' \t'), '');
});

test('dateOnly105 fallback pads dates and extracts the first match', () => {
  assert.equal(dateOnly105('2026/1/1'), '2026/01/01');
  assert.equal(dateOnly105('2026/9/10'), '2026/09/10');
  assert.equal(dateOnly105('2026/10/9'), '2026/10/09');
  assert.equal(dateOnly105('2026/12/31'), '2026/12/31');
  assert.equal(dateOnly105('played 2026/9/3 then 2026/12/31'), '2026/09/03');
  assert.equal(dateOnly105('2026/1/5\t7:08:09'), '2026/01/05');
});

test('dateOnly105 fallback uses the first token or the original text when the first token is empty', () => {
  assert.equal(dateOnly105('unknown\tdate here'), 'unknown');
  assert.equal(dateOnly105('2026-01-05 09:30'), '2026-01-05');
  assert.equal(dateOnly105('  unknown date'), '  unknown date');
  assert.equal(dateOnly105(' \t'), ' \t');
});

for (const dateFunction of [normalizeDate107, day107, dateOnly105]) {
  test(`${dateFunction.name} handles missing values and coerces non-string inputs`, () => {
    for (const value of ['', null, undefined, 0, false]) {
      assert.equal(dateFunction(value), '', String(value));
    }
    assert.equal(dateFunction(20260105), '20260105');
    assert.equal(dateFunction(true), 'true');
    assert.equal(dateFunction(['2026/1/5']), '2026/01/05');
  });
}
