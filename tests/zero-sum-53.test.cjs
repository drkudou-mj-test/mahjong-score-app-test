'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v53-detail-income-yakuman-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v53 script block');

const declarations = [
  /^  function v53ZeroRow\(names\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
  /^  function v53SumRows\(rows, key, names\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
].map((pattern) => {
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, `expected one v53 declaration matching ${pattern}`);
  return matches[0];
});
const source = declarations.join('\n') + '\n({ v53ZeroRow, v53SumRows })';

function loadFunctions(state = {}) {
  // Stub the external app state with only the players needed by these functions.
  return runInNewContext(source, { state });
}

test('v53ZeroRow prefers explicit names and returns a fresh row', () => {
  const { v53ZeroRow } = loadFunctions({ players: ['A', 'B', 'C', 'D'] });
  const names = ['E', 'F', 'G'];
  const row = v53ZeroRow(names);

  assert.deepEqual(row, [0, 0, 0]);
  row[0] = 10;
  assert.deepEqual(v53ZeroRow(names), [0, 0, 0]);
  assert.deepEqual(names, ['E', 'F', 'G']);
});

test('v53ZeroRow falls back to state players and respects an empty names array', () => {
  const { v53ZeroRow } = loadFunctions({ players: ['A', 'B', 'C', 'D'] });

  assert.deepEqual(v53ZeroRow(), [0, 0, 0, 0]);
  assert.deepEqual(v53ZeroRow(null), [0, 0, 0, 0]);
  assert.deepEqual(v53ZeroRow([]), []);
  assert.deepEqual(structuredClone(loadFunctions().v53ZeroRow()), []);
});

test('v53SumRows adds direct rows by player and ignores extra columns', () => {
  const { v53SumRows } = loadFunctions({ players: ['A', 'B', 'C', 'D'] });
  const rows = [
    Object.freeze([10, '-3', 2.5, 8, 100]),
    Object.freeze([-10, 5, -1.5]),
    Object.freeze([0, '', null, false]),
  ];

  assert.deepEqual(v53SumRows(rows), [0, 2, 1, 8]);
});

test('v53SumRows reads only array values under the requested key', () => {
  const { v53SumRows } = loadFunctions({ players: ['A', 'B', 'C', 'D'] });
  const rows = [
    { shugi: [4, '-2', 0, 100], yakitori: [30, 30, 30] },
    { shugi: [-1, 0, 7] },
    { shugi: 'invalid' },
    { yakitori: [50, 50, 50] },
    [20, 20, 20],
    null,
  ];

  assert.deepEqual(v53SumRows(rows, 'shugi', ['E', 'F', 'G']), [3, -2, 7]);
});

test('v53SumRows returns zero totals for empty inputs and invalid direct rows', () => {
  const { v53SumRows } = loadFunctions({ players: ['A', 'B', 'C'] });

  for (const rows of [undefined, null, [], [null, {}, 'invalid']]) {
    assert.deepEqual(v53SumRows(rows), [0, 0, 0]);
  }
  assert.deepEqual(v53SumRows([[5, 6, 7]], undefined, []), []);
});

test('v53SumRows preserves NaN from an invalid numeric string in its column', () => {
  const { v53SumRows } = loadFunctions({ players: ['A', 'B'] });

  assert.deepEqual(v53SumRows([['invalid', 2], [5, -1]]), [NaN, 1]);
});
