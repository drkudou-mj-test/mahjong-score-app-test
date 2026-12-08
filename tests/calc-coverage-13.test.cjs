'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
const statsPattern = /^  function yakitoriStats\([^\r\n]*$/gm;
assert.equal([...html.matchAll(statsPattern)].length, 1);
const [, script] = scripts.find(([, body]) => body.match(statsPattern));
const declarations = [
  ['players', /^  const players = [^\r\n]+$/gm],
  ['zeroRow', /^  const zeroRow = [^\r\n]+$/gm],
  ['yakitoriIncomeFromSelected', /^  function yakitoriIncomeFromSelected\([^\r\n]*\r?\n[\s\S]*?^  \}(?=\r?$)/gm],
  ['normalizeYakitoriRecords', /^  function normalizeYakitoriRecords\([^\r\n]*$/gm],
  ['yakitoriStats', statsPattern],
].map(([name, pattern]) => {
  const matches = script.match(pattern) ?? [];
  assert.equal(matches.length, 1, 'expected one ' + name + ' declaration in the yakitoriStats script');
  return matches[0];
});

const names = ['A', 'B', 'C', 'D'];
const yakitoriStats = runInNewContext(
  declarations.join('\n') + '\nyakitoriStats',
  { state: { players: names } },
);

const zero = [0, 0, 0, 0];
const noStats = { income: zero, count: zero, paid: zero };

for (const [selected, income, count, paid] of [
  [[1], [-600, 200, 200, 200], [1, 0, 0, 0], [600, 0, 0, 0]],
  // The helper in this script uses a flat 200 yen per player for the 2–2 split.
  [[true, true], [-200, -200, 200, 200], [1, 1, 0, 0], [200, 200, 0, 0]],
  [[true, true, true], [-200, -200, -200, 600], [1, 1, 1, 0], [200, 200, 200, 0]],
  [[true, true, true, true], zero, [1, 1, 1, 1], zero],
]) {
  test('yakitoriStats aggregates a record with ' + selected.length + ' selected', () => {
    const game = { names, yakitoriRecords: [{ selected, income: zero }] };
    assert.deepEqual(structuredClone(yakitoriStats(game)), { income, count, paid });
  });
}

test('yakitoriStats adds payments independently of net income across records', () => {
  const game = {
    names,
    yakitoriRecords: [
      null,
      { selected: 'invalid' },
      { selected: [true] },
      { selected: [true, true] },
      { selected: [false, false, false, true] },
    ],
    roundExtras: [{ yakitori: [999] }],
  };
  assert.deepEqual(structuredClone(yakitoriStats(game)), {
    income: [-600, 200, 600, -200],
    count: [2, 1, 0, 1],
    paid: [800, 200, 0, 600],
  });
});

test('yakitoriStats keeps record precedence when no record has a selection', () => {
  const game = {
    names,
    yakitoriRecords: [null, {}, { selected: [] }],
    roundExtras: [{ yakitori: [-600, 200, 200, 200] }],
  };
  assert.deepEqual(structuredClone(yakitoriStats(game)), noStats);
});

test('yakitoriStats uses round extras and state players for missing, empty, or non-array records', () => {
  const roundExtras = [
    null,
    {},
    { yakitori: 'invalid' },
    { yakitori: ['-600', '200', 200, 200, 999] },
    { yakitori: [200, '-400', 0, '-400'] },
    { yakitori: [-200, null] },
  ];
  for (const game of [{ roundExtras }, { roundExtras, yakitoriRecords: [] }, { roundExtras, yakitoriRecords: {} }]) {
    assert.deepEqual(structuredClone(yakitoriStats(game)), {
      income: [-600, -200, 200, -200],
      count: [2, 1, 0, 1],
      paid: [800, 400, 0, 400],
    });
  }
});

test('yakitoriStats applies numeric conversion to round extras before counting payments', () => {
  const game = { roundExtras: [{ yakitori: ['invalid', NaN, false, true] }] };
  assert.deepEqual(structuredClone(yakitoriStats(game)), {
    income: [NaN, 0, 0, 1],
    count: zero,
    paid: zero,
  });
});

test('yakitoriStats returns zero totals without usable inputs', () => {
  for (const game of [undefined, null, {}, { roundExtras: {} }]) {
    assert.deepEqual(structuredClone(yakitoriStats(game)), noStats);
  }
});

test('yakitoriStats uses an explicitly empty names array', () => {
  const game = { names: [], roundExtras: [{ yakitori: [-600] }] };
  assert.deepEqual(structuredClone(yakitoriStats(game)), { income: [], count: [], paid: [] });
});
