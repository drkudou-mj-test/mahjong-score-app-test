'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v59-filter-implemented-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v59 script block');

const declarations = [
  'v59AllNames', 'v59FilterArray', 'v59FilterSet', 'v59GameMatchesFilter', 'v59HistorySource',
].map((name) => {
  const pattern = new RegExp('^  function ' + name + String.raw`\([^\r\n]*\)\{\r?\n[\s\S]*?^  \}(?=\r?$)`, 'gm');
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, 'expected one v59 declaration for ' + name);
  return matches[0];
});

// Stub external state and currentGameSummary. Only fallback cases supply a summary.
function historySource(state, currentGameSummary = () => assert.fail('unexpected summary lookup')) {
  const source = runInNewContext(declarations.join('\n') + '\nv59HistorySource', {
    state, currentGameSummary,
  });
  return Array.from(source());
}

test('v59HistorySource keeps matching saved games in order even with rounds in progress', () => {
  const first = { names: ['A', 'B'] };
  const last = { names: ['C'] };
  const history = [first, { names: ['A'] }, {}, last];
  assert.deepEqual(historySource({
    history, rounds: [{}], historyFilterPlayers: ['B', 'C', 'unknown'],
  }), [first, last]);
});

test('v59HistorySource does not fall back when the only saved game is filtered out', () => {
  assert.deepEqual(historySource({
    history: [{ names: ['A'] }], rounds: [{}], roster: ['B'], historyFilterPlayers: ['B'],
  }), []);
});

test('v59HistorySource uses one current summary for the first round without saved history', () => {
  const current = { names: ['A'] };
  let calls = 0;
  const result = historySource({ history: [], rounds: [{}] }, () => {
    calls++;
    return current;
  });
  assert.equal(calls, 1);
  assert.deepEqual(result, [current]);
});

test('v59HistorySource also filters the current summary when history is missing', () => {
  const state = { rounds: [{}], players: ['A', 'B'], historyFilterPlayers: ['B'] };
  assert.deepEqual(historySource(state, () => ({ names: ['A'] })), []);
});

test('v59HistorySource returns no games without history or rounds', () => {
  for (const state of [{}, { history: [], rounds: [] }, { history: null, rounds: null }]) {
    assert.deepEqual(historySource(state), []);
  }
});

test('v59HistorySource leaves all games visible for invalid, stale or all-player filters', () => {
  const history = [{ names: ['A'] }, { names: ['B'] }, {}];
  for (const historyFilterPlayers of ['A', ['unknown'], ['A', 'B']]) {
    assert.deepEqual(historySource({ history, historyFilterPlayers }), history);
  }
});
