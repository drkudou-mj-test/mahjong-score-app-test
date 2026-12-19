'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const script = html.match(/<script id="v62-yakitori-record-stats-script">([\s\S]*?)<\/script>/);
assert.ok(script, 'expected the v62 script block');

const declarations = [
  ['v62ZeroRow', /^  function v62ZeroRow\(names\)\{[^\r\n]*\}(?=\r?$)/gm],
  ['v62YakitoriStats', /^  function v62YakitoriStats\(game\)\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm],
].map(([name, pattern]) => {
  const matches = script[1].match(pattern) ?? [];
  assert.equal(matches.length, 1, 'expected one ' + name + ' declaration in v62');
  return matches[0];
});

function stats(game) {
  // Stub the external application state for games without a names array.
  const calculate = runInNewContext(declarations.join('\n') + '\nv62YakitoriStats', {
    state: { players: ['A', 'B', 'C'] },
  });
  return structuredClone(calculate(game));
}

test('v62YakitoriStats separates net income from payment counts and gross amounts', () => {
  const game = {
    names: ['A', 'B', 'C', 'D'],
    roundExtras: [
      { yakitori: [-300, 100, 100, 100] },
      { yakitori: [200, -600, 200, 200] },
      { yakitori: [-150, 50, 50, 50] },
    ],
  };
  assert.deepEqual(stats(game), {
    income: [-250, -450, 350, 350],
    count: [2, 1, 0, 0],
    paid: [450, 600, 0, 0],
  });
});

test('v62YakitoriStats uses state players for missing games or names', () => {
  assert.deepEqual(stats(null), {
    income: [0, 0, 0], count: [0, 0, 0], paid: [0, 0, 0],
  });
  assert.deepEqual(stats({ roundExtras: [{ yakitori: ['-20', '20', 0] }] }), {
    income: [-20, 20, 0], count: [1, 0, 0], paid: [20, 0, 0],
  });
});

test('v62YakitoriStats respects an explicitly empty roster', () => {
  assert.deepEqual(stats({ names: [], roundExtras: [{ yakitori: [-10] }] }), {
    income: [], count: [], paid: [],
  });
});

test('v62YakitoriStats returns zeros for empty or non-array roundExtras', () => {
  for (const roundExtras of [[], null, { yakitori: [-10, 10] }]) {
    assert.deepEqual(stats({ names: ['A', 'B'], roundExtras }), {
      income: [0, 0], count: [0, 0], paid: [0, 0],
    });
  }
});

test('v62YakitoriStats ignores malformed rows and limits each row to the roster', () => {
  const roundExtras = [
    null, {}, { yakitori: '-50' }, { yakitori: { 0: -50 } },
    { yakitori: [-10] }, { yakitori: [10, null, '', -100] },
  ];
  assert.deepEqual(stats({ roundExtras }), {
    income: [0, 0, 0], count: [1, 0, 0], paid: [10, 0, 0],
  });
});
