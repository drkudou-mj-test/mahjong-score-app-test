'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const declarations = html.match(/^  function niceNumber\([^\r\n]*\)[ \t]*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm) ?? [];
assert.equal(declarations.length, 1, 'expected one niceNumber declaration');

const niceNumber = runInNewContext(`${declarations[0]}\nniceNumber`);

test('niceNumber formats points to one decimal place and prefixes positive values with +', () => {
  assert.equal(niceNumber(5), '+5.0pt');
  assert.equal(niceNumber(2.5), '+2.5pt');
  assert.equal(niceNumber(0), '0.0pt');
  assert.equal(niceNumber(-3), '-3.0pt');
});

test('niceNumber rounds points to one decimal place', () => {
  assert.equal(niceNumber(2.24), '+2.2pt');
  assert.equal(niceNumber(2.26), '+2.3pt');
  assert.equal(niceNumber(-2.26), '-2.3pt');
});

test('niceNumber treats null and undefined as zero', () => {
  assert.equal(niceNumber(null), '0.0pt');
  assert.equal(niceNumber(undefined), '0.0pt');
  assert.equal(niceNumber(), '0.0pt');
});

test('niceNumber converts numeric strings to points', () => {
  assert.equal(niceNumber('7'), '+7.0pt');
});
