'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v58-landscape-yakuman-history-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v58 script block');

const declarations = [
  /^  function v58ZeroRow\(names\)\s*\{[^\r\n]*\}(?=\r?$)/gm,
  /^  function v58SumRows\(rows, key, names\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
].map((pattern) => {
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, `expected one v58 declaration matching ${pattern}`);
  return matches[0];
});
const source = declarations.join('\n') + '\n({ v58ZeroRow, v58SumRows })';

function loadFunctions(state = {}) {
  // Stub the app's external state with only the fields supplied by each test.
  return runInNewContext(source, { state });
}

test('v58ZeroRow uses explicit names and returns a fresh row on every call', () => {
  const { v58ZeroRow } = loadFunctions({ players: ['A', 'B'] });
  const names = ['C', 'D', 'E'];
  const first = v58ZeroRow(names);
  assert.deepEqual(first, [0, 0, 0]);
  first[0] = 7;
  assert.deepEqual(v58ZeroRow(names), [0, 0, 0]);
  assert.deepEqual(names, ['C', 'D', 'E']);
});

test('v58ZeroRow falls back to state players and honors an explicit empty list', () => {
  const { v58ZeroRow } = loadFunctions({ players: ['A', 'B'] });
  assert.deepEqual(v58ZeroRow(), [0, 0]);
  assert.deepEqual(v58ZeroRow([]), []);
  // Normalize the VM-created array before comparing prototypes.
  assert.deepEqual(Array.from(loadFunctions().v58ZeroRow()), []);
});

test('v58SumRows sums direct rows by column up to the player count', () => {
  const { v58SumRows } = loadFunctions();
  const rows = [[10, '-2', 0.5, 99], [-4, 2], [null, undefined, -1.25]];
  assert.deepEqual(v58SumRows(rows, null, ['A', 'B', 'C']), [6, 0, -0.75]);
});

test('v58SumRows selects the requested array field and ignores malformed rows', () => {
  const { v58SumRows } = loadFunctions({ players: ['A', 'B'] });
  const rows = [
    { shugi: [5, '-3'], chip: [40, 60] },
    null,
    { shugi: { 0: 99 } },
    { chip: [100, 100] },
    [50, 50],
    { shugi: [-2] },
  ];
  assert.deepEqual(v58SumRows(rows, 'shugi'), [3, -3]);
});

test('v58SumRows returns zeros for empty or absent rows and no columns for empty names', () => {
  const { v58SumRows } = loadFunctions({ players: ['A', 'B'] });
  assert.deepEqual(v58SumRows([]), [0, 0]);
  assert.deepEqual(v58SumRows(null), [0, 0]);
  assert.deepEqual(v58SumRows([[7, 9]], null, []), []);
});

test('v58SumRows ignores non-array direct rows and preserves NaN from invalid numeric strings', () => {
  const { v58SumRows } = loadFunctions();
  const rows = [{ 0: 99 }, null, ['invalid', 3], [4, -1]];
  assert.deepEqual(v58SumRows(rows, null, ['A', 'B']), [NaN, 2]);
});
