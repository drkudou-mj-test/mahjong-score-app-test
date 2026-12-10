'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v103-history-edit-final-lock-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v103 script block');

const declarations = [
  /^  function zero103\(names\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
  /^  function clone103\(value\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
].map((pattern) => {
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, `expected one v103 declaration matching ${pattern}`);
  return matches[0];
});

// Both declarations use only JavaScript built-ins, so no external stubs are needed.
const { zero103, clone103 } = runInNewContext(
  declarations.join('\n') + '\n({ zero103, clone103 })',
);

test('zero103 returns a fresh array with one zero per participant', () => {
  const names = ['A', 'B', 'C', 'D'];
  const zeros = zero103(names);
  // Copy VM-created values to the test realm before comparing prototypes.
  assert.deepEqual(structuredClone(zeros), [0, 0, 0, 0]);
  zeros[0] = 1;
  assert.deepEqual(structuredClone(zero103(names)), [0, 0, 0, 0]);
  assert.deepEqual(names, ['A', 'B', 'C', 'D']);
});

test('zero103 handles empty input and clamps negative lengths to zero', () => {
  assert.deepEqual(structuredClone(zero103()), []);
  for (const names of [[], null, { length: -1 }]) {
    assert.deepEqual(structuredClone(zero103(names)), []);
  }
});

test('zero103 throws RangeError for invalid array lengths', () => {
  for (const names of [{}, { length: 1.5 }, { length: 2 ** 32 }]) {
    assert.throws(() => zero103(names), { name: 'RangeError' });
  }
});

test('clone103 deep-copies nested history values', () => {
  const value = { rounds: [{ scores: [12, -12] }] };
  const copy = clone103(value);

  assert.notEqual(copy, value);
  value.rounds[0].scores[0] = 15;
  value.rounds[0].scores = [15, -15];
  value.rounds.push({ scores: [0, 0] });
  assert.deepEqual(structuredClone(copy), { rounds: [{ scores: [12, -12] }] });
});

test('clone103 handles empty arrays, null, and omitted input', () => {
  const empty = [];
  const copy = clone103(empty);
  assert.notEqual(copy, empty);
  assert.deepEqual(structuredClone(copy), []);
  assert.equal(clone103(null), null);
  assert.equal(clone103(), undefined);
});

test('clone103 returns the original value when JSON serialization fails', () => {
  const circular = {};
  circular.self = circular;
  const containsBigInt = { score: 1n };

  assert.equal(clone103(circular), circular);
  assert.equal(clone103(containsBigInt), containsBigInt);
});
