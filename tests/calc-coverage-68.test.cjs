'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const script = html.match(/<script id="v55-yakuman-add-script">([\s\S]*?)<\/script>/);
assert.ok(script, 'expected the v55 script block');

const declarations = [
  ['v55RecordMultiplier', /^  function v55RecordMultiplier\(record\) \{\r?\n[\s\S]*?^  \}(?=\r?$)/gm],
  ['v55YakumanText', /^  function v55YakumanText\(record, names\) \{\r?\n[\s\S]*?^  \}(?=\r?$)/gm],
].map(([name, pattern]) => {
  const matches = script[1].match(pattern) ?? [];
  assert.equal(matches.length, 1, 'expected one ' + name + ' declaration in v55');
  return matches[0];
});
// Stub external state and mark formatted amounts to verify the formatter receives the raw payment.
const yakumanText = runInNewContext(declarations.join('\n') + '\nv55YakumanText', {
  state: { players: ['A', 'B', 'C', 'D'] },
  formatRoundedMoney: (amount) => `[${amount}]`,
});

test('v55YakumanText uses explicit names and a per-player amount for tsumo', () => {
  const record = { type: 'tsumo', winner: '0', yakumanName: '国士無双' };
  assert.equal(yakumanText(record, ['東', '南', '西', '北']), '役満 国士無双 ツモ：東（[2000]円オール）');
});

test('v55YakumanText uses state players and the double prefix at multiplier two', () => {
  const record = { type: 'ron', winner: '3', from: '0', yakumanName: '大四喜', multiplier: '2' };
  assert.equal(yakumanText(record), 'ダブル役満 大四喜 ロン：D ← A（[6000]円）');
});

test('v55YakumanText falls back to double when multiplier is zero', () => {
  const record = { type: 'tsumo', winner: 1, yakumanName: '四暗刻単騎', multiplier: 0, double: 2 };
  assert.equal(yakumanText(record), 'ダブル役満 四暗刻単騎 ツモ：B（[4000]円オール）');
});

test('v55YakumanText defaults to ron and placeholder names for a missing record', () => {
  assert.equal(yakumanText(null), '役満 役満 ロン：- ← -（[3000]円）');
});

test('v55YakumanText respects an empty names array and an empty yaku name', () => {
  assert.equal(yakumanText({ winner: 0, from: 1, yakumanName: '' }, []), '役満 役満 ロン：- ← -（[3000]円）');
});

test('v55YakumanText clamps negative multipliers and handles unknown types and invalid seats', () => {
  const record = { type: 'unknown', winner: 4, from: 'bad', multiplier: -1, double: 2, yakumanName: '大三元' };
  assert.equal(yakumanText(record), '役満 大三元 ロン：- ← -（[3000]円）');
});
