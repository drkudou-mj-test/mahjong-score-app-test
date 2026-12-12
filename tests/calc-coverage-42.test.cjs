'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v62-yakitori-record-stats-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v62 script block');

const declarations = block.match(/^  function v62TypeText\(types\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm) ?? [];
assert.equal(declarations.length, 1, 'expected one v62TypeText declaration in v62');

// v62TypeText uses only standard JavaScript built-ins, so no stubs are needed.
const v62TypeText = runInNewContext(declarations[0] + '\nv62TypeText');

test('v62TypeText formats multiple yakuman types in input order', () => {
  assert.equal(v62TypeText({ 国士無双: 2, 大三元: 1 }), '国士無双×2 / 大三元×1');
});

test('v62TypeText includes a count of one and excludes zero and negative counts', () => {
  assert.equal(v62TypeText({ 国士無双: 0, 四暗刻: 1, 大三元: -1 }), '四暗刻×1');
});

test('v62TypeText preserves the original spelling of a positive numeric string', () => {
  assert.equal(v62TypeText({ 大三元: '02' }), '大三元×02');
});

test('v62TypeText returns a dash for missing or empty input', () => {
  assert.equal(v62TypeText(), '-');
  assert.equal(v62TypeText(null), '-');
  assert.equal(v62TypeText({}), '-');
});

test('v62TypeText returns a dash when no counts qualify', () => {
  assert.equal(v62TypeText({ 国士無双: 'invalid', 大三元: null, 四暗刻: 0 }), '-');
});
