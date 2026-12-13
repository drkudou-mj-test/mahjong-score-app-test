'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v61-yakitori-settlement-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v61 script block');

const declarations = block.match(/^  function v61YakitoriSelectedFromValues\(values\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm) ?? [];
assert.equal(declarations.length, 1, 'expected one v61YakitoriSelectedFromValues declaration in v61');
const source = declarations[0] + '\nv61YakitoriSelectedFromValues';

function loadSelection(state = { players: ['A', 'B', 'C', 'D'] }) {
  // Stub the application state with only the player list used by the function.
  return runInNewContext(source, { state });
}

test('v61YakitoriSelectedFromValues selects negative numbers and numeric strings in player order', () => {
  const select = loadSelection();
  assert.deepEqual(Array.from(select([-200, 200, '-0.5', '0'])), [true, false, true, false]);
});

test('v61YakitoriSelectedFromValues leaves zero and negative zero unselected', () => {
  const select = loadSelection();
  assert.deepEqual(Array.from(select([-1, -0, 0, 1])), [true, false, false, false]);
});

test('v61YakitoriSelectedFromValues leaves missing values unselected', () => {
  const select = loadSelection();
  assert.deepEqual(Array.from(select([])), [false, false, false, false]);
  assert.deepEqual(Array.from(select([-200])), [true, false, false, false]);
});

test('v61YakitoriSelectedFromValues treats non-array input as empty', () => {
  const select = loadSelection();
  for (const values of [undefined, null, '-200', { 0: -200 }]) {
    assert.deepEqual(Array.from(select(values)), [false, false, false, false]);
  }
});

test('v61YakitoriSelectedFromValues leaves invalid entries unselected and ignores extra entries', () => {
  const select = loadSelection();
  assert.deepEqual(Array.from(select([null, '', 'invalid', NaN, -200])), [false, false, false, false]);
});

test('v61YakitoriSelectedFromValues returns no selections without players', () => {
  for (const state of [{}, { players: [] }]) {
    const select = loadSelection(state);
    assert.deepEqual(Array.from(select([-200])), []);
  }
});
