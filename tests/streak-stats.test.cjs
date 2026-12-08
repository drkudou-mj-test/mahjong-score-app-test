'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)]
  .map((match) => match[1])
  .filter((script) => /^  function streakStats\(/m.test(script));
assert.equal(scripts.length, 1);
const [script] = scripts;

const declarations = ['players', 'zeroRow'].map((name) => {
  const matches = script.match(new RegExp(`^  const ${name} = [^\\r\\n]+`, 'gm')) ?? [];
  assert.equal(matches.length, 1, name);
  return matches[0];
});
for (const name of ['streakStats', 'streakIncome', 'streakRecords', 'normalizeStreak', 'streakRate', 'normalizeStreakCount']) {
  const pattern = new RegExp(`^  function ${name}\\([^\\r\\n]*\\) *\\{(?:[^\\r\\n]*\\}|\\r?\\n[\\s\\S]*?^  \\})(?=\\r?$)`, 'gm');
  const matches = script.match(pattern) ?? [];
  assert.equal(matches.length, 1, name);
  declarations.push(matches[0]);
}

const names = ['A', 'B', 'C', 'D'];
const streakStats = runInNewContext(`${declarations.join('\n')}\nstreakStats`, {
  state: { players: names },
});

function assertStats(game, expected) {
  assert.deepEqual(structuredClone(streakStats(game)), expected);
}

test('3連勝1件の収支・回数・最高連勝を集計する', () => {
  assertStats({ names, streakRecords: [{ count: 3, winner: 0 }] }, {
    income: [900, -300, -300, -300],
    winCount: [1, 0, 0, 0],
    maxStreak: [3, 0, 0, 0],
  });
});

test('5連勝1件の収支・回数・最高連勝を集計する', () => {
  assertStats({ names, streakRecords: [{ count: 5, winner: 2 }] }, {
    income: [-500, -500, 1500, -500],
    winCount: [0, 0, 1, 0],
    maxStreak: [0, 0, 5, 0],
  });
});

test('複数の勝者の収支と回数を合算し、最高連勝を保持する', () => {
  assertStats({ names, streakRecords: [
    { count: 3, winner: 0 },
    { count: 6, winner: 0 },
    { count: 4, winner: 0 },
    { count: 4, winner: 3 },
  ] }, {
    income: [3000, -1400, -1400, -200],
    winCount: [3, 0, 0, 1],
    maxStreak: [6, 0, 0, 4],
  });
});

test('連勝数と文字列の勝者を正規化し、不正な勝者を除外する', () => {
  assertStats({ names, streakRecords: [
    { count: 2, winner: '1' },
    { winner: 2 },
    { count: 7, winner: '' },
    { count: 7, winner: null },
    { count: 7 },
    { count: 7, winner: 1.5 },
    { count: 7, winner: -1 },
    { count: 7, winner: 4 },
    { count: 7, winner: 'invalid' },
  ] }, {
    income: [-600, 600, 600, -600],
    winCount: [0, 1, 1, 0],
    maxStreak: [0, 3, 3, 0],
  });
});

test('連勝記録が未指定または空なら4人とも全項目が0になる', () => {
  const expected = {
    income: [0, 0, 0, 0],
    winCount: [0, 0, 0, 0],
    maxStreak: [0, 0, 0, 0],
  };
  assertStats({}, expected);
  assertStats({ names, streakRecords: [] }, expected);
});
