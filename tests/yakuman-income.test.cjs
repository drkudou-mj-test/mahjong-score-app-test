'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const names = ['東', '南', '西', '北'];
const declaration = /^([ \t]*)function yakumanIncome\([^\r\n]*\)[ \t]*\{(?:\r?\n[\s\S]*?^\1\}|[^\r\n]*\})(?=[ \t]*\r?$)/gm;
// 3つのスクリプトが参照する共通の倍率関数。
const multiplier = html.match(/^([ \t]*)function normalizeYakumanMultiplier\([^\r\n]*\)[ \t]*\{\r?\n[\s\S]*?^\1\}(?=[ \t]*\r?$)/m);
assert.ok(multiplier, 'normalizeYakumanMultiplier の宣言があること');

const incomeFunctions = [];
for (const [, attributes, script] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
  for (const [income] of script.matchAll(declaration)) {
    const id = attributes.match(/\bid="([^"]+)"/)?.[1] ?? 'script';
    const players = script.match(/^[ \t]*const players\s*=.*;[ \t]*$/m);
    const zeroRow = script.match(/^[ \t]*const zeroRow\s*=.*;[ \t]*$/m);
    assert.ok(players && zeroRow, `${id} に players と zeroRow の宣言があること`);
    const source = [multiplier[0], players[0], zeroRow[0], income, 'yakumanIncome'].join('\n');
    incomeFunctions.push({ id, yakumanIncome: runInNewContext(source, { state: { players: names } }) });
  }
}
assert.equal(incomeFunctions.length, 3, 'yakumanIncome の宣言は3つあること');

function assertIncome(expected, ...args) {
  for (const { id, yakumanIncome } of incomeFunctions) {
    const actual = yakumanIncome(...args);
    assert.ok(Array.isArray(actual), id);
    assert.deepEqual(Array.from(actual), expected, id);
  }
}

test('yakumanIncome は役満のロンとツモを精算する', () => {
  assertIncome([3000, -3000, 0, 0], [{ type: 'ron', winner: 0, from: 1 }], names);
  assertIncome([-2000, -2000, 6000, -2000], [{ type: 'tsumo', winner: 2 }]);
});

test('yakumanIncome はダブル役満を倍額にし、1未満の倍率を1にする', () => {
  for (const rate of [{ multiplier: 2 }, { double: 2 }]) {
    assertIncome([6000, -6000, 0, 0], [{ type: 'ron', winner: 0, from: 1, ...rate }], names);
    assertIncome([-4000, -4000, 12000, -4000], [{ type: 'tsumo', winner: 2, ...rate }], names);
  }
  assertIncome([3000, -3000, 0, 0], [{ type: 'ron', winner: 0, from: 1, multiplier: 0.5 }], names);
});

test('yakumanIncome は複数の役満収支を合算する', () => {
  assertIncome([-1000, -7000, 2000, 6000], [
    { type: 'ron', winner: 0, from: 1 },
    { type: 'tsumo', winner: 3 },
    { type: 'ron', winner: 2, from: 3, multiplier: 2 },
    { type: 'tsumo', winner: 3 },
  ], names);
});

test('yakumanIncome は和了者または放銃者が不正な記録を無視する', () => {
  const valid = { type: 'ron', winner: 0, from: 1 };
  const invalid = [
    { ...valid, winner: 0.5 },
    { ...valid, winner: 4 },
    { type: 'tsumo', winner: -1 },
    { type: 'tsumo', winner: 2.5 },
    { type: 'tsumo', winner: 4 },
    { ...valid, from: 1.5 },
    { ...valid, from: -1 },
    { ...valid, from: 4 },
    { ...valid, from: 0 },
  ];
  for (const record of invalid) {
    assertIncome([3000, -3000, 0, 0], [record, valid], names);
  }
});

test('yakumanIncome は記録が null・未指定・空配列なら全員0を返す', () => {
  assertIncome([0, 0, 0, 0], null, names);
  assertIncome([0, 0, 0, 0]);
  assertIncome([0, 0, 0, 0], [], names);
});
