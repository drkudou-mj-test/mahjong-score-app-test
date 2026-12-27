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
  /^  function v63RecordName\(record\)\s*\{[^\r\n]+\}/gm,
  /^  function v63YakumanText\(record, names\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
].map((pattern) => {
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, `expected one v63 declaration matching ${pattern}`);
  return matches[0];
});
const source = declarations.join('\n') + '\nv63YakumanText';

function loadYakumanText(multiplier) {
  // v63ブロック外の依存はスタブ化し、倍率の正規化と金額の丸めは検証対象から除く。
  return runInNewContext(source, {
    state: { players: ['A', 'B', 'C', 'D'] },
    normalizeYakumanMultiplier: () => multiplier,
    formatRoundedMoney: (value) => value.toLocaleString('ja-JP'),
  });
}

test('v63YakumanText uses supplied names and prefers yakumanName for tsumo', () => {
  const text = loadYakumanText(1);
  const record = { type: 'tsumo', winner: '0', yakumanName: '国士無双', name: '旧名' };
  assert.equal(text(record, ['東', '南', '西', '北']), '役満 国士無双 ツモ：東（2,000円オール）');
});

test('v63YakumanText uses state players and legacy name for double ron', () => {
  const text = loadYakumanText(2);
  const record = { type: 'ron', winner: 3, from: '1', name: '大四喜' };
  assert.equal(text(record), 'ダブル役満 大四喜 ロン：D ← B（6,000円）');
});

test('v63YakumanText doubles the per-player payment for double yakuman tsumo', () => {
  const text = loadYakumanText(2);
  assert.equal(text({ type: 'tsumo', winner: 1, name: '四暗刻単騎' }),
    'ダブル役満 四暗刻単騎 ツモ：B（4,000円オール）');
});

test('v63YakumanText falls back to generic labels for an empty record', () => {
  assert.equal(loadYakumanText(1)({}), '役満 役満 ロン：- ← -（3,000円）');
});

test('v63YakumanText treats unknown types as ron and marks invalid seats', () => {
  const text = loadYakumanText(1);
  assert.equal(text({ type: 'unknown', winner: -1, from: 4, name: '大三元' }),
    '役満 大三元 ロン：- ← -（3,000円）');
});
