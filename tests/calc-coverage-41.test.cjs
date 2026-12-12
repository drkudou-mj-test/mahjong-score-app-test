'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v62-yakitori-record-stats-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v62 script block');

const declarations = block.match(/^  function v62Ranks\(scores\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm) ?? [];
assert.equal(declarations.length, 1, 'expected one v62Ranks declaration');

// v62Ranks only uses JavaScript built-ins, so no external stubs are needed.
const v62Ranks = runInNewContext(declarations[0] + '\nv62Ranks');

test('v62Ranks returns descending score ranks in original player order', () => {
  const scores = Object.freeze([18000, 41000, -3000, 44000]);
  assert.deepEqual(Array.from(v62Ranks(scores)), [3, 2, 4, 1]);
});

test('v62Ranks assigns consecutive ranks in input order for equal scores', () => {
  assert.deepEqual(Array.from(v62Ranks([18000, 32000, 18000, 32000])), [3, 1, 4, 2]);
});

test('v62Ranks compares numeric strings numerically and treats falsy entries as zero', () => {
  assert.deepEqual(Array.from(v62Ranks(['2', null, '10', -1, '', 0])), [2, 3, 1, 6, 4, 5]);
});

test('v62Ranks returns an empty array for empty or missing scores', () => {
  for (const scores of [[], undefined, null]) {
    assert.deepEqual(Array.from(v62Ranks(scores)), []);
  }
});

test('v62Ranks throws a TypeError for a truthy non-array without map', () => {
  assert.throws(() => v62Ranks({}), { name: 'TypeError' });
});
