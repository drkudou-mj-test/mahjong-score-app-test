'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v59-filter-implemented-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v59 script block');

const declarations = block.match(/^  function v59ZeroRow\(names\)\s*\{[^\r\n]*\}(?=\r?$)/gm) ?? [];
assert.equal(declarations.length, 1, 'expected one v59ZeroRow declaration in v59');

function loadV59ZeroRow(state) {
  // Stub the app-level state dependency with test-controlled player lists.
  return runInNewContext(declarations[0] + '\nv59ZeroRow', { state });
}

test('v59ZeroRow returns one numeric zero per explicit player in a fresh row', () => {
  const zeroRow = loadV59ZeroRow({ players: ['A', 'B', 'C', 'D'] });
  const names = Object.freeze(['E', 'F', 'G']);
  const row = zeroRow(names);

  assert.deepEqual(structuredClone(row), [0, 0, 0]);
  assert.notEqual(row, zeroRow(names));
});

test('v59ZeroRow uses state.players when names is omitted or falsy', () => {
  const zeroRow = loadV59ZeroRow({ players: ['A', 'B', 'C', 'D'] });

  assert.deepEqual(structuredClone(zeroRow()), [0, 0, 0, 0]);
  for (const names of [null, false, 0, '']) {
    assert.deepEqual(structuredClone(zeroRow(names)), [0, 0, 0, 0]);
  }
});

test('v59ZeroRow uses an explicit empty list even when state has players', () => {
  const zeroRow = loadV59ZeroRow({ players: ['A', 'B', 'C'] });

  assert.deepEqual(structuredClone(zeroRow([])), []);
});

test('v59ZeroRow returns an empty row when the fallback player list is missing or empty', () => {
  for (const state of [{}, { players: null }, { players: [] }]) {
    const zeroRow = loadV59ZeroRow(state);
    assert.deepEqual(structuredClone(zeroRow()), []);
  }
});

test('v59ZeroRow throws TypeError when the selected input has no map method', () => {
  const zeroRow = loadV59ZeroRow({ players: ['A'] });
  const zeroRowWithInvalidState = loadV59ZeroRow({ players: {} });

  assert.throws(() => zeroRow('invalid'), { name: 'TypeError' });
  assert.throws(() => zeroRowWithInvalidState(), { name: 'TypeError' });
});
