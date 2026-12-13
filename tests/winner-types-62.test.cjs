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
  /^  function v62YakumanRecords\(game\)\{[^\r\n]+\}(?=\r?$)/gm,
  /^  function v62RecordName\(record\)\{[^\r\n]+\}(?=\r?$)/gm,
  /^  function v62TypeText\(types\)\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
  /^  function v62WinnerTypesForGame\(game, playerIndex\)\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
].map((pattern) => {
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, `expected one v62 declaration matching ${pattern}`);
  return matches[0];
});

// All helpers come from the same script block. No external dependencies need stubs.
const winnerTypes = runInNewContext(declarations.join('\n') + '\nv62WinnerTypesForGame');

test('v62WinnerTypesForGame counts each record once for its winner in first-seen order', () => {
  const game = {
    yakumanRecords: [
      { winner: 0, yakumanName: '大三元' },
      { winner: 3, yakumanName: '四暗刻' },
      { winner: '0', yakumanName: '国士無双', multiplier: 2 },
      { winner: 0, yakumanName: '大三元' },
    ],
  };

  assert.equal(winnerTypes(game, 0), '大三元×2 / 国士無双×1');
  assert.equal(winnerTypes(game, '3'), '四暗刻×1');
  assert.equal(winnerTypes(game, 1), '-');
});

test('v62WinnerTypesForGame prefers yakumanName and falls back to name or 役満', () => {
  const game = {
    yakumanRecords: [
      { winner: 0, yakumanName: '字一色', name: '大三元' },
      { winner: 0, yakumanName: '', name: '字一色' },
      { winner: 0, yakumanName: '', name: '' },
      { winner: 0 },
    ],
  };

  assert.equal(winnerTypes(game, 0), '字一色×2 / 役満×2');
});

test('v62WinnerTypesForGame returns a dash for absent, empty, or non-array records', () => {
  for (const game of [undefined, null, {}, { yakumanRecords: [] }, { yakumanRecords: { winner: 0 } }]) {
    assert.equal(winnerTypes(game, 0), '-');
  }
});

test('v62WinnerTypesForGame matches only winner values that convert to the requested number', () => {
  const game = {
    yakumanRecords: [
      null,
      { yakumanName: '大三元' },
      { winner: 'invalid', yakumanName: '四暗刻' },
      { winner: 0, yakumanName: '国士無双' },
    ],
  };

  // A null record converts to winner 0 and uses the default name.
  assert.equal(winnerTypes(game, 0), '役満×1 / 国士無双×1');
  assert.equal(winnerTypes(game, 'invalid'), '-');
});
