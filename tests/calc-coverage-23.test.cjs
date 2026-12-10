'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v90-analysis-yakuman-compact-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v90 script block');

const declarations = block.match(/^  function nameSize\(name\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm) ?? [];
assert.equal(declarations.length, 1, 'expected one nameSize declaration in v90');

// nameSize only uses JavaScript built-ins, so the VM needs no dependency stubs.
const nameSize = runInNewContext(declarations[0] + '\nnameSize');

test('nameSize uses the default size for a short name', () => {
  assert.equal(nameSize('東風'), 18);
});

test('nameSize changes size at each character-count boundary', () => {
  for (const [length, expected] of [
    [14, 18], [15, 14],
    [17, 14], [18, 12],
    [20, 12], [21, 11],
    [23, 11], [24, 10],
    [30, 10],
  ]) {
    assert.equal(nameSize('東'.repeat(length)), expected, `name with ${length} characters`);
  }
});

test('nameSize counts Unicode code points', () => {
  assert.equal(nameSize('😀'.repeat(14)), 18);
  assert.equal(nameSize('😀'.repeat(15)), 14);
  assert.equal(nameSize('e\u0301'.repeat(9)), 12);
});

test('nameSize includes leading and trailing spaces in the count', () => {
  assert.equal(nameSize(' ' + 'a'.repeat(13) + ' '), 14);
});

test('nameSize uses the default size for empty or falsy input', () => {
  assert.equal(nameSize(), 18);
  for (const input of ['', null, false, 0, NaN]) {
    assert.equal(nameSize(input), 18);
  }
});

test('nameSize measures the string representation of truthy non-string input', () => {
  assert.equal(nameSize(123456789012345), 14);
});
