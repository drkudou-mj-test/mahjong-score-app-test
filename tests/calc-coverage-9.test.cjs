'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const declarations = [
  ['fmt103', /^  function fmt103\(value\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm],
  ['dateOnly102', /^  function dateOnly102\(value\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm],
  ['escV100', /^  function escV100\(value\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm],
].map(([name, pattern]) => {
  const matches = html.match(pattern) ?? [];
  assert.equal(matches.length, 1, `expected one ${name} declaration`);
  return matches[0];
});

// As in the dateOnly105 tests, the VM omits the delegates. Without fmt and
// escapeHtml, these tests exercise only the fallbacks of fmt103 and escV100.
const { fmt103, dateOnly102, escV100 } = runInNewContext(
  `${declarations.join('\n')}\n({ fmt103, dateOnly102, escV100 })`,
);

test('fmt103 fallback rounds to one decimal place around positive and negative ties', () => {
  assert.equal(fmt103(42), '42');
  assert.equal(fmt103(1.2), '1.2');
  assert.equal(fmt103(1.24), '1.2');
  assert.equal(fmt103(1.25), '1.3');
  assert.equal(fmt103(1.26), '1.3');
  assert.equal(fmt103(-1.24), '-1.2');
  assert.equal(fmt103(-1.25), '-1.2');
  assert.equal(fmt103(-1.26), '-1.3');
  assert.equal(fmt103(-0.04), '0');
});

test('fmt103 fallback handles zero, missing values, and numeric coercion', () => {
  for (const value of [0, -0, null, undefined, '', false, NaN]) {
    assert.equal(fmt103(value), '0', String(value));
  }
  assert.equal(fmt103(), '0');
  assert.equal(fmt103(' 12.375 '), '12.4');
  assert.equal(fmt103(true), '1');
  assert.equal(fmt103('invalid'), 'NaN');
});

test('dateOnly102 returns the first whitespace-delimited token', () => {
  assert.equal(dateOnly102('2026/1/5 09:30'), '2026/1/5');
  assert.equal(dateOnly102('2026/1/5\t09:30'), '2026/1/5');
  assert.equal(dateOnly102('2026/1/5\n09:30'), '2026/1/5');
  assert.equal(dateOnly102('2026/1/5'), '2026/1/5');
});

test('dateOnly102 preserves the original text when the first token is empty', () => {
  assert.equal(dateOnly102(' 2026/1/5 09:30'), ' 2026/1/5 09:30');
  assert.equal(dateOnly102(' \t'), ' \t');
});

test('dateOnly102 handles missing values and coerces non-string inputs', () => {
  for (const value of ['', null, undefined, 0, false]) {
    assert.equal(dateOnly102(value), '', String(value));
  }
  assert.equal(dateOnly102(), '');
  assert.equal(dateOnly102(20260105), '20260105');
  assert.equal(dateOnly102(true), 'true');
});

test('escV100 fallback replaces each of the five special characters', () => {
  assert.equal(escV100('&'), '&amp;');
  assert.equal(escV100('<'), '&lt;');
  assert.equal(escV100('>'), '&gt;');
  assert.equal(escV100('"'), '&quot;');
  assert.equal(escV100("'"), '&#39;');
});

test('escV100 fallback escapes mixed text and preserves ordinary text', () => {
  assert.equal(
    escV100(`<a title="A&B">'x'</a>`),
    '&lt;a title=&quot;A&amp;B&quot;&gt;&#39;x&#39;&lt;/a&gt;',
  );
  assert.equal(escV100('&amp;'), '&amp;amp;');
  assert.equal(escV100('plain text'), 'plain text');
});

test('escV100 fallback handles empty, missing, and non-string inputs', () => {
  assert.equal(escV100(''), '');
  assert.equal(escV100(null), '');
  assert.equal(escV100(undefined), '');
  assert.equal(escV100(), '');
  assert.equal(escV100(42), '42');
  assert.equal(escV100(0), '0');
  assert.equal(escV100(false), 'false');
});
