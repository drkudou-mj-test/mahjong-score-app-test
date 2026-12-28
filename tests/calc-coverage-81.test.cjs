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
  /^  function v63AllNames\(\)\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
  /^  function v63FilterSet\(\)\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
  /^  function v63HistorySource\(\)\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
].map((pattern) => {
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, 'expected one v63 declaration matching ' + pattern);
  return matches[0];
});

function historySource(state, currentGameSummary = () => assert.fail('unexpected summary lookup')) {
  // Stub the external state and currentGameSummary with synthetic data for each case.
  const result = runInNewContext(declarations.join('\n') + '\nv63HistorySource()', {
    state, currentGameSummary,
  });
  return Array.from(result);
}

test('v63HistorySource prefers saved history even when rounds exist', () => {
  const saved = { names: ['A'] };
  assert.deepEqual(historySource({ history: [saved], rounds: [{}] }), [saved]);
});

test('v63HistorySource returns no games for missing or empty history and rounds', () => {
  assert.deepEqual(historySource({}), []);
  assert.deepEqual(historySource({ history: [], rounds: [] }), []);
});

test('v63HistorySource uses the current summary from the first round and filters it', () => {
  const current = { names: ['A'] };
  const state = { history: [], rounds: [{}], players: ['A'], roster: ['B'] };
  assert.deepEqual(historySource(state, () => current), [current]);
  assert.deepEqual(historySource({ ...state, historyFilterPlayers: ['B'] }, () => current), []);
});

test('v63HistorySource keeps games matching any selected name in history order', () => {
  const first = { names: ['C', 'B'] };
  const last = { names: ['A'] };
  const history = [first, {}, { names: ['C'] }, last];
  assert.deepEqual(historySource({ history, historyFilterPlayers: ['A', 'B', 'unknown'] }),
    [first, last]);
});

test('v63HistorySource keeps all games for invalid, empty, unknown or complete selections', () => {
  const history = [{ names: ['A', 'B'] }, {}];
  for (const historyFilterPlayers of ['A', [], ['unknown'], ['A', 'B']]) {
    assert.deepEqual(historySource({ history, historyFilterPlayers }), [{ names: ['A', 'B'] }, {}]);
  }
});
