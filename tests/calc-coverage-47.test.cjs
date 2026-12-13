'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const script = html.match(/<script id="v59-filter-implemented-script">([\s\S]*?)<\/script>/);
assert.ok(script, 'expected the v59 script block');

const declarations = [
  ['v59YakumanRecords', /^  function v59YakumanRecords\(game\)\{[^\r\n]*\}(?=\r?$)/gm],
  ['v59TypeText', /^  function v59TypeText\(types\)\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm],
  ['v59WinnerTypesForGame', /^  function v59WinnerTypesForGame\(game, playerIndex\)\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm],
].map(([name, pattern]) => {
  const matches = script[1].match(pattern) ?? [];
  assert.equal(matches.length, 1, `expected one ${name} declaration in v59`);
  return matches[0];
});

// Both helpers come from the v59 block. No external dependencies require stubs.
const winnerTypes = runInNewContext(declarations.join('\n') + '\nv59WinnerTypesForGame', {});

test('counts matching winner records once each and keeps the first-seen type order', () => {
  const game = { yakumanRecords: [
    { winner: 1, yakumanName: '国士無双', type: 'ron', multiplier: 2 },
    { winner: 0, yakumanName: '国士無双' },
    { winner: '1', yakumanName: '大三元', type: 'tsumo' },
    { winner: 1, yakumanName: '国士無双' },
  ] };

  assert.equal(winnerTypes(game, 1), '国士無双×2 / 大三元×1');
});

test('matches seat zero with a string index and uses the available yakuman name', () => {
  const game = { yakumanRecords: [
    { winner: 0, yakumanName: '四暗刻', name: '別名' },
    { winner: 0, yakumanName: '', name: '字一色' },
    { winner: 0 },
  ] };

  assert.equal(winnerTypes(game, '0'), '四暗刻×1 / 字一色×1 / 役満×1');
});

test('returns a dash for empty or missing records', () => {
  for (const game of [undefined, null, {}, { yakumanRecords: [] }]) {
    assert.equal(winnerTypes(game, 0), '-');
  }
});

test('returns a dash for a non-array record collection', () => {
  const record = { winner: 1, yakumanName: '大三元' };
  for (const yakumanRecords of [record, 'invalid', null]) {
    assert.equal(winnerTypes({ yakumanRecords }, 1), '-');
  }
});

test('returns a dash when no record matches the requested winner', () => {
  const game = { yakumanRecords: [
    { winner: 0, yakumanName: '大三元' },
    { winner: 'invalid', yakumanName: '国士無双' },
    { yakumanName: '四暗刻' },
  ] };

  assert.equal(winnerTypes(game, 3), '-');
  assert.equal(winnerTypes(game, 'invalid'), '-');
});
