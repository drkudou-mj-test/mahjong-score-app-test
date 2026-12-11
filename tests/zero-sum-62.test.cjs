'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v62-yakitori-record-stats-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v62 script block');

const declarations = [
  /^  function v62ZeroRow\(names\)\s*\{[^\r\n]*\}(?=\r?$)/gm,
  /^  function v62SumRows\(rows, key, names\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
].map((pattern) => {
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, `expected one v62 declaration matching ${pattern}`);
  return matches[0];
});
const source = declarations.join('\n') + '\n({ v62ZeroRow, v62SumRows })';

function loadFunctions(state = {}) {
  // Stub the external app state so each test controls the fallback player list.
  return runInNewContext(source, { state });
}

test('v62ZeroRow uses explicit names, including an empty list', () => {
  const { v62ZeroRow } = loadFunctions({ players: ['A', 'B', 'C'] });

  assert.deepEqual(structuredClone(v62ZeroRow(['D', 'E'])), [0, 0]);
  assert.deepEqual(structuredClone(v62ZeroRow([])), []);
});

test('v62ZeroRow falls back to state players or an empty list', () => {
  const { v62ZeroRow } = loadFunctions({ players: ['A', 'B', 'C'] });

  assert.deepEqual(structuredClone(v62ZeroRow()), [0, 0, 0]);
  assert.deepEqual(structuredClone(loadFunctions().v62ZeroRow()), []);
});

test('v62SumRows adds raw rows by player position within the names length', () => {
  const { v62SumRows } = loadFunctions();
  const rows = [[10, '-2', 4, 100], [-3, 2.5], [null, '', -6], { 0: 99 }];

  assert.deepEqual(structuredClone(v62SumRows(rows, undefined, ['A', 'B', 'C'])), [7, 0.5, -2]);
});

test('v62SumRows reads only array values at the requested key', () => {
  const { v62SumRows } = loadFunctions({ players: ['A', 'B'] });
  const rows = [
    { shugi: [5, -8], yakitori: [100, 100] },
    { shugi: ['-2', '8'] },
    null,
    {},
    { shugi: { 0: 99 } },
    [99, 99],
  ];

  assert.deepEqual(structuredClone(v62SumRows(rows, 'shugi')), [3, 0]);
});

test('v62SumRows returns zeros for empty rows and an empty result for empty names', () => {
  const { v62SumRows } = loadFunctions({ players: ['A', 'B'] });

  assert.deepEqual(structuredClone(v62SumRows([])), [0, 0]);
  assert.deepEqual(structuredClone(v62SumRows(null)), [0, 0]);
  assert.deepEqual(structuredClone(v62SumRows([[5, 8]], undefined, [])), []);
});

test('v62SumRows propagates NaN only in the column with a nonnumeric value', () => {
  const { v62SumRows } = loadFunctions();
  const rows = [['invalid', 4], [2, -1]];

  assert.deepEqual(structuredClone(v62SumRows(rows, undefined, ['A', 'B'])), [NaN, 3]);
});
