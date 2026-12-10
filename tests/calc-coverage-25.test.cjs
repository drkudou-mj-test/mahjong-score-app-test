'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const script = html.match(/<script id="v59-filter-implemented-script">([\s\S]*?)<\/script>/);
assert.ok(script, 'expected the v59 script block');

const declarations = ['v59TypeText', 'v59Ranks'].map((name) => {
  const pattern = new RegExp(`^  function ${name}\\([^\\r\\n]*\\)\\{\\r?\\n[\\s\\S]*?^  \\}(?=\\r?$)`, 'gm');
  const matches = script[1].match(pattern) ?? [];
  assert.equal(matches.length, 1, 'expected one ' + name + ' declaration in v59');
  return matches[0];
});

// Both declarations use only inputs and built-ins, so no external stubs are needed.
const { v59TypeText, v59Ranks } = runInNewContext(
  declarations.join('\n') + '\n({ v59TypeText, v59Ranks })',
);

test('v59TypeText formats positive counts in entry order and preserves their text', () => {
  const types = { 大三元: 2, 字一色: '03', 国士無双: 1 };
  assert.equal(v59TypeText(types), '大三元×2 / 字一色×03 / 国士無双×1');
});

test('v59TypeText omits zero, negative, and invalid counts', () => {
  const types = { 大三元: 0, 字一色: -1, 国士無双: 'invalid', 四暗刻: null, 緑一色: 1 };
  assert.equal(v59TypeText(types), '緑一色×1');
});

test('v59TypeText returns a dash when there are no positive counts', () => {
  for (const types of [undefined, null, {}, { 大三元: '0', 字一色: NaN }]) {
    assert.equal(v59TypeText(types), '-');
  }
});

test('v59Ranks ranks numeric scores descending and returns ranks in player order', () => {
  assert.deepEqual(Array.from(v59Ranks([0, '100', -20, '25'])), [3, 1, 4, 2]);
});

test('v59Ranks assigns consecutive ranks to tied scores in player order', () => {
  assert.deepEqual(Array.from(v59Ranks([200, 500, '500', 200])), [3, 1, 2, 4]);
});

test('v59Ranks treats falsy entries as zero', () => {
  assert.deepEqual(Array.from(v59Ranks([-1, null, '', NaN, 1])), [5, 2, 3, 4, 1]);
});

test('v59Ranks handles absent, empty, and single-player scores', () => {
  for (const scores of [undefined, null, []]) {
    assert.deepEqual(Array.from(v59Ranks(scores)), []);
  }
  assert.deepEqual(Array.from(v59Ranks([-1])), [1]);
});

test('v59Ranks rejects a truthy non-array input without a map method', () => {
  assert.throws(() => v59Ranks('invalid'), { name: 'TypeError' });
});
