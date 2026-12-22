'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const script = html.match(/<script id="v62-yakitori-record-stats-script">([\s\S]*?)<\/script>/);
assert.ok(script, 'expected the v62 script block');

const declarations = [
  ['v62RecordName', /^  function v62RecordName\(record\)\{[^\r\n]+\}(?=\r?$)/gm],
  ['v62YakumanText', /^  function v62YakumanText\(record, names\)\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm],
].map(([name, pattern]) => {
  const matches = script[1].match(pattern) ?? [];
  assert.equal(matches.length, 1, 'expected one ' + name + ' declaration in v62');
  return matches[0];
});

function loadYakumanText(multiplier = 1) {
  // Stub both external helpers. Brackets identify the amount passed to the formatter.
  return runInNewContext(declarations.join('\n') + '\nv62YakumanText', {
    normalizeYakumanMultiplier: () => multiplier,
    formatRoundedMoney: value => '[' + value + ']',
  });
}

test('v62YakumanText prefers yakumanName and resolves a numeric string winner for tsumo', () => {
  const render = loadYakumanText();
  const record = { type: 'tsumo', winner: '1', yakumanName: '大三元', name: '字一色' };
  assert.equal(render(record, ['A', 'B']), '役満 大三元 ツモ：B（[2000]円オール）');
});

test('v62YakumanText uses the double prefix at two and falls back to name for ron', () => {
  const render = loadYakumanText(2);
  const record = { type: 'ron', winner: 0, from: '2', yakumanName: '', name: '国士無双' };
  assert.equal(render(record, ['A', 'B', 'C']), 'ダブル役満 国士無双 ロン：A ← C（[6000]円）');
});

test('v62YakumanText keeps the double prefix above two and scales the tsumo amount', () => {
  const render = loadYakumanText(3);
  assert.equal(render({ type: 'tsumo', winner: 0, name: '字一色' }, ['A']),
    'ダブル役満 字一色 ツモ：A（[6000]円オール）');
});

test('v62YakumanText supplies fallback labels for missing inputs and empty lists', () => {
  const render = loadYakumanText();
  assert.equal(render(), '役満 役満 ロン：- ← -（[3000]円）');
  assert.equal(render({ type: 'tsumo', winner: 0 }, []), '役満 役満 ツモ：-（[2000]円オール）');
});

test('v62YakumanText treats unknown types as ron and replaces invalid player indices', () => {
  const render = loadYakumanText();
  assert.equal(render({ type: 'unknown', winner: 'bad', from: 2 }, ['A', 'B']),
    '役満 役満 ロン：- ← -（[3000]円）');
});

test('v62YakumanText resolves null record indices to zero with a populated list', () => {
  const render = loadYakumanText();
  assert.equal(render(null, ['A', 'B']), '役満 役満 ロン：A ← A（[3000]円）');
});
