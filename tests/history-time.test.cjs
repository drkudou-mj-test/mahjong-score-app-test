'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const declarations = html.match(/^function historyTime116\(game\) \{\r?\n[\s\S]*?^\}(?=\r?$)/gm) ?? [];
assert.equal(declarations.length, 1, 'expected one historyTime116 declaration');
const historyTime116 = runInNewContext(`(${declarations[0]})`);

test('converts a slash-separated date to midnight UTC', () => {
  assert.equal(historyTime116({ date: '2026/12/6' }), Date.UTC(2026, 11, 6));
});

test('accepts both space and T separators before the time', () => {
  const expected = Date.UTC(2026, 11, 6, 9, 30);
  assert.equal(historyTime116({ date: '2026-12-06 09:30' }), expected);
  assert.equal(historyTime116({ date: '2026-12-06T09:30' }), expected);
});

test('converts a Japanese date and time with seconds to UTC', () => {
  assert.equal(historyTime116({ date: '2026年12月6日 9:05:30' }), Date.UTC(2026, 11, 6, 9, 5, 30));
});

test('returns zero for unparseable dates and missing date values', () => {
  assert.equal(historyTime116({ date: 'invalid date' }), 0);
  assert.equal(historyTime116({ date: '' }), 0);
  assert.equal(historyTime116({ date: null }), 0);
  assert.equal(historyTime116({ date: undefined }), 0);
  assert.equal(historyTime116({}), 0);
  assert.equal(historyTime116(null), 0);
  assert.equal(historyTime116(undefined), 0);
});

test('returns a greater value for a newer game', () => {
  const older = historyTime116({ date: '2026-12-05 23:59' });
  const newer = historyTime116({ date: '2026/12/6' });
  assert.ok(newer > older);
});
