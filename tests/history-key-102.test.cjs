'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v102-history-edit-hard-lock-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v102 script block');

const declarations = block.match(/^  function key102\(game\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm) ?? [];
assert.equal(declarations.length, 1, 'expected one key102 declaration in v102');

// Stub the external browser btoa with Node's implementation and supply the host unescape.
const key102 = runInNewContext(`${declarations[0]}\nkey102`, { btoa, unescape });

test('key102 encodes the six history fields as UTF-8 Base64 in key order', () => {
  const game = {
    names: ['東', '南', '西', '北'],
    date: '2026/12/10 18:30',
    score: [30, 10, -10, -30],
    chips: [3, 1, -1, -3],
    rounds: [[30, 10, -10, -30]],
    roundChips: [[3, 1, -1, -3]],
    memo: 'ignored',
  };
  const expected = '{"date":"2026/12/10 18:30","names":["東","南","西","北"],"score":[30,10,-10,-30],"chips":[3,1,-1,-3],"rounds":[[30,10,-10,-30]],"roundChips":[[3,1,-1,-3]]}';

  assert.equal(key102(game), Buffer.from(expected, 'utf8').toString('base64'));
});

test('key102 returns an empty string for falsy games', () => {
  for (const game of [undefined, null, false, 0, NaN, '']) {
    assert.equal(key102(game), '');
  }
});

test('key102 encodes an empty game with default fields', () => {
  const expected = '{"date":"","names":[],"score":[],"chips":[],"rounds":[],"roundChips":[]}';
  const expectedKey = Buffer.from(expected, 'utf8').toString('base64');

  assert.equal(key102({}), expectedKey);
  assert.equal(key102({ date: 0 }), expectedKey);
});

test('key102 stringifies a numeric date and replaces non-array fields', () => {
  const game = {
    date: 20261210,
    names: 'A',
    score: { 0: 30, length: 1 },
    chips: 3,
    rounds: null,
    roundChips: false,
  };
  const expected = '{"date":"20261210","names":[],"score":[],"chips":[],"rounds":[],"roundChips":[]}';

  assert.equal(key102(game), Buffer.from(expected, 'utf8').toString('base64'));
});

test('key102 falls back to a delimited key when round data cannot be serialized', () => {
  const rounds = [];
  rounds.push(rounds);
  const game = {
    date: '2026/12/10',
    names: ['A', 'B'],
    score: [0, 0],
    chips: [1, -1],
    rounds,
    roundChips: [[1, -1]],
  };

  assert.equal(key102(game), '2026/12/10|A,B|0,0|1,-1');
});
