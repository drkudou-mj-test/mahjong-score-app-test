'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const declarations = html.match(/^  function compactKey\(game\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm) ?? [];
assert.equal(declarations.length, 1, 'expected one compactKey declaration');
const source = declarations[0] + '\ncompactKey';

// Supply arr and normalizeDate as stubs and pass Node's btoa and unescape
// globals through the VM sandbox. Omit btoa in the fallback sandbox.
const stubs = {
  arr: (v) => Array.isArray(v) ? v : [],
  normalizeDate: (v) => String(v || "").replace(/-/g, "/").replace(/\s+/g, " ").trim(),
};
const compactKey = runInNewContext(source, { ...stubs, btoa, unescape });
const compactKeyWithoutBtoa = runInNewContext(source, { ...stubs, unescape });

test('compactKey encodes all history fields in a stable Base64 key', () => {
  const game = {
    date: '2026-12-8',
    names: ['A', 'B'],
    score: [25000, 15000],
    chips: [0, 1],
    rounds: [[25000, 15000]],
    roundChips: [[0, 1]],
  };
  assert.equal(compactKey(game), 'eyJkYXRlIjoiMjAyNi8xMi84IiwibmFtZXMiOlsiQSIsIkIiXSwic2NvcmUiOlsyNTAwMCwxNTAwMF0sImNoaXBzIjpbMCwxXSwicm91bmRzIjpbWzI1MDAwLDE1MDAwXV0sInJvdW5kQ2hpcHMiOltbMCwxXV19');
});

test('compactKey treats falsy games and non-array fields as empty', () => {
  const expected = 'eyJkYXRlIjoiIiwibmFtZXMiOltdLCJzY29yZSI6W10sImNoaXBzIjpbXSwicm91bmRzIjpbXSwicm91bmRDaGlwcyI6W119';
  assert.equal(compactKey({}), expected);
  for (const game of [null, undefined, false, 0, '', NaN]) {
    assert.equal(compactKey(game), expected, String(game));
  }
  assert.equal(compactKey({
    names: 'A',
    score: '25000',
    chips: 1,
    rounds: {},
    roundChips: true,
  }), expected);
});

test('compactKey normalizes date whitespace and converts scores and chips to numbers', () => {
  const expected = {
    date: '2026/12/8 10:00',
    names: ['東', '南'],
    score: [25000, 15000],
    chips: [0, 1],
    rounds: [[25000, 15000], []],
    roundChips: [[0, 1], []],
  };
  for (const date of ['2026-12-8 10:00', ' \t2026-12-8\t 10:00 \n']) {
    const key = compactKey({
      date,
      names: ['東', '南'],
      score: ['25000', '15000'],
      chips: ['0', '1'],
      rounds: [['25000', '15000'], 'invalid'],
      roundChips: [['0', '1'], null],
    });
    assert.deepEqual(JSON.parse(Buffer.from(key, 'base64').toString('utf8')), expected);
  }
});

test('compactKey falls back to the date, names, and scores when btoa is unavailable', () => {
  const game = {
    date: '2026-12-8',
    names: ['A', 'B'],
    score: [25000, 15000],
  };
  assert.equal(compactKeyWithoutBtoa(game), '2026/12/8|A,B|25000,15000');
  assert.equal(compactKeyWithoutBtoa(null), '||');
});
