'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v63-streak-settlement-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v63 script block');

const declarations = [
  /^  function v63ZeroRow\(names\)\s*\{[^\r\n]*\}(?=\r?$)/gm,
  /^  function v63SumRows\(rows, key, names\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
].map((pattern) => {
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, `expected one v63 declaration matching ${pattern}`);
  return matches[0];
});
const source = declarations.join('\n') + '\n({ v63ZeroRow, v63SumRows })';

function loadFunctions(state = {}) {
  // Stub the application's external state with only the data each test needs.
  return runInNewContext(source, { state });
}

test('v63ZeroRow uses explicit names, including an empty array', () => {
  const { v63ZeroRow } = loadFunctions({ players: ['A', 'B', 'C'] });
  assert.deepEqual(v63ZeroRow(['D', 'E']), [0, 0]);
  assert.deepEqual(v63ZeroRow([]), []);
});

test('v63ZeroRow falls back to state players or an empty array', () => {
  const { v63ZeroRow } = loadFunctions({ players: ['A', 'B', 'C'] });
  assert.deepEqual(v63ZeroRow(null), [0, 0, 0]);

  // Clone VM-created arrays into the test realm for strict comparison.
  assert.deepEqual(structuredClone(loadFunctions().v63ZeroRow()), []);
});

test('v63SumRows sums direct rows within the named columns', () => {
  const { v63SumRows } = loadFunctions();
  const rows = [[10, '-2', 5, 100], [-4, '3.5'], [0, null, -5]];
  assert.deepEqual(v63SumRows(rows, undefined, ['A', 'B', 'C']), [6, 1.5, 0]);
});

test('v63SumRows sums keyed arrays and skips malformed rows', () => {
  const { v63SumRows } = loadFunctions({ players: ['A', 'B', 'C'] });
  const rows = [
    { scores: [4, '', '7'] },
    null,
    { other: [100, 100, 100] },
    { scores: { 0: 100 } },
    { scores: [-1, true, 'invalid'] },
  ];
  assert.deepEqual(v63SumRows(rows, 'scores'), [3, 1, NaN]);
});

test('v63SumRows returns zero totals for empty rows and empty names', () => {
  const { v63SumRows } = loadFunctions({ players: ['A', 'B'] });
  assert.deepEqual(v63SumRows([]), [0, 0]);
  assert.deepEqual(v63SumRows(null), [0, 0]);
  assert.deepEqual(v63SumRows([[5, 10]], undefined, []), []);
});
