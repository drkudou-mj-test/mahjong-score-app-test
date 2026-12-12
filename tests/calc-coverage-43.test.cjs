'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v64-ux-confirm-bonus-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v64 script block');

const declarations = block.match(/^  function v64TypeText\(types\)\s*\{[^\r\n]+\}(?=\r?$)/gm) ?? [];
assert.equal(declarations.length, 1, 'expected one v64TypeText declaration in v64');

// v64TypeText uses only its input and JavaScript built-ins, so no stubs are needed.
const v64TypeText = runInNewContext(declarations[0] + '\nv64TypeText');

test('v64TypeText formats multiple yakuman types in input order', () => {
  assert.equal(v64TypeText({ 国士無双: 2, 大三元: 1 }), '国士無双×2 / 大三元×1');
});

test('v64TypeText includes one and omits zero and negative counts', () => {
  assert.equal(v64TypeText({ 大三元: 0, 四暗刻: 1, 字一色: -1 }), '四暗刻×1');
});

test('v64TypeText preserves the text of a positive numeric string', () => {
  assert.equal(v64TypeText({ 大三元: '02' }), '大三元×02');
});

test('v64TypeText returns a dash for empty or missing input', () => {
  assert.equal(v64TypeText({}), '-');
  assert.equal(v64TypeText(), '-');
  assert.equal(v64TypeText(null), '-');
});

test('v64TypeText returns a dash when all counts are invalid or nonpositive', () => {
  assert.equal(v64TypeText({ 大三元: 'invalid', 国士無双: NaN, 四暗刻: 0, 字一色: -1 }), '-');
});
