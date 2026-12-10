'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v102-history-edit-hard-lock-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v102 script block');

const declarations = [
  /^  function clone102\(value\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
  /^  function zero102\(names\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
].map((pattern) => {
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, `expected one v102 declaration matching ${pattern}`);
  return matches[0];
});

// Both functions use only built-ins, so the VM requires no external stubs.
const { clone102, zero102 } = runInNewContext(declarations.join('\n') + '\n({ clone102, zero102 })');

test('clone102 copies nested history values independently of the original', () => {
  const game = { names: ['A', 'B'], rounds: [{ score: [12, -12] }] };
  const copy = clone102(game);

  // Copy VM-created values to the test realm before comparing prototypes.
  assert.deepEqual(structuredClone(copy), game);
  assert.notEqual(copy, game);
  assert.notEqual(copy.names, game.names);
  assert.notEqual(copy.rounds, game.rounds);
  assert.notEqual(copy.rounds[0], game.rounds[0]);
  copy.rounds[0].score[0] = 0;
  assert.equal(game.rounds[0].score[0], 12);
});

test('clone102 preserves empty values and applies JSON conversion to nested values', () => {
  assert.equal(clone102(), undefined);
  assert.equal(clone102(null), null);
  assert.deepEqual(structuredClone(clone102({ omitted: undefined, scores: [undefined, NaN] })), {
    scores: [null, null],
  });
});

test('clone102 returns the original value when JSON serialization fails', () => {
  const circular = {};
  circular.self = circular;

  assert.equal(clone102(circular), circular);
});

test('zero102 returns a fresh zero-filled array with one slot per name', () => {
  const names = ['A', 'B', 'C', 'D'];
  const zeros = zero102(names);

  assert.deepEqual(structuredClone(zeros), [0, 0, 0, 0]);
  zeros[0] = 1;
  assert.deepEqual(structuredClone(zero102(names)), [0, 0, 0, 0]);
  assert.deepEqual(names, ['A', 'B', 'C', 'D']);
});

test('zero102 handles empty input and the single-name boundary', () => {
  for (const names of [undefined, null, []]) {
    assert.deepEqual(structuredClone(zero102(names)), []);
  }
  assert.deepEqual(structuredClone(zero102(['A'])), [0]);
});

test('zero102 clamps negative lengths and rejects invalid array lengths', () => {
  assert.deepEqual(structuredClone(zero102({ length: -1 })), []);
  for (const names of [{}, { length: 1.5 }]) {
    assert.throws(() => zero102(names), { name: 'RangeError' });
  }
});
