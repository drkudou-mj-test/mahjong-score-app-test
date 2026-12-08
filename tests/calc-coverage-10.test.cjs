'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const declarations = [
  ['fmt104', /^  function fmt104\(value\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm],
  ['dateOnly106', /^  function dateOnly106\(value\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm],
  ['esc77', /^  function esc77\(s\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm],
].map(([name, pattern]) => {
  const matches = html.match(pattern) ?? [];
  assert.equal(matches.length, 1, `expected one ${name} declaration`);
  return matches[0];
});

// As in the dateOnly105 tests, the VM omits the delegates. Without fmt,
// v59DateOnly, and v58DateOnly, only the fmt104 and dateOnly106 fallbacks run.
const { fmt104, dateOnly106, esc77 } = runInNewContext(
  `${declarations.join('\n')}\n({ fmt104, dateOnly106, esc77 })`,
);

test('fmt104 fallback rounds to one decimal place around positive and negative ties', () => {
  assert.equal(fmt104(42), '42');
  assert.equal(fmt104(1.2), '1.2');
  assert.equal(fmt104(1.24), '1.2');
  assert.equal(fmt104(1.25), '1.3');
  assert.equal(fmt104(1.26), '1.3');
  assert.equal(fmt104(-1.24), '-1.2');
  assert.equal(fmt104(-1.25), '-1.2');
  assert.equal(fmt104(-1.26), '-1.3');
  assert.equal(fmt104(-0.04), '0');
});

test('fmt104 fallback handles zero, missing values, and numeric coercion', () => {
  for (const value of [0, -0, null, '', false, NaN]) {
    assert.equal(fmt104(value), '0', String(value));
  }
  assert.equal(fmt104(), '0');
  assert.equal(fmt104(' 12.375 '), '12.4');
  assert.equal(fmt104(true), '1');
  assert.equal(fmt104('invalid'), 'NaN');
});

test('dateOnly106 fallback extracts the first slash date and pads month and day', () => {
  assert.equal(dateOnly106('2026/1/5 09:30'), '2026/01/05');
  assert.equal(dateOnly106('2026/9/10'), '2026/09/10');
  assert.equal(dateOnly106('2026/10/9'), '2026/10/09');
  assert.equal(dateOnly106('2026/12/31'), '2026/12/31');
  assert.equal(dateOnly106('  played 2026/9/3 then 2026/12/31'), '2026/09/03');
});

test('dateOnly106 fallback uses the first token or preserves text with leading whitespace', () => {
  assert.equal(dateOnly106('unknown\tdate here'), 'unknown');
  assert.equal(dateOnly106('2026-01-05 09:30'), '2026-01-05');
  assert.equal(dateOnly106('  unknown date'), '  unknown date');
  assert.equal(dateOnly106(' \t'), ' \t');
});

test('dateOnly106 fallback handles missing values and coerces non-string inputs', () => {
  for (const value of ['', null, 0, false]) {
    assert.equal(dateOnly106(value), '', String(value));
  }
  assert.equal(dateOnly106(), '');
  assert.equal(dateOnly106(20260105), '20260105');
  assert.equal(dateOnly106(true), 'true');
  assert.equal(dateOnly106(['2026/1/5']), '2026/01/05');
});

test('esc77 replaces each of the five special characters', () => {
  assert.equal(esc77('&'), '&amp;');
  assert.equal(esc77('<'), '&lt;');
  assert.equal(esc77('>'), '&gt;');
  assert.equal(esc77('"'), '&quot;');
  assert.equal(esc77("'"), '&#39;');
});

test('esc77 escapes mixed text and preserves ordinary text', () => {
  assert.equal(
    esc77('<a title="A&B">\'x\'</a>'),
    '&lt;a title=&quot;A&amp;B&quot;&gt;&#39;x&#39;&lt;/a&gt;',
  );
  assert.equal(esc77('&amp;'), '&amp;amp;');
  assert.equal(esc77('plain text'), 'plain text');
});

test('esc77 handles empty, missing, and non-string inputs', () => {
  assert.equal(esc77(''), '');
  assert.equal(esc77(null), '');
  assert.equal(esc77(), '');
  assert.equal(esc77(42), '42');
  assert.equal(esc77(0), '0');
  assert.equal(esc77(false), 'false');
});
