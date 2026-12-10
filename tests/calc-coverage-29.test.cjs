'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const script = html.match(/<script id="v58-landscape-yakuman-history-script">([\s\S]*?)<\/script>/);
assert.ok(script, 'expected the v58 script block');

const declarations = [
  ['v58BaseRow', /^  function v58BaseRow\(\)\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm],
  ['v58TypeText', /^  function v58TypeText\(types\)\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm],
].map(([name, pattern]) => {
  const matches = script[1].match(pattern) ?? [];
  assert.equal(matches.length, 1, 'expected one ' + name + ' declaration in v58');
  return matches[0];
});

// These declarations use only built-ins, so no external stubs are needed.
const { v58BaseRow, v58TypeText } = runInNewContext(
  declarations.join('\n') + '\n({ v58BaseRow, v58TypeText })',
);

test('v58BaseRow initializes all totals and four rank counts', () => {
  // Copy the row to the test realm before comparing prototypes.
  assert.deepEqual(structuredClone(v58BaseRow()), {
    score: 0,
    chip: 0,
    shugi: 0,
    games: 0,
    rankSum: 0,
    ranks: [0, 0, 0, 0],
    yakumanWin: 0,
    yakumanDealIn: 0,
    yakumanTypes: {},
  });
});

test('v58BaseRow creates independent rows and nested values', () => {
  const first = v58BaseRow();
  const second = v58BaseRow();

  first.games = 1;
  first.ranks[0] = 1;
  first.yakumanTypes['国士無双'] = 1;

  assert.equal(second.games, 0);
  assert.deepEqual(structuredClone(second.ranks), [0, 0, 0, 0]);
  assert.deepEqual(structuredClone(second.yakumanTypes), {});
});

test('v58TypeText lists positive counts in entry order', () => {
  assert.equal(v58TypeText({ '国士無双': 1, '大三元': '02', '四暗刻': 3 }),
    '国士無双 1回 / 大三元 2回 / 四暗刻 3回');
});

test('v58TypeText skips zero, negative, and nonnumeric counts', () => {
  assert.equal(v58TypeText({ '国士無双': 0, '大三元': -1, '四暗刻': '不明', '字一色': 1 }),
    '字一色 1回');
});

test('v58TypeText returns a dash when no positive counts remain', () => {
  assert.equal(v58TypeText(), '-');
  for (const types of [null, {}, { '国士無双': '0', '大三元': NaN }]) {
    assert.equal(v58TypeText(types), '-');
  }
});
