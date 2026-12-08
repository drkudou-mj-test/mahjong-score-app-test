'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const script = Array.from(html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))
  .map((match) => match[1])
  .find((body) => /^[ \t]*function winnerTypesForGame\(/m.test(body));
assert.ok(script, 'winnerTypesForGame を含むスクリプトが見つからない');

const declarations = ['yakumanRecords', 'recordName', 'typeText', 'winnerTypesForGame'].map((name) => {
  const pattern = new RegExp(
    `^([ \\t]*)function ${name}\\([^\\r\\n]*?\\)[ \\t]*\\{(?:[^\\r\\n]*\\}|[\\s\\S]*?^\\1\\})(?=[ \\t]*\\r?$)`,
    'm',
  );
  const declaration = script.match(pattern)?.[0];
  assert.ok(declaration, `${name} の宣言が同じスクリプトに見つからない`);
  return declaration;
});

const winnerTypesForGame = runInNewContext(
  `${declarations.join('\n')}\nwinnerTypesForGame`,
);

test('同じ役満を2回和了すると、役満名ごとに回数をまとめる', () => {
  const game = { yakumanRecords: [
    { winner: 1, yakumanName: '国士無双', name: '大三元' },
    { winner: '1', yakumanName: '国士無双' },
  ] };
  assert.equal(winnerTypesForGame(game, 1), '国士無双×2');
});

test('指定プレイヤーの役満だけをレコードの登場順に連結する', () => {
  const game = { yakumanRecords: [
    { winner: 0, yakumanName: '国士無双' },
    { winner: 1, yakumanName: '四暗刻' },
    { winner: 1, yakumanName: '国士無双' },
    { winner: 2, yakumanName: '大三元' },
  ] };
  assert.equal(winnerTypesForGame(game, 1), '四暗刻×1 / 国士無双×1');
});

test('指定プレイヤーの役満レコードがなければ「-」を返す', () => {
  assert.equal(winnerTypesForGame({}, 1), '-');
  assert.equal(winnerTypesForGame({ yakumanRecords: [] }, 1), '-');
  assert.equal(winnerTypesForGame({ yakumanRecords: [{ winner: 0, yakumanName: '国士無双' }] }, 1), '-');
});

test('yakumanName がなければ name、どちらもなければ「役満」を使う', () => {
  const game = { yakumanRecords: [
    { winner: 1, name: '大三元' },
    { winner: 1 },
  ] };
  assert.equal(winnerTypesForGame(game, 1), '大三元×1 / 役満×1');
});
