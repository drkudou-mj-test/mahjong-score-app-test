'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v61-yakitori-settlement-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v61 script block');

const declarations = [
  /^  function v61ZeroRow\(names\)\{[^\r\n]*\}(?=\r?$)/gm,
  /^  function v61SumRows\(rows, key, names\)\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
].map((pattern) => {
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, `expected one v61 declaration matching ${pattern}`);
  return matches[0];
});
const source = declarations.join('\n') + '\n({ v61ZeroRow, v61SumRows })';

function loadFunctions(state = {}) {
  // Stub the external application state with test-provided player lists.
  return runInNewContext(source, { state });
}

test('v61ZeroRow uses explicit names ahead of state players', () => {
  const { v61ZeroRow } = loadFunctions({ players: ['A', 'B', 'C'] });

  assert.deepEqual(structuredClone(v61ZeroRow(['D', 'E'])), [0, 0]);
  assert.deepEqual(structuredClone(v61ZeroRow([])), []);
  assert.deepEqual(structuredClone(v61ZeroRow(null)), [0, 0, 0]);
});

test('v61ZeroRow returns an empty row when no player list is available', () => {
  const { v61ZeroRow } = loadFunctions();

  assert.deepEqual(structuredClone(v61ZeroRow()), []);
});

test('v61SumRows adds direct rows up to the player count', () => {
  const { v61SumRows } = loadFunctions({ players: ['A', 'B', 'C'] });
  const rows = [[10, -4, 2, 100], ['-3', '4'], [0, null, -5]];

  assert.deepEqual(structuredClone(v61SumRows(rows)), [7, 0, -3]);
});

test('v61SumRows sums the selected array field and skips invalid rows', () => {
  const { v61SumRows } = loadFunctions();
  const rows = [
    { yakitori: [-200, 200], shugi: [100, 100] },
    null,
    [-900, 900],
    { yakitori: { 0: 50 } },
    { shugi: [40, -40] },
    { yakitori: [50] },
  ];

  assert.deepEqual(structuredClone(v61SumRows(rows, 'yakitori', ['A', 'B'])), [-150, 200]);
});

test('v61SumRows returns zeros for empty or absent rows and no totals for zero players', () => {
  const { v61SumRows } = loadFunctions({ players: ['A', 'B'] });

  assert.deepEqual(structuredClone(v61SumRows([])), [0, 0]);
  assert.deepEqual(structuredClone(v61SumRows(null)), [0, 0]);
  assert.deepEqual(structuredClone(v61SumRows([[5, -5]], undefined, [])), []);
});

test('v61SumRows propagates a non-numeric value only in its column', () => {
  const { v61SumRows } = loadFunctions({ players: ['A', 'B'] });
  const rows = [[1, 'invalid'], { 0: 50 }, [2, 4]];

  assert.deepEqual(structuredClone(v61SumRows(rows)), [3, NaN]);
});
