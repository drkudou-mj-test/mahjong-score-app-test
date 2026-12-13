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
  ['v63YakumanRecords', /^  function v63YakumanRecords\(game\)\{[^\r\n]+\}(?=\r?$)/gm],
  ['v63RecordName', /^  function v63RecordName\(record\)\{[^\r\n]+\}(?=\r?$)/gm],
  ['v63TypeText', /^  function v63TypeText\(types\)\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm],
  ['v63WinnerTypesForGame', /^  function v63WinnerTypesForGame\(game, playerIndex\)\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm],
].map(([name, pattern]) => {
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, `expected one ${name} declaration in v63`);
  return matches[0];
});

// All helpers come from the v63 block and use only built-ins, so no external stubs are needed.
const v63WinnerTypesForGame = runInNewContext(declarations.join('\n') + '\nv63WinnerTypesForGame');

test('v63WinnerTypesForGame counts each matching record once in first-seen name order', () => {
  const game = {
    yakumanRecords: [
      { winner: 1, yakumanName: '国士無双' },
      { winner: 0, yakumanName: '大三元', type: 'tsumo', multiplier: 2 },
      { winner: '0', yakumanName: '四暗刻', type: 'ron' },
      { winner: 0, yakumanName: '大三元' },
      { winner: 1, yakumanName: '大三元' },
    ],
  };

  assert.equal(v63WinnerTypesForGame(game, 0), '大三元×2 / 四暗刻×1');
  assert.equal(v63WinnerTypesForGame(game, '1'), '国士無双×1 / 大三元×1');
  assert.equal(v63WinnerTypesForGame(game, 2), '-');
});

test('v63WinnerTypesForGame prefers yakumanName and falls back to name or 役満', () => {
  const game = {
    yakumanRecords: [
      { winner: 3, yakumanName: '字一色', name: '緑一色' },
      { winner: 3, yakumanName: '', name: '字一色' },
      { winner: 3, name: '' },
      { winner: 3 },
    ],
  };

  assert.equal(v63WinnerTypesForGame(game, 3), '字一色×2 / 役満×2');
});

test('v63WinnerTypesForGame returns a dash for missing, empty, or non-array records', () => {
  for (const game of [undefined, null, {}, { yakumanRecords: [] }, { yakumanRecords: { winner: 0 } }]) {
    assert.equal(v63WinnerTypesForGame(game, 0), '-');
  }
});

test('v63WinnerTypesForGame skips missing and non-numeric winners for a valid player', () => {
  const game = {
    yakumanRecords: [
      {},
      { winner: 'invalid', yakumanName: '国士無双' },
      { winner: 2, yakumanName: '四暗刻' },
    ],
  };

  assert.equal(v63WinnerTypesForGame(game, 2), '四暗刻×1');
  assert.equal(v63WinnerTypesForGame(game, 'invalid'), '-');
});
