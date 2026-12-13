'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v63-streak-settlement-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v63 streak settlement script block');

const declarations = [
  /^  function v63StreakRate\(count\)\{[^\r\n]+\}(?=\r?$)/gm,
  /^  function v63NormalizeStreak\(record\)\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
  /^  function v63StreakIncome\(records, names\)\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
].map((pattern) => {
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, `expected one v63 declaration matching ${pattern}`);
  return matches[0];
});
const source = declarations.join('\n') + '\nv63StreakIncome';

function loadStreakIncome(state = {}) {
  // Stub the external application state to control the fallback player list.
  return runInNewContext(source, { state });
}

const names = ['A', 'B', 'C', 'D'];

test('v63StreakIncome settles and accumulates payouts from multiple winners', () => {
  const income = loadStreakIncome();
  const records = [{ winner: 1, count: 3 }, { winner: 3, count: 6 }];

  // B receives 900 and pays 500, while D receives 1500 and pays 300.
  assert.deepEqual(Array.from(income(records, names)), [-800, 400, -800, 1200]);
});

test('v63StreakIncome applies the higher rate starting at five wins', () => {
  const income = loadStreakIncome();
  assert.deepEqual(Array.from(income([{ winner: '0', count: '4.9' }], names)), [900, -300, -300, -300]);
  assert.deepEqual(Array.from(income([{ winner: 0, count: 5 }], names)), [1500, -500, -500, -500]);
});

test('v63StreakIncome ignores invalid winner indices', () => {
  const income = loadStreakIncome();
  const records = [-1, 4, 1.5, 'invalid', undefined].map((winner) => ({ winner, count: 5 }));
  assert.deepEqual(Array.from(income(records, names)), [0, 0, 0, 0]);
});

test('v63StreakIncome returns zero balances for empty or omitted records', () => {
  const income = loadStreakIncome({ players: names });
  assert.deepEqual(Array.from(income([])), [0, 0, 0, 0]);
  assert.deepEqual(Array.from(income()), [0, 0, 0, 0]);
});

test('v63StreakIncome uses state players only when names are omitted or falsy', () => {
  const income = loadStreakIncome({ players: ['A', 'B', 'C'] });
  const records = [{ winner: 2, count: 5 }];
  assert.deepEqual(Array.from(income(records)), [-500, -500, 1000]);
  assert.deepEqual(Array.from(income(records, [])), []);
});
