'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v53-detail-income-yakuman-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v53 script block');

const declarations = [
  /^  function v53RecordMultiplier\(record\) \{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
  /^  function v53YakumanText\(record, names\) \{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
].map((pattern) => {
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, `expected one v53 declaration matching ${pattern}`);
  return matches[0];
});

function loadYakumanText() {
  // Stub external state and formatRoundedMoney to isolate the v53 text and amounts.
  return runInNewContext(declarations.join('\n') + '\nv53YakumanText', {
    state: { players: ['東', '南', '西', '北'] },
    formatRoundedMoney: (value) => value.toLocaleString('ja-JP'),
  });
}

test('tsumo defaults to a single yakuman and uses state players', () => {
  const text = loadYakumanText();
  assert.equal(text({ type: 'tsumo', winner: 0 }), '役満 ツモ：東（2,000円オール）');
});

test('double ron uses supplied names and numeric string indices', () => {
  const text = loadYakumanText();
  const record = { type: 'ron', winner: '01', from: '00', multiplier: '2' };
  assert.equal(text(record, ['甲', '乙']), 'ダブル役満 ロン：乙 ← 甲（6,000円）');
});

test('tsumo falls back to double when multiplier is zero', () => {
  const text = loadYakumanText();
  assert.equal(text({ type: 'tsumo', winner: 3, multiplier: 0, double: 2 }),
    'ダブル役満 ツモ：北（4,000円オール）');
});

test('a negative multiplier takes precedence over double and is clamped to one', () => {
  const text = loadYakumanText();
  assert.equal(text({ type: 'ron', winner: 2, from: 1, multiplier: -1, double: 2 }),
    '役満 ロン：西 ← 南（3,000円）');
});

test('an empty names list overrides state and an empty record defaults to ron', () => {
  const text = loadYakumanText();
  assert.equal(text({ winner: 0, from: 1 }, []), '役満 ロン：- ← -（3,000円）');
  assert.equal(text({}), '役満 ロン：- ← -（3,000円）');
});

test('an unknown type uses ron and an out-of-range payer becomes a dash', () => {
  const text = loadYakumanText();
  assert.equal(text({ type: 'unknown', winner: 1, from: 4, multiplier: 3 }),
    'ダブル役満 ロン：南 ← -（9,000円）');
});
