'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const script = html.match(/<script id="v64-ux-confirm-bonus-script">([\s\S]*?)<\/script>/);
assert.ok(script, 'expected the v64 script block');

const declarations = [
  'v64Players',
  'v64ZeroRow',
  'v64YakitoriIncomeFromSelected',
  'v64NormalizeYakitoriRecords',
  'v64YakitoriStats',
].map((name) => {
  const pattern = new RegExp('^  function ' + name + '\\([^\\r\\n]*?\\)\\{(?:[^\\r\\n]*|\\r?\\n[\\s\\S]*?^  )\\}(?=\\r?$)', 'gm');
  const matches = script[1].match(pattern) ?? [];
  assert.equal(matches.length, 1, 'expected one ' + name + ' declaration in v64');
  return matches[0];
});

// Stub the external app state used when game.names is missing.
const stats = runInNewContext(declarations.join('\n') + '\nv64YakitoriStats', {
  state: { players: ['A', 'B', 'C'] },
});

test('v64YakitoriStats recalculates selections and ignores cached income and round extras', () => {
  const game = {
    names: ['A', 'B', 'C', 'D'],
    yakitoriRecords: [
      { selected: [true], income: [0, 0, 0, 0] },
      { selected: [true, true, false, false] },
    ],
    roundExtras: [{ yakitori: [200, 200, 200, -600] }],
  };
  // A pays 600 first, then A and B each pay 400. B previously received 200.
  assert.deepEqual(structuredClone(stats(game)), {
    income: [-1000, -200, 600, 600], count: [2, 1, 0, 0], paid: [1000, 400, 0, 0],
  });
});

test('v64YakitoriStats counts all selected players even when nobody receives payment', () => {
  const game = { yakitoriRecords: [{ selected: [] }, { selected: [true, true, true] }] };
  assert.deepEqual(structuredClone(stats(game)), {
    income: [0, 0, 0], count: [1, 1, 1], paid: [0, 0, 0],
  });
});

test('v64YakitoriStats treats malformed records as unselected without falling back', () => {
  const game = {
    yakitoriRecords: [null, {}, { selected: 'yes' }],
    roundExtras: [{ yakitori: [-400, 200, 200] }],
  };
  assert.deepEqual(structuredClone(stats(game)), {
    income: [0, 0, 0], count: [0, 0, 0], paid: [0, 0, 0],
  });
});

test('v64YakitoriStats counts only negative round values when records are empty or invalid', () => {
  const roundExtras = [
    null, { yakitori: {} }, { yakitori: ['-400', 200, 200, 99] },
    { yakitori: [200, '-200'] }, { yakitori: [-200, 0, 200] },
  ];
  for (const yakitoriRecords of [[], null, 'invalid']) {
    assert.deepEqual(structuredClone(stats({ yakitoriRecords, roundExtras })), {
      income: [-400, 0, 400], count: [2, 1, 0], paid: [600, 200, 0],
    });
  }
});

test('v64YakitoriStats uses state players for a missing game and respects an empty roster', () => {
  assert.deepEqual(structuredClone(stats(null)), {
    income: [0, 0, 0], count: [0, 0, 0], paid: [0, 0, 0],
  });
  assert.deepEqual(structuredClone(stats({ names: [] })), { income: [], count: [], paid: [] });
});
