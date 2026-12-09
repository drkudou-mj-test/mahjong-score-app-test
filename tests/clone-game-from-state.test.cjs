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
  ['cloneGameFromState', /^  function cloneGameFromState\(\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm],
].map(([name, pattern]) => {
  const matches = script[1].match(pattern) ?? [];
  assert.equal(matches.length, 1, 'expected one ' + name + ' declaration in v67');
  return matches[0];
});

function loadCloneGameFromState(sandbox) {
  return runInNewContext(declarations.join('\n') + '\ncloneGameFromState', sandbox);
}

// The nowStamp sandbox stub always returns "2026/12/09 12:00:00".
const nowStamp = () => '2026/12/09 12:00:00';

test('cloneGameFromState deeply copies game fields and uses nowStamp', () => {
  const state = {
    players: ['A', 'B'],
    seatCount: 2,
    rounds: [[25000, 15000]],
    chips: [1, 2],
    date: '2026/12/9',
    memo: 'test',
    inputBuffer: '250',
  };
  const cloneGameFromState = loadCloneGameFromState({ state, nowStamp });

  const snap = cloneGameFromState();
  // Copy VM-created values to the test realm for strict comparison.
  for (const [key, value] of Object.entries(state)) {
    assert.deepEqual(structuredClone(snap[key]), value, key);
  }
  assert.equal(snap.savedAt, '2026/12/09 12:00:00');
  assert.ok(Object.hasOwn(snap, 'roundChips'));
  assert.equal(snap.roundChips, undefined);

  state.rounds[0][0] = 0;
  assert.equal(snap.rounds[0][0], 25000);
});

test('cloneGameFromState uses an ISO timestamp when nowStamp is absent', () => {
  const cloneGameFromState = loadCloneGameFromState({ state: {} });

  assert.match(cloneGameFromState().savedAt, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
});

test('cloneGameFromState sets every game field to undefined for empty state', () => {
  const cloneGameFromState = loadCloneGameFromState({ state: {}, nowStamp });

  assert.deepEqual(structuredClone(cloneGameFromState()), {
    players: undefined,
    seatCount: undefined,
    rounds: undefined,
    roundChips: undefined,
    roundExtras: undefined,
    roundEndPoints: undefined,
    chips: undefined,
    date: undefined,
    memo: undefined,
    pointDrafts: undefined,
    currentInputIndex: undefined,
    inputBuffer: undefined,
    inputMode: undefined,
    editingRoundIndex: undefined,
    showBonusPanel: undefined,
    bonusDrafts: undefined,
    yakumanRecords: undefined,
    yakitoriRecords: undefined,
    streakRecords: undefined,
    quickRuleOpen: undefined,
    savedAt: '2026/12/09 12:00:00',
  });
});
