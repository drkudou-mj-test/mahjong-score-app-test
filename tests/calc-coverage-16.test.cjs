'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const script = html.match(/<script id="v67-separate-live-history-draft-script">([\s\S]*?)<\/script>/);
assert.ok(script, 'expected the v67 script block');

const declarations = [
  ['GAME_KEYS', /^  const GAME_KEYS = \[\r?\n[\s\S]*?^  \];(?=\r?$)/gm],
  ['cloneDeep', /^  function cloneDeep\(value\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm],
  ['applyGameSnapshot', /^  function applyGameSnapshot\(snapshot\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm],
].map(([name, pattern]) => {
  const matches = script[1].match(pattern) ?? [];
  assert.equal(matches.length, 1, 'expected one ' + name + ' declaration in v67');
  return matches[0];
});

function loadApplyGameSnapshot(state) {
  return runInNewContext(declarations.join('\n') + '\napplyGameSnapshot', { state });
}

test('applyGameSnapshot rejects non-objects without changing state', () => {
  const state = { date: '2026/12/9', rounds: [[25000, 15000]] };
  const applyGameSnapshot = loadApplyGameSnapshot(state);

  for (const snapshot of [null, undefined, 'x', '', 0, 1, false, true]) {
    assert.equal(applyGameSnapshot(snapshot), false);
    assert.deepEqual(state, { date: '2026/12/9', rounds: [[25000, 15000]] });
  }
});

test('applyGameSnapshot restores and deeply copies the game fields', () => {
  const state = { players: ['C'], memo: 'old memo' };
  const applyGameSnapshot = loadApplyGameSnapshot(state);
  const game = {
    players: ['A', 'B'],
    seatCount: 2,
    rounds: [[25000, 15000]],
    roundChips: [[1, 2]],
    roundExtras: [[]],
    roundEndPoints: [[25000, 15000]],
    chips: [1, 2],
    date: '2026/12/9',
    memo: 'test memo',
    pointDrafts: [25000, null],
    currentInputIndex: 1,
    inputBuffer: '250',
    inputMode: 'chip',
    editingRoundIndex: 1,
    showBonusPanel: 1,
    bonusDrafts: { yakitori: [1] },
    yakumanRecords: [],
    yakitoriRecords: [],
    streakRecords: [],
    quickRuleOpen: true,
  };
  const snapshot = { ...game, savedAt: 'ignored metadata' };

  assert.equal(applyGameSnapshot(snapshot), true);
  // Copy VM-created values to the test realm before comparing prototypes.
  assert.deepEqual(structuredClone(state), { ...game, showBonusPanel: true });

  snapshot.rounds[0][0] = 0;
  snapshot.bonusDrafts.yakitori[0] = 0;
  assert.equal(state.rounds[0][0], 25000);
  assert.equal(state.bonusDrafts.yakitori[0], 1);
});

test('applyGameSnapshot fills defaults for an empty snapshot and state', () => {
  const state = {};
  const applyGameSnapshot = loadApplyGameSnapshot(state);

  assert.equal(applyGameSnapshot({}), true);
  assert.deepEqual(structuredClone(state), {
    players: [],
    seatCount: 4,
    rounds: [],
    roundChips: [],
    roundExtras: [],
    chips: [],
    pointDrafts: [],
    currentInputIndex: 0,
    inputBuffer: '00',
    inputMode: 'point',
    editingRoundIndex: null,
    showBonusPanel: false,
    bonusDrafts: {},
  });
});

test('applyGameSnapshot normalizes invalid arrays and coerces input fields', () => {
  const state = {};
  const applyGameSnapshot = loadApplyGameSnapshot(state);

  assert.equal(applyGameSnapshot({
    players: ['A', 'B'],
    seatCount: '3',
    rounds: {},
    roundChips: 1,
    roundExtras: 'invalid',
    chips: {},
    pointDrafts: 'invalid',
    currentInputIndex: '2',
    inputBuffer: 250,
    inputMode: '',
    editingRoundIndex: 1.5,
    showBonusPanel: 0,
    bonusDrafts: 'invalid',
  }), true);
  assert.deepEqual(structuredClone(state), {
    players: ['A', 'B'],
    seatCount: 3,
    rounds: [],
    roundChips: [],
    roundExtras: [],
    chips: [0, 0],
    pointDrafts: [null, null],
    currentInputIndex: 2,
    inputBuffer: '250',
    inputMode: 'point',
    editingRoundIndex: null,
    showBonusPanel: false,
    bonusDrafts: {},
  });
});

test('applyGameSnapshot preserves omitted fields and falls back to the player count', () => {
  const rounds = [[25000, 15000]];
  const state = { date: '2026/12/9', rounds, seatCount: 0 };
  const applyGameSnapshot = loadApplyGameSnapshot(state);
  const snapshot = Object.assign(Object.create({ date: '2026/12/10' }), {
    players: ['A', 'B'],
  });

  assert.equal(applyGameSnapshot(snapshot), true);
  assert.equal(state.date, '2026/12/9');
  assert.equal(state.rounds, rounds);
  assert.equal(state.seatCount, 2);
});
