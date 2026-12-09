'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)]
  .map((match) => match[1])
  .filter((script) => /^    function currentPointInputs\(\)/m.test(script));
assert.equal(scripts.length, 1, 'expected one script block with currentPointInputs');

const declarations = ['currentPointInputs', 'ensurePointDrafts'].map((name) => {
  const pattern = new RegExp('^    function ' + name + '\\(\\) \\{\\r?\\n[\\s\\S]*?^    \\}(?=\\r?$)', 'gm');
  const matches = scripts[0].match(pattern) ?? [];
  assert.equal(matches.length, 1, 'expected one ' + name + ' declaration in the same script');
  return matches[0];
});

function loadPointInputFunctions(state) {
  return runInNewContext(
    declarations.join('\n') + '\n({ currentPointInputs, ensurePointDrafts })',
    { state },
  );
}

test('currentPointInputs converts numeric strings and returns null for nullish drafts', () => {
  const state = {
    players: ['A', 'B', 'C', 'D'],
    pointDrafts: [25000, '15000', null, undefined],
    currentInputIndex: 2,
  };
  const { currentPointInputs } = loadPointInputFunctions(state);

  assert.deepEqual(structuredClone(currentPointInputs()), [25000, 15000, null, null]);
  assert.deepEqual(state.pointDrafts, [25000, '15000', null, undefined]);
});

test('ensurePointDrafts replaces non-array drafts and resizes arrays to the player count', () => {
  for (const [pointDrafts, expected] of [
    [undefined, [null, null, null, null]],
    [[25000], [25000, null, null, null]],
    [[25000, '15000', undefined, 0, 5000], [25000, '15000', null, 0]],
  ]) {
    const state = { players: ['A', 'B', 'C', 'D'], pointDrafts, currentInputIndex: 2 };
    const { ensurePointDrafts } = loadPointInputFunctions(state);

    ensurePointDrafts();
    assert.deepEqual(structuredClone(state.pointDrafts), expected);
  }
});

test('ensurePointDrafts resets out-of-range input indices and preserves valid indices', () => {
  for (const [currentInputIndex, expected] of [[5, 0], [4, 0], [-1, 0], [2, 2], [3, 3]]) {
    const state = {
      players: ['A', 'B', 'C', 'D'],
      pointDrafts: [null, null, null, null],
      currentInputIndex,
    };
    const { ensurePointDrafts } = loadPointInputFunctions(state);

    ensurePointDrafts();
    assert.equal(state.currentInputIndex, expected, 'input index ' + currentInputIndex);
  }
});

test('currentPointInputs normalizes the draft length and input index before returning', () => {
  const state = {
    players: ['A', 'B', 'C', 'D'],
    pointDrafts: [25000],
    currentInputIndex: 5,
  };
  const { currentPointInputs } = loadPointInputFunctions(state);

  assert.deepEqual(structuredClone(currentPointInputs()), [25000, null, null, null]);
  assert.deepEqual(structuredClone(state.pointDrafts), [25000, null, null, null]);
  assert.equal(state.currentInputIndex, 0);
});
