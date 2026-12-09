'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const script = html.match(/<script id="v113-history-scroll-and-bonus-isolation">([\s\S]*?)<\/script>/);
assert.ok(script, 'expected the v113 script block');

const declarations = [
  ['clone', /^  const clone = \(value\) => \{\r?\n[\s\S]*?^  \};(?=\r?$)/gm],
  ['arr', /^  const arr = \(value\) => [^\r\n]+;(?=\r?$)/gm],
  ['normalizeRoundExtra', /^  function normalizeRoundExtra\(extra\) \{\r?\n[\s\S]*?^  \}(?=\r?$)/gm],
  ['isolateCurrentBonusFromHistory', /^  function isolateCurrentBonusFromHistory\(\) \{\r?\n[\s\S]*?^  \}(?=\r?$)/gm],
].map(([name, pattern]) => {
  const matches = script[1].match(pattern) ?? [];
  assert.equal(matches.length, 1, 'expected one ' + name + ' declaration in v113');
  return matches[0];
});

function loadIsolateCurrentBonusFromHistory(sandbox, currentHistoryGame) {
  // Each test supplies a currentHistoryGame stub that controls which game is returned.
  return runInNewContext(declarations.join('\n') + '\nisolateCurrentBonusFromHistory', {
    ...sandbox,
    currentHistoryGame,
  });
}

function unexpectedHistoryLookup() {
  assert.fail('currentHistoryGame should not be called without a truthy state');
}

test('isolateCurrentBonusFromHistory exits when state is absent', () => {
  const isolate = loadIsolateCurrentBonusFromHistory({}, unexpectedHistoryLookup);
  assert.doesNotThrow(isolate);
});

test('isolateCurrentBonusFromHistory exits when state is falsy', () => {
  for (const state of [undefined, null, false, 0, NaN, '']) {
    const isolate = loadIsolateCurrentBonusFromHistory({ state }, unexpectedHistoryLookup);
    assert.doesNotThrow(isolate);
  }
});

test('isolateCurrentBonusFromHistory preserves state when the game is missing', () => {
  const expected = {
    yakitoriRecords: [{ selected: [false, true] }],
    streakRecords: [{ winner: 1 }],
    roundExtras: [{ yakitori: [0, 1], shugi: [3] }],
  };
  const state = structuredClone(expected);
  const isolate = loadIsolateCurrentBonusFromHistory({ state }, () => null);

  isolate();

  assert.deepEqual(state, expected);
});

test('isolateCurrentBonusFromHistory deep-copies records and normalizes round extras', () => {
  const state = {
    yakitoriRecords: [{ selected: [false, true] }],
    streakRecords: [{ winner: 1 }],
    roundExtras: [{ yakitori: [0, 1], shugi: [3] }],
    memo: 'keep',
  };
  const game = {
    yakitoriRecords: [{ selected: [true, false] }],
    streakRecords: [{ winner: 0 }],
    roundExtras: [{ yakitori: ['1', 0], shugi: [2] }, null, { yakitori: {}, shugi: ['3'] }],
  };
  const expected = {
    yakitoriRecords: [{ selected: [true, false] }],
    streakRecords: [{ winner: 0 }],
    roundExtras: [
      { yakitori: [1, 0], shugi: [2] },
      { yakitori: [], shugi: [] },
      { yakitori: [], shugi: [3] },
    ],
    memo: 'keep',
  };
  const isolate = loadIsolateCurrentBonusFromHistory({ state }, () => game);

  isolate();

  // Copy VM-created values to the test realm before comparing prototypes.
  assert.deepEqual(structuredClone(state), expected);
  game.yakitoriRecords[0].selected[0] = false;
  game.streakRecords[0].winner = 1;
  game.roundExtras[0].yakitori[0] = '9';
  game.roundExtras[0].shugi[0] = 5;
  assert.deepEqual(structuredClone(state), expected);
});

test('isolateCurrentBonusFromHistory clears missing bonus records and preserves missing round extras', () => {
  const roundExtras = [{ yakitori: [1], shugi: [2] }];
  const state = {
    yakitoriRecords: [{ selected: [true] }],
    streakRecords: [{ winner: 0 }],
    roundExtras,
  };
  const isolate = loadIsolateCurrentBonusFromHistory({ state }, () => ({}));

  isolate();

  assert.deepEqual(structuredClone(state), {
    yakitoriRecords: [],
    streakRecords: [],
    roundExtras: [{ yakitori: [1], shugi: [2] }],
  });
  assert.equal(state.roundExtras, roundExtras);
});

test('isolateCurrentBonusFromHistory handles non-array bonus fields', () => {
  const roundExtras = [{ yakitori: [1], shugi: [2] }];
  const state = {
    yakitoriRecords: [{ selected: [true] }],
    streakRecords: [{ winner: 0 }],
    roundExtras,
  };
  const game = { yakitoriRecords: {}, streakRecords: 'invalid', roundExtras: {} };
  const isolate = loadIsolateCurrentBonusFromHistory({ state }, () => game);

  isolate();

  assert.deepEqual(structuredClone(state), {
    yakitoriRecords: [],
    streakRecords: [],
    roundExtras: [{ yakitori: [1], shugi: [2] }],
  });
  assert.equal(state.roundExtras, roundExtras);
});
