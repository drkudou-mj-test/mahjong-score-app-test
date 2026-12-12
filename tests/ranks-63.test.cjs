'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v63-streak-settlement-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v63 script block');

const declarations = block.match(/^  function v63Ranks\(scores\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm) ?? [];
assert.equal(declarations.length, 1, 'expected one v63Ranks declaration in v63');

// v63Ranks uses only standard JavaScript built-ins and requires no stubs.
const v63Ranks = runInNewContext(declarations[0] + '\nv63Ranks');

test('v63Ranks assigns descending ranks at the original positions', () => {
  // Copy the VM array to the test realm before comparing prototypes.
  assert.deepEqual(Array.from(v63Ranks([0, -12.5, 25, -2.5])), [2, 4, 1, 3]);
});

test('v63Ranks gives tied scores successive ranks in input order', () => {
  assert.deepEqual(Array.from(v63Ranks([10, 30, 10, 30])), [3, 1, 4, 2]);
});

test('v63Ranks compares numeric strings and treats falsy scores as zero', () => {
  assert.deepEqual(Array.from(v63Ranks(['2', null, '10', -1, undefined, NaN, ''])), [2, 3, 1, 7, 4, 5, 6]);
});

test('v63Ranks gives a single negative score first place', () => {
  assert.deepEqual(Array.from(v63Ranks([-1])), [1]);
});

test('v63Ranks returns no ranks for an empty or missing score list', () => {
  for (const scores of [[], null, undefined]) {
    assert.deepEqual(Array.from(v63Ranks(scores)), []);
  }
});

test('v63Ranks throws a TypeError for a truthy non-array score list', () => {
  assert.throws(() => v63Ranks('invalid'), { name: 'TypeError' });
});
