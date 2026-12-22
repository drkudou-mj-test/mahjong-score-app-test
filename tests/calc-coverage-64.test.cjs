'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v62-yakitori-record-stats-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v62 script block');

const declarations = [
  /^  function v62ZeroRow\(names\)\{[^\r\n]+\}(?=\r?$)/gm,
  /^  function v62SumRows\(rows, key, names\)\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
  /^  function v62YakumanIncome\(records, names\)\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
  /^  function v62ExportYakumanMoney\(game, records\)\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
].map((pattern) => {
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, 'expected one v62 declaration matching ' + pattern);
  return matches[0];
});

// Stub external state and supply already-normalized multipliers for the v62 block.
const exportMoney = runInNewContext(declarations.join('\n') + '\nv62ExportYakumanMoney', {
  state: { players: ['X', 'Y'] },
  normalizeYakumanMultiplier: (record) => record.multiplier,
});

test('v62ExportYakumanMoney prioritizes records and combines double tsumo with ron', () => {
  const game = { names: ['A', 'B', 'C', 'D'], roundExtras: [{ shugi: [100, -100, 0, 0] }] };
  const records = [
    { type: 'tsumo', winner: 0, multiplier: 2 },
    { type: 'ron', winner: 3, from: 0, multiplier: 1 },
  ];
  assert.deepEqual([...exportMoney(game, records)], [9000, -4000, -4000, -1000]);
});

test('v62ExportYakumanMoney sums only shugi by seat when records are empty', () => {
  const game = {
    names: ['A', 'B', 'C'],
    roundExtras: [
      { shugi: ['300', -100, -200, 999], yakitori: [1, 2, 3] },
      null, { shugi: 'bad' }, { shugi: [-50, 50] },
    ],
  };
  assert.deepEqual([...exportMoney(game, [])], [250, -50, -200]);
});

test('v62ExportYakumanMoney skips invalid records without falling back to shugi', () => {
  const game = { names: ['A', 'B', 'C'], roundExtras: [{ shugi: [100, -100, 0] }] };
  const records = [
    { type: 'tsumo', winner: 3, multiplier: 1 },
    { type: 'ron', winner: 1, from: 1, multiplier: 1 },
    { type: 'ron', winner: 0, from: -1, multiplier: 1 },
  ];
  assert.deepEqual([...exportMoney(game, records)], [0, 0, 0]);
});

test('v62ExportYakumanMoney returns zeros without extras and no seats without names', () => {
  assert.deepEqual([...exportMoney({ names: ['A', 'B', 'C'] }, [])], [0, 0, 0]);
  assert.deepEqual([...exportMoney({}, [])], []);
  assert.deepEqual([...exportMoney({}, [{ type: 'tsumo', winner: 0, multiplier: 1 }])], []);
});
