'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v125-wind-swap-bonus-records-fix">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v125 script block');

// Extract only the pure helper functions (the IIFE below them touches the DOM).
const helpers = block.slice(0, block.indexOf('(function () {'));
const api = runInNewContext(
  helpers + '\n({ mjSameMemberSet125, mjPermutation125, mjPermuteGame125, mjYakitoriAggregate125 })',
  {},
);
const plain = (value) => JSON.parse(JSON.stringify(value));

const names = ['トシ', 'クドー', 'ジュン', 'オガ'];

test('v125: wind swap (same members, different order) is the same member set', () => {
  assert.equal(api.mjSameMemberSet125(names, ['クドー', 'トシ', 'ジュン', 'オガ']), true);
  assert.equal(api.mjSameMemberSet125(names, [...names]), true);
});

test('v125: a different member is not the same member set', () => {
  assert.equal(api.mjSameMemberSet125(names, ['クドー', 'トシ', 'ジュン', '別人']), false);
  assert.equal(api.mjSameMemberSet125(names, ['トシ', 'クドー', 'ジュン']), false);
  assert.equal(api.mjSameMemberSet125(names, []), false);
  assert.equal(api.mjPermutation125(names, ['トシ', 'クドー', 'ジュン', '別人']), null);
});

test('v125: permuting a saved game keeps every value with its player', () => {
  const game = {
    date: '2026/12/30 08:47:15',
    names: [...names],
    score: [137, -125, 15, -27],
    chips: [-19, 9, -3, 13],
    rounds: [[19, -28, 73, -64], [-60, 9, 70, -19]],
    roundChips: [[0, 0, 0, 0], [-19, 9, -3, 13]],
    roundExtras: [
      { yakitori: [0, 0, 0, 0], shugi: [0, 0, 0, 0] },
      { yakitori: [-800, 800, 0, 0], shugi: [-2000, -2000, -2000, 6000] },
    ],
    yakumanRecords: [{ yakumanName: '大三元', type: 'tsumo', winner: 3, multiplier: 1 }],
    yakitoriRecords: [
      { selected: [true, false, true, true], income: [-200, 600, -200, -200] },
      { selected: [true, false, false, false], income: [-600, 200, 200, 200] },
    ],
    streakRecords: [{ count: 3, winner: 2, rate: 300 }],
  };
  // 東南西北入替: トシ(東) と クドー(南) を交換
  const swapped = plain(api.mjPermuteGame125(game, ['クドー', 'トシ', 'ジュン', 'オガ']));
  assert.deepEqual(swapped.names, ['クドー', 'トシ', 'ジュン', 'オガ']);
  assert.deepEqual(swapped.score, [-125, 137, 15, -27]);
  assert.deepEqual(swapped.chips, [9, -19, -3, 13]);
  assert.deepEqual(swapped.rounds, [[-28, 19, 73, -64], [9, -60, 70, -19]]);
  assert.deepEqual(swapped.roundExtras[1].yakitori, [800, -800, 0, 0]);
  assert.deepEqual(swapped.roundExtras[1].shugi, [-2000, -2000, -2000, 6000]);
  assert.equal(swapped.yakumanRecords[0].winner, 3); // オガのまま
  assert.deepEqual(swapped.yakitoriRecords[0].selected, [false, true, true, true]);
  assert.deepEqual(swapped.yakitoriRecords[0].income, [600, -200, -200, -200]);
  assert.deepEqual(swapped.yakitoriRecords[1].income, [200, -600, 200, 200]);
  assert.equal(swapped.streakRecords[0].winner, 2); // ジュンのまま
  // 元データは変更しない
  assert.deepEqual(game.names, names);
  assert.deepEqual(game.score, [137, -125, 15, -27]);
});

test('v125: permuting with a different member returns null', () => {
  const game = { names: [...names], score: [1, 2, 3, 4] };
  assert.equal(api.mjPermuteGame125(game, ['トシ', 'クドー', 'ジュン', '別人']), null);
});

test('v125: yakitori aggregate is re-derived from saved roundExtras', () => {
  const extras = [
    { yakitori: [0, 0, 0, 0], shugi: [0, 0, 0, 0] },
    { yakitori: [-800, 800, 0, 0], shugi: [-2000, -2000, -2000, 6000] },
  ];
  assert.deepEqual(plain(api.mjYakitoriAggregate125(extras, 4)), [-800, 800, 0, 0]);
  assert.deepEqual(plain(api.mjYakitoriAggregate125([], 4)), [0, 0, 0, 0]);
  assert.deepEqual(plain(api.mjYakitoriAggregate125(null, 4)), [0, 0, 0, 0]);
});
