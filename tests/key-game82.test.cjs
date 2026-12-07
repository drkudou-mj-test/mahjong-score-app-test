'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const declarations = ['stable82', 'keyGame82'].map((name) => {
  const pattern = new RegExp(`^  function ${name}\\([^\\r\\n]*\\)\\s*\\{\\r?\\n[\\s\\S]*?^  \\}(?=\\r?$)`, 'gm');
  const matches = html.match(pattern) ?? [];
  assert.equal(matches.length, 1, `expected one ${name} declaration`);
  return matches[0];
});
const { keyGame82, stable82 } = runInNewContext(
  `${declarations.join('\n')}\n({ keyGame82, stable82 })`,
);

const defaults = {
  chips: [],
  date: '',
  names: [],
  roundChips: [],
  rounds: [],
  score: [],
  streakRecords: [],
  yakitoriRecords: [],
  yakumanRecords: [],
};

test('uses all default fields for null and undefined games', () => {
  for (const game of [null, undefined]) {
    assert.equal(keyGame82(game), JSON.stringify(defaults));
  }
});

test('serializes only history key fields and converts date to a string', () => {
  const game = {
    date: 20260115,
    names: ['A', 'B', 'C', 'D'],
    score: [30, 10, -15, -25],
    chips: [3, 1, -1, -3],
    rounds: [[30, 10, -15, -25]],
    roundChips: [[3, 1, -1, -3]],
    yakumanRecords: [{ player: 'A' }],
    yakitoriRecords: [{ player: 'C' }],
    streakRecords: [{ player: 'B' }],
    note: 'extra field',
  };
  const expected = {
    chips: [3, 1, -1, -3],
    date: '20260115',
    names: ['A', 'B', 'C', 'D'],
    roundChips: [[3, 1, -1, -3]],
    rounds: [[30, 10, -15, -25]],
    score: [30, 10, -15, -25],
    streakRecords: [{ player: 'B' }],
    yakitoriRecords: [{ player: 'C' }],
    yakumanRecords: [{ player: 'A' }],
  };
  assert.equal(keyGame82(game), JSON.stringify(expected));
});

test('produces the same key for different top-level and nested key orders', () => {
  const first = { score: [30], streakRecords: [{ player: 'A', detail: { wins: 3, count: 1 } }] };
  const second = { streakRecords: [{ detail: { count: 1, wins: 3 }, player: 'A' }], score: [30] };
  const expected = {
    ...defaults,
    score: [30],
    streakRecords: [{ detail: { count: 1, wins: 3 }, player: 'A' }],
  };
  assert.equal(keyGame82(first), JSON.stringify(expected));
  assert.equal(keyGame82(second), JSON.stringify(expected));
});

test('sorts objects inside arrays and omits function-valued properties', () => {
  const result = stable82([{ z: 2, callback() {}, a: 1 }, 'last']);
  assert.deepEqual(Object.keys(result[0]), ['a', 'z']);
  assert.equal(JSON.stringify(result), '[{"a":1,"z":2},"last"]');
});

test('changes the key when a score changes', () => {
  assert.notEqual(keyGame82({ score: [30, -30] }), keyGame82({ score: [31, -31] }));
});
