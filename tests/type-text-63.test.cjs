'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v63-streak-settlement-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v63 script block');

const declarations = block.match(/^  function v63TypeText\(types\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm) ?? [];
assert.equal(declarations.length, 1, 'expected one v63TypeText declaration');

// The function uses standard JavaScript built-ins only, so no external stubs are needed.
const v63TypeText = runInNewContext(`${declarations[0]}\nv63TypeText`);

test('v63TypeText joins positive counts in entry order', () => {
  assert.equal(v63TypeText({ 国士無双: 2, 四暗刻: 0, 大三元: 1, 字一色: -1 }), '国士無双×2 / 大三元×1');
});

test('v63TypeText accepts positive fractions and preserves numeric string formatting', () => {
  assert.equal(v63TypeText({ 四暗刻: '02', 大三元: 0.5 }), '四暗刻×02 / 大三元×0.5');
});

test('v63TypeText returns a dash for empty or missing input', () => {
  assert.equal(v63TypeText({}), '-');
  assert.equal(v63TypeText(null), '-');
  assert.equal(v63TypeText(), '-');
});

test('v63TypeText returns a dash when no count is positive', () => {
  assert.equal(v63TypeText({ 国士無双: 'invalid', 四暗刻: NaN, 大三元: '0', 字一色: -1 }), '-');
});
