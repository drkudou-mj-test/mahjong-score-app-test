'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v57-detail-history-compact-fix-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v57 script block');

const declarations = [
  /^  function v57ZeroRow\(names\)\{[^\r\n]*\}(?=\r?$)/gm,
  /^  function v57SumRows\(rows, key, names\)\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
].map((pattern) => {
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, `expected one v57 declaration matching ${pattern}`);
  return matches[0];
});
const source = declarations.join('\n') + '\n({ v57ZeroRow, v57SumRows })';

function loadFunctions(state = {}) {
  // Stub the app-wide state with just the player data used by these functions.
  return runInNewContext(source, { state });
}

test('v57ZeroRow uses explicit names or falls back to the state players', () => {
  const { v57ZeroRow } = loadFunctions({ players: ['A', 'B', 'C', 'D'] });

  assert.deepEqual(v57ZeroRow(['X', 'Y']), [0, 0]);
  assert.deepEqual(v57ZeroRow(), [0, 0, 0, 0]);
  assert.deepEqual(v57ZeroRow([]), []);
});

test('v57ZeroRow returns an empty row when player data is missing', () => {
  const { v57ZeroRow } = loadFunctions();

  // Copy the VM-created array to the test realm before comparing prototypes.
  assert.deepEqual(Array.from(v57ZeroRow()), []);
});

test('v57SumRows adds array rows within the player width', () => {
  const { v57SumRows } = loadFunctions();
  const rows = [[3, -2, 1, 900], ['-3', '4', null], [0], { 0: 99 }, null];

  assert.deepEqual(v57SumRows(rows, undefined, ['A', 'B', 'C']), [0, 2, 1]);
});

test('v57SumRows adds only array values under the requested key', () => {
  const { v57SumRows } = loadFunctions({ players: ['A', 'B', 'C'] });
  const rows = [
    { shugi: [5, '', -2], yakitori: [99, 99, 99] },
    { shugi: ['-2', 1] },
    { shugi: 'invalid' },
    { yakitori: [10, 10, 10] },
    [99, 99, 99],
    null,
  ];

  assert.deepEqual(v57SumRows(rows, 'shugi'), [3, 1, -2]);
});

test('v57SumRows handles empty rows and an explicit zero player count', () => {
  const { v57SumRows } = loadFunctions({ players: ['A', 'B'] });

  assert.deepEqual(v57SumRows([]), [0, 0]);
  assert.deepEqual(v57SumRows(null), [0, 0]);
  assert.deepEqual(v57SumRows([[3, 4]], undefined, []), []);
});

test('v57SumRows propagates a nonnumeric cell as NaN only in its column', () => {
  const { v57SumRows } = loadFunctions({ players: ['A', 'B'] });

  assert.deepEqual(v57SumRows([['invalid', 2], [3, -2]]), [NaN, 0]);
});
