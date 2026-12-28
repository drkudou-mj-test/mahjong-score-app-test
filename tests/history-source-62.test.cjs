'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v62-yakitori-record-stats-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v62 script block');

const declarations = [
  /^  function v62AllNames\(\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
  /^  function v62FilterSet\(\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
  /^  function v62HistorySource\(\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
].map((pattern) => {
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, 'expected one v62 declaration matching ' + pattern);
  return matches[0];
});
const source = declarations.join('\n') + '\nv62HistorySource()';

function historySource(state, currentGameSummary = () => assert.fail('unexpected currentGameSummary call')) {
  // 外部依存の state、ARCHIVE_PLAYERS、currentGameSummary はテスト用スタブで与える。
  return Array.from(runInNewContext(source, { state, ARCHIVE_PLAYERS: ['D'], currentGameSummary }));
}

const first = { names: ['A', 'B'] };
const second = { names: ['C'] };
const third = { names: ['B'] };

test('saved history takes priority over current rounds', () => {
  assert.deepEqual(historySource({ history: [first, second], rounds: [{}] }), [first, second]);
});

test('empty or missing history and rounds yield no games', () => {
  assert.deepEqual(historySource({ history: [], rounds: [] }), []);
  assert.deepEqual(historySource({}), []);
});

test('one round supplies the current summary only when it matches the active filter', () => {
  const state = { history: [], rounds: [{}], players: ['A', 'C'], historyFilterPlayers: ['A'] };
  assert.deepEqual(historySource(state, () => first), [first]);
  assert.deepEqual(historySource(state, () => second), []);
});

test('any matching player keeps a game in order and missing names are skipped', () => {
  const history = [first, {}, third, second];
  assert.deepEqual(historySource({ history, historyFilterPlayers: ['A', 'C', 'unknown'] }), [first, second]);
});

test('empty, unknown or malformed selections leave history unfiltered', () => {
  for (const historyFilterPlayers of [[], ['unknown'], 'A', null]) {
    assert.deepEqual(historySource({ history: [first, second], historyFilterPlayers }), [first, second]);
  }
});

test('selecting every known player disables filtering even for games without names', () => {
  const history = [first, {}];
  const state = { history, roster: ['C'], players: ['E'], historyFilterPlayers: ['A', 'B', 'C', 'D', 'E'] };
  assert.deepEqual(historySource(state), [first, {}]);
});
