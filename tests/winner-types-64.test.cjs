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
  ['v64YakumanRecords', /^  function v64YakumanRecords\(game\)\{[^\r\n]+\}(?=\r?$)/gm],
  ['v64RecordName', /^  function v64RecordName\(record\)\{[^\r\n]+\}(?=\r?$)/gm],
  ['v64TypeText', /^  function v64TypeText\(types\)\{[^\r\n]+\}(?=\r?$)/gm],
  ['v64WinnerTypesForGame', /^  function v64WinnerTypesForGame\(game, playerIndex\)\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm],
].map(([name, pattern]) => {
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, `expected one ${name} declaration in v64`);
  return matches[0];
});

// All dependencies are v64 helpers extracted above or JavaScript built-ins, so no external stubs are needed.
const winnerTypesForGame = runInNewContext(declarations.join('\n') + '\nv64WinnerTypesForGame');

test('v64WinnerTypesForGame counts one occurrence per matching record in first-seen order', () => {
  const game = { yakumanRecords: [
    { winner: 3, yakumanName: '大三元', type: 'tsumo' },
    { winner: 0, from: 3, yakumanName: '字一色', type: 'ron' },
    { winner: 3, from: 1, yakumanName: '国士無双', type: 'ron', multiplier: 2 },
    { winner: 3, from: 2, yakumanName: '大三元', type: 'ron' },
  ] };

  assert.equal(winnerTypesForGame(game, 3), '大三元×2 / 国士無双×1');
  assert.equal(winnerTypesForGame(game, 0), '字一色×1');
  assert.equal(winnerTypesForGame(game, 1), '-');
});

test('v64WinnerTypesForGame compares numeric winner indices and uses fallback names', () => {
  const game = { yakumanRecords: [
    { winner: '0', yakumanName: '四暗刻', name: '大三元' },
    { winner: 0, yakumanName: '', name: '四暗刻' },
    { winner: 0 },
  ] };

  assert.equal(winnerTypesForGame(game, 0), '四暗刻×2 / 役満×1');
  assert.equal(winnerTypesForGame(game, '0'), '四暗刻×2 / 役満×1');
});

test('v64WinnerTypesForGame returns a dash for missing or empty record lists', () => {
  for (const game of [undefined, null, {}, { yakumanRecords: [] }]) {
    assert.equal(winnerTypesForGame(game, 0), '-');
  }
});

test('v64WinnerTypesForGame returns a dash for non-array record lists', () => {
  for (const yakumanRecords of [{ winner: 0 }, '大三元']) {
    assert.equal(winnerTypesForGame({ yakumanRecords }, 0), '-');
  }
});

test('v64WinnerTypesForGame does not match nonnumeric or missing winner indices', () => {
  const game = { yakumanRecords: [
    { winner: 'invalid', yakumanName: '大三元' },
    { yakumanName: '国士無双' },
    { winner: 0, yakumanName: '四暗刻' },
  ] };

  assert.equal(winnerTypesForGame(game, 0), '四暗刻×1');
  assert.equal(winnerTypesForGame(game, 'invalid'), '-');
  assert.equal(winnerTypesForGame(game), '-');
});
