'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v113-history-scroll-and-bonus-isolation">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v113 script block');

const declarations = [
  /^  const arr = [^\r\n]+;/gm,
  /^  const normalizeDate = [^\r\n]+;/gm,
  /^  function compactKey\(game\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
  /^  function currentHistoryGame\(\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
].map((pattern) => {
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, `expected one v113 declaration matching ${pattern}`);
  return matches[0];
});
const source = declarations.join('\n') + '\n({ currentHistoryGame, compactKey })';

function loadFunctions(state) {
  return runInNewContext(source, { state, btoa, unescape });
}

const first = { date: '2026/12/8' };
const second = { date: '2026/12/9' };

test('currentHistoryGame finds the second game by its v108 key', () => {
  const state = { history: [first, second], v58EditingHistoryDate: first.date };
  const { currentHistoryGame, compactKey } = loadFunctions(state);
  state.v108EditingHistoryKey = compactKey(second);
  assert.equal(currentHistoryGame(), second);
});

test('currentHistoryGame checks keys in v109, v108, v104, v101 order', () => {
  for (const [higher, lower] of [[109, 108], [108, 104], [104, 101]]) {
    const state = { history: [first, second] };
    const { currentHistoryGame, compactKey } = loadFunctions(state);
    state[`v${higher}EditingHistoryKey`] = compactKey(second);
    state[`v${lower}EditingHistoryKey`] = compactKey(first);
    assert.equal(currentHistoryGame(), second, `v${higher} takes priority over v${lower}`);
  }
});

test('currentHistoryGame falls back to the normalized date when no key matches', () => {
  const state = { history: [first, second], v58EditingHistoryDate: '2026-12-9' };
  const { currentHistoryGame } = loadFunctions(state);
  assert.equal(currentHistoryGame(), second);

  state.v109EditingHistoryKey = 'missing-key';
  assert.equal(currentHistoryGame(), second);
});

test('currentHistoryGame returns null when neither the key nor the date matches', () => {
  const { currentHistoryGame } = loadFunctions({
    history: [first, second],
    v109EditingHistoryKey: 'missing-key',
    v58EditingHistoryDate: '2026/12/10',
  });
  assert.equal(currentHistoryGame(), null);
});

test('currentHistoryGame returns null for empty and non-array history', () => {
  for (const history of [[], second]) {
    const { currentHistoryGame } = loadFunctions({
      history,
      v58EditingHistoryDate: second.date,
    });
    assert.equal(currentHistoryGame(), null);
  }
});

test('currentHistoryGame skips the date lookup when the editing date is absent', () => {
  const game = {
    get date() {
      assert.fail('history date should not be read');
    },
  };
  const { currentHistoryGame } = loadFunctions({ history: [game] });
  assert.equal(currentHistoryGame(), null);
});
