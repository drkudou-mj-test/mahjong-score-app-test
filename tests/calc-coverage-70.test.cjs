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
  /^  function v64Players\(names\)[^\r\n]+\}/gm,
  /^  function v64Fmt\(value\)[^\r\n]+\}/gm,
  /^  function v64Money\(value\)[^\r\n]+\}/gm,
  /^  function v64RecordName\(record\)[^\r\n]+\}/gm,
  /^  function v64YakumanText\(record, names\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
].map((pattern) => {
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, `expected one v64 declaration matching ${pattern}`);
  return matches[0];
});

function loadYakumanText(multiplier, withFormatter = true) {
  // v64ブロック外の state、倍率の正規化、fmt と金額整形はスタブ化する。
  // fmt がない環境では v64Fmt 自身のフォールバックを通す。
  return runInNewContext(declarations.join('\n') + '\nv64YakumanText', {
    state: { players: ['A', 'B', 'C', 'D'] },
    normalizeYakumanMultiplier: () => multiplier,
    fmt: withFormatter ? () => {} : undefined,
    formatRoundedMoney: (value) => value.toLocaleString('ja-JP'),
  });
}

test('v64YakumanText prefers supplied players and yakumanName for tsumo', () => {
  const text = loadYakumanText(1);
  const record = { type: 'tsumo', winner: '0', yakumanName: '国士無双', name: '旧名' };
  assert.equal(text(record, ['東', '南', '西', '北']), '役満 国士無双 ツモ：東（2,000円オール）');
});

test('v64YakumanText uses state players and legacy name for double ron', () => {
  const text = loadYakumanText(2);
  const record = { type: 'ron', winner: 3, from: '1', name: '大四喜' };
  assert.equal(text(record), 'ダブル役満 大四喜 ロン：D ← B（6,000円）');
});

test('v64YakumanText keeps the double label above two and scales the tsumo amount without fmt', () => {
  const text = loadYakumanText(3, false);
  assert.equal(text({ type: 'tsumo', winner: 2, name: '四暗刻' }), 'ダブル役満 四暗刻 ツモ：C（6000円オール）');
});

test('v64YakumanText respects an empty player list and defaults missing fields', () => {
  const text = loadYakumanText(1);
  assert.equal(text({ winner: 0, from: 1 }, []), '役満 役満 ロン：- ← -（3,000円）');
  assert.equal(text(), '役満 役満 ロン：- ← -（3,000円）');
});

test('v64YakumanText falls back to ron and placeholders for invalid type and indices', () => {
  const text = loadYakumanText(1);
  const record = { type: 'unknown', winner: 4, from: -1, name: '字一色' };
  assert.equal(text(record), '役満 字一色 ロン：- ← -（3,000円）');
});
