'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v124-history-rules-snapshot">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v124 script block');

const declarations = block.match(/^function mjGameRules\(game\) \{\r?\n[\s\S]*?^\}(?=\r?$)/gm) ?? [];
assert.equal(declarations.length, 1, 'expected one mjGameRules declaration in v124');

// mjGameRules uses only a JavaScript built-in, so no external stubs are needed.
const mjGameRules = runInNewContext(declarations[0] + '\nmjGameRules');

test('mjGameRules returns the stored rules object by reference', () => {
  const rules = { uma: [20, 10, -10, -20], startPoint: 25000, returnPoint: 30000 };
  assert.equal(mjGameRules({ rules }), rules);
});

test('mjGameRules accepts an empty rules object', () => {
  const rules = {};
  assert.equal(mjGameRules({ rules }), rules);
});

test('mjGameRules returns null when the game or its rules are absent', () => {
  assert.equal(mjGameRules(), null);
  assert.equal(mjGameRules(null), null);
  assert.equal(mjGameRules({}), null);
  assert.equal(mjGameRules({ rules: null }), null);
});

test('mjGameRules rejects arrays and primitive rules', () => {
  for (const rules of [[], [{ startPoint: 25000 }], '', 'invalid', 0, 25000, false, true]) {
    assert.equal(mjGameRules({ rules }), null);
  }
});
