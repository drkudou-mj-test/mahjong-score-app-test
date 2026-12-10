'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const declarations = [
  ['v94-analysis-trend-period-script', 'trendEntry'],
  ['v84-player-icons-script', 'selectedPlayerIndex'],
].map(([id, name]) => {
  const block = html.match(new RegExp(`<script id="${id}">([\\s\\S]*?)</script>`))?.[1];
  assert.ok(block, `expected the ${id} script block`);
  const pattern = new RegExp(`^  function ${name}\\([^\\r\\n]*\\)\\s*\\{\\r?\\n[\\s\\S]*?^  \\}(?=\\r?$)`, 'gm');
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, `expected one ${name} declaration in ${id}`);
  return matches[0];
});

// Both declarations use only their arguments and built-ins, so the VM needs no globals stubbed.
const { trendEntry, selectedPlayerIndex } = runInNewContext(
  declarations.join('\n') + '\n({ trendEntry, selectedPlayerIndex })',
);

test('trendEntry converts the selected score and preserves the game and date', () => {
  const game = { score: [42, 0, 13.5, '-55.5'], date: '2026/12/10' };
  const entry = trendEntry(game, 3);
  assert.equal(entry.game, game);
  assert.deepEqual({ ...entry }, { game, index: 3, score: -55.5, date: '2026/12/10' });
});

test('trendEntry keeps a zero score and defaults a missing date to an empty string', () => {
  const game = { score: [0] };
  assert.deepEqual({ ...trendEntry(game, 0) }, { game, index: 0, score: 0, date: '' });
});

test('trendEntry defaults to zero when the game or selected score is absent', () => {
  assert.deepEqual({ ...trendEntry(undefined, 0) }, {
    game: undefined, index: 0, score: 0, date: '',
  });

  const game = { score: [], date: '2026/12/10' };
  assert.deepEqual({ ...trendEntry(game, 4) }, { game, index: 4, score: 0, date: '2026/12/10' });
});

test('trendEntry returns NaN for a nonnumeric score string', () => {
  const game = { score: ['invalid'], date: '2026/12/10' };
  assert.deepEqual({ ...trendEntry(game, 0) }, {
    game, index: 0, score: NaN, date: '2026/12/10',
  });
});

// Plain objects stub the browser element and its dataset.
test('selectedPlayerIndex uses integer dataset values, including zero', () => {
  assert.equal(selectedPlayerIndex({ dataset: { selectPlayer: '2' } }, 1), 2);
  assert.equal(selectedPlayerIndex({ dataset: { selectPlayer: '0' } }, 1), 0);
});

test('selectedPlayerIndex falls back for missing, nonnumeric and fractional values', () => {
  assert.equal(selectedPlayerIndex({ dataset: {} }, 3), 3);
  for (const selectPlayer of ['invalid', '1.5', 'Infinity']) {
    assert.equal(selectedPlayerIndex({ dataset: { selectPlayer } }, 3), 3);
  }
});

test('selectedPlayerIndex converts an empty dataset value to zero', () => {
  assert.equal(selectedPlayerIndex({ dataset: { selectPlayer: '' } }, 3), 0);
});
