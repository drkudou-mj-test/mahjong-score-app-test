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
  /^  function v59AllNames\(\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
  /^  function v59FilterArray\(\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
  /^  function v59FilterLabel\(\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
].map((pattern) => {
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, 'expected one v59 declaration matching ' + pattern);
  return matches[0];
});

function label(historyFilterPlayers) {
  // Stub the external app state with synthetic names from all three sources.
  const state = {
    roster: ['A', 'B'],
    players: ['B', 'C'],
    history: [{ names: ['D'] }],
    historyFilterPlayers,
  };
  return runInNewContext(declarations.join('\n') + '\nv59FilterLabel()', { state });
}

test('v59FilterLabel shows a single player without a separator', () => {
  assert.equal(label(['C']), '表示フィルタ：C');
});

test('v59FilterLabel skips unknown names and preserves saved order', () => {
  assert.equal(label(['D', 'X', 'A', 'C']), '表示フィルタ：D・A・C');
});

test('v59FilterLabel shows everyone when all distinct players are selected', () => {
  assert.equal(label(['A', 'B', 'C', 'D']), '表示フィルタ：全員');
});

test('v59FilterLabel shows everyone for empty or entirely unknown selections', () => {
  assert.equal(label([]), '表示フィルタ：全員');
  assert.equal(label(['X']), '表示フィルタ：全員');
});

test('v59FilterLabel ignores missing and non-array filters', () => {
  assert.equal(label(), '表示フィルタ：全員');
  assert.equal(label('A'), '表示フィルタ：全員');
});
