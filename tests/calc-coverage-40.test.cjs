'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v64-ux-confirm-bonus-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v64 script block');

const declarations = [
  /^  function v64Players\(names\)[^\r\n]+(?=\r?$)/gm,
  /^  function v64ZeroRow\(names\)[^\r\n]+(?=\r?$)/gm,
  /^  function v64SumRows\(rows, key, names\)\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
].map((pattern) => {
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, `expected one v64 declaration matching ${pattern}`);
  return matches[0];
});
const source = declarations.join('\n') + '\n({ v64ZeroRow, v64SumRows })';

function loadFunctions(state = { players: ['A', 'B', 'C', 'D'] }) {
  // Stub the application state used by v64Players with only the player list.
  return runInNewContext(source, { state });
}

test('v64ZeroRow creates a fresh zero row for the explicit player list', () => {
  const { v64ZeroRow } = loadFunctions();
  const names = ['X', 'Y', 'Z'];
  const first = v64ZeroRow(names);
  assert.deepEqual(Array.from(first), [0, 0, 0]);
  first[0] = 9;
  assert.deepEqual(Array.from(v64ZeroRow(names)), [0, 0, 0]);
});

test('v64ZeroRow uses state players when names are omitted and honors an empty list', () => {
  const { v64ZeroRow } = loadFunctions();
  assert.deepEqual(Array.from(v64ZeroRow()), [0, 0, 0, 0]);
  assert.deepEqual(Array.from(v64ZeroRow([])), []);
  assert.deepEqual(Array.from(loadFunctions({}).v64ZeroRow()), []);
});

test('v64SumRows adds array rows by player and handles uneven row lengths', () => {
  const { v64SumRows } = loadFunctions();
  const rows = [[10, -4, 0, 100], [-3, '2.5'], [null, 1.5, -6]];
  assert.deepEqual(Array.from(v64SumRows(rows, undefined, ['X', 'Y', 'Z'])), [7, 0, -6]);
});

test('v64SumRows selects keyed arrays and skips malformed rows', () => {
  const { v64SumRows } = loadFunctions();
  const rows = [
    { chips: [2, -3, 4, 1], other: [100, 100, 100, 100] },
    null,
    [100, 100, 100, 100],
    {},
    { chips: 'invalid' },
    { chips: [-2, 5] },
  ];
  assert.deepEqual(Array.from(v64SumRows(rows, 'chips')), [0, 2, 4, 1]);
});

test('v64SumRows returns zeros for empty or absent rows', () => {
  const { v64SumRows } = loadFunctions();
  for (const rows of [[], null, undefined]) {
    assert.deepEqual(Array.from(v64SumRows(rows, 'chips')), [0, 0, 0, 0]);
  }
  assert.deepEqual(Array.from(v64SumRows([[5]], undefined, [])), []);
});

test('v64SumRows propagates NaN for a truthy nonnumeric entry only in its column', () => {
  const { v64SumRows } = loadFunctions();
  const rows = [[1, 'invalid', 3, 4], { 0: 100 }, null, [2, 5, '', false]];
  assert.deepEqual(Array.from(v64SumRows(rows)), [3, NaN, 3, 4]);
});
