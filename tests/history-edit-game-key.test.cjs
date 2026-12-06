'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const declarations = html.match(/^function historyEditGameKey\(game\) \{\r?\n[\s\S]*?^\}(?=\r?$)/gm) ?? [];
assert.equal(declarations.length, 1, 'expected one historyEditGameKey declaration');
const historyEditGameKey = runInNewContext(`(${declarations[0]})`, {
  btoa, unescape, encodeURIComponent,
});

const game = {
  date: '2026-01-15',
  names: ['東', '南', '西', '北'],
  score: [30, 10, -15, -25],
  chips: [3, 1, -1, -3],
  rounds: [[30, 10, -15, -25]],
  roundChips: [[3, 1, -1, -3]],
};

test('returns an empty key for null and undefined games', () => {
  assert.equal(historyEditGameKey(null), '');
  assert.equal(historyEditGameKey(undefined), '');
});

test('encodes the normalized game JSON as UTF-8 base64', () => {
  const expected = btoa(unescape(encodeURIComponent(JSON.stringify(game))));
  assert.equal(historyEditGameKey(game), expected);
});

test('uses an empty date and empty arrays for omitted fields', () => {
  const expected = {
    date: '', names: game.names, score: [], chips: [], rounds: [], roundChips: [],
  };
  const key = historyEditGameKey({ names: game.names });
  assert.equal(Buffer.from(key, 'base64').toString('utf8'), JSON.stringify(expected));
});

test('uses game content to distinguish score or round changes', () => {
  const key = historyEditGameKey(game);
  assert.equal(historyEditGameKey(structuredClone(game)), key);
  assert.notEqual(historyEditGameKey({ ...game, score: [31, 9, -15, -25] }), key);
  assert.notEqual(historyEditGameKey({ ...game, rounds: [[31, 9, -15, -25]] }), key);
});

test('round-trips Japanese player names in the original JSON', () => {
  const key = historyEditGameKey(game);
  assert.equal(historyEditGameKey(game), key);
  assert.equal(Buffer.from(key, 'base64').toString('utf8'), JSON.stringify(game));
});
