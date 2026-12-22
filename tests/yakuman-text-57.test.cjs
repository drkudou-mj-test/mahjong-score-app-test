'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v57-detail-history-compact-fix-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v57 script block');

const declarations = [
  /^  function v57Multiplier\(record\)\s*\{[^\r\n]*\}(?=\r?$)/gm,
  /^  function v57YakumanText\(record, names\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
].map((pattern) => {
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, 'expected one v57 declaration matching ' + pattern);
  return matches[0];
});

// External stubs supply state.players and mark the amount passed to formatRoundedMoney.
const yakumanText = runInNewContext(declarations.join('\n') + '\nv57YakumanText', {
  state: { players: ['A', 'B', 'C', 'D'] },
  formatRoundedMoney: (amount) => '[' + amount + ']',
});

test('single tsumo uses the supplied names and omits the discarder', () => {
  const record = { type: 'tsumo', winner: 0, from: 1, yakumanName: '大三元' };
  assert.equal(yakumanText(record, ['X', 'Y']), '役満 大三元 ツモ：X（[2000]円オール）');
});

test('ron uses state players and prefers multiplier over double at the double threshold', () => {
  const record = { type: 'ron', winner: '3', from: '0', yakumanName: '国士無双', multiplier: '2', double: 3 };
  assert.equal(yakumanText(record), 'ダブル役満 国士無双 ロン：D ← A（[6000]円）');
});

test('tsumo falls back to double when multiplier is absent', () => {
  const record = { type: 'tsumo', winner: 1, double: 2, yakumanName: '四暗刻' };
  assert.equal(yakumanText(record), 'ダブル役満 四暗刻 ツモ：B（[4000]円オール）');
});

test('missing record uses the default yaku and placeholders for both players', () => {
  assert.equal(yakumanText(), '役満 役満 ロン：- ← -（[3000]円）');
});

test('unknown type uses ron, out-of-range players show dashes and negative multiplier clamps to one', () => {
  const record = { type: 'unknown', winner: -1, from: 4, multiplier: -2, yakumanName: '' };
  assert.equal(yakumanText(record), '役満 役満 ロン：- ← -（[3000]円）');
});
