'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v64-ux-confirm-bonus-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v64 script block');

const declarations = ['v64Players', 'v64YakitoriSelectedFromValues'].map((name) => {
  const pattern = new RegExp(`^  function ${name}\\([^\\r\\n]*\\)\\s*\\{[^\\r\\n]*\\}(?=\\r?$)`, 'gm');
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, `expected one ${name} declaration in v64`);
  return matches[0];
});
const source = declarations.join('\n') + '\nv64YakitoriSelectedFromValues';

function loadSelect(state) {
  // Stub the app's external state with test-only player lists.
  return runInNewContext(source, { state });
}

const names = ['A', 'B', 'C', 'D'];
const select = loadSelect({ players: ['A', 'B', 'C'] });

test('selects only values strictly below zero', () => {
  assert.deepEqual(structuredClone(select([-1, 0, -0, 1], names)), [
    true, false, false, false,
  ]);
});

test('accepts negative numeric strings and leaves invalid values unselected', () => {
  assert.deepEqual(structuredClone(select([' -200 ', 'invalid', NaN, null], names)), [
    true, false, false, false,
  ]);
});

test('leaves every player unselected when values are empty or absent', () => {
  for (const values of [[], null, undefined]) {
    assert.deepEqual(structuredClone(select(values, names)), [false, false, false, false]);
  }
});

test('leaves missing positions unselected for a short sparse input', () => {
  const values = Array(2);
  values[1] = -200;
  assert.deepEqual(structuredClone(select(values, names)), [false, true, false, false]);
});

test('uses state players when names are omitted and ignores extra values', () => {
  assert.deepEqual(structuredClone(select([-200, 0, -200, -200])), [true, false, true]);
});

test('returns an empty selection for an empty roster', () => {
  assert.deepEqual(structuredClone(select([-200], [])), []);
  assert.deepEqual(structuredClone(loadSelect({})([-200])), []);
});
