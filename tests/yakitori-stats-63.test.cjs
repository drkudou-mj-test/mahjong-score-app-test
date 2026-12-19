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
  /^  function v63ZeroRow\(names\)[^\r\n]+/gm,
  /^  function v63StatsNames\(game\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
  /^  function v63YakitoriStats\(game\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
].map((pattern) => {
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, 'expected one v63 declaration matching ' + pattern);
  return matches[0];
});

function stats(game) {
  // Stub the external application state used when game.names is absent.
  const yakitoriStats = runInNewContext(declarations.join('\n') + '\nv63YakitoriStats', {
    state: { players: ['A', 'B'] },
  });
  return structuredClone(yakitoriStats(game));
}

test('v63YakitoriStats nets all rounds but counts and totals only negative entries', () => {
  assert.deepEqual(stats({
    names: ['A', 'B', 'C', 'D'],
    roundExtras: [
      { yakitori: [-300, 100, 100, 100] },
      { yakitori: [100, -300, 100, 100] },
      { yakitori: [-150, 50, 50, 50] },
    ],
  }), {
    income: [-350, -150, 250, 250],
    count: [2, 1, 0, 0],
    paid: [450, 300, 0, 0],
  });
});

test('v63YakitoriStats returns zeros for absent games or rounds', () => {
  for (const game of [null, {}, { roundExtras: [] }]) {
    assert.deepEqual(stats(game), { income: [0, 0], count: [0, 0], paid: [0, 0] });
  }
});

test('v63YakitoriStats respects an explicitly empty player list', () => {
  assert.deepEqual(stats({ names: [], roundExtras: [{ yakitori: [-100, 100] }] }),
    { income: [], count: [], paid: [] });
});

test('v63YakitoriStats uses state players, converts numeric strings and ignores surplus seats', () => {
  assert.deepEqual(stats({
    roundExtras: [{ yakitori: ['-10', '0', -50] }, { yakitori: ['10'] }],
  }), { income: [0, 0], count: [1, 0], paid: [10, 0] });
});

test('v63YakitoriStats skips missing and non-array rows and isolates invalid numbers', () => {
  assert.deepEqual(stats({
    roundExtras: [null, {}, { yakitori: { 0: -100 } }, { yakitori: ['invalid', -20] }],
  }), { income: [NaN, -20], count: [0, 1], paid: [0, 20] });
});
