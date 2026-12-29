'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v64-ux-confirm-bonus-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v64 script block');

const declarations = [
  /^  const oldCurrentGameSummaryV64 = [^\r\n]+;/gm,
  /^  currentGameSummary = function\(\)\{\r?\n[\s\S]*?^  \};(?=\r?$)/gm,
  /^  function v64AllNames\(\)\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
  /^  function v64FilterSet\(\)\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
  /^  function v64HistorySource\(\)\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
].map((pattern) => {
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, `expected one v64 declaration matching ${pattern}`);
  return matches[0];
});
const source = declarations.join('\n') + '\nv64HistorySource()';

function historySource(state, currentGameSummary = () => assert.fail('unexpected current summary')) {
  // 外部の state、ARCHIVE_PLAYERS、v64 がラップする旧 currentGameSummary はスタブで与える。
  const result = runInNewContext(source, { state, ARCHIVE_PLAYERS: ['A'], currentGameSummary });
  return structuredClone(result);
}

const first = { names: ['A', 'B'] };
const second = { names: ['C', 'D'] };

test('v64HistorySource prefers saved games in order even with rounds in progress', () => {
  assert.deepEqual(historySource({ history: [first, second], rounds: [{}] }), [first, second]);
});

test('v64HistorySource returns no games for missing or empty inputs', () => {
  assert.deepEqual(historySource({}), []);
  assert.deepEqual(historySource({ history: [], rounds: [] }), []);
});

test('v64HistorySource uses one current summary from the first round onward', () => {
  const state = { history: [], rounds: [{}], players: ['B', 'C'] };
  assert.deepEqual(historySource(state, () => ({ names: ['B', 'C'] })), [
    { names: ['B', 'C'], yakitoriRecords: [] },
  ]);
});

test('v64HistorySource applies the player filter to the current summary too', () => {
  const state = { rounds: [{}], players: ['B', 'C'], historyFilterPlayers: ['A'] };
  assert.deepEqual(historySource(state, () => ({ names: ['B', 'C'] })), []);
});

test('v64HistorySource keeps any matching game and skips games without names', () => {
  const state = { history: [first, {}, second, { names: ['A', 'D'] }], historyFilterPlayers: ['B', 'C'] };
  assert.deepEqual(historySource(state), [first, second]);
});

test('v64HistorySource leaves history unfiltered for invalid, unknown or all players', () => {
  for (const historyFilterPlayers of ['B', ['unknown'], ['A', 'B']]) {
    assert.deepEqual(historySource({ history: [first, {}], historyFilterPlayers }), [first, {}]);
  }
});
