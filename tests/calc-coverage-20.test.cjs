'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const scriptBlocks = [...html.matchAll(/<script id="v108-history-render-exact-edit-buttons">([\s\S]*?)<\/script>/g)];
assert.equal(scriptBlocks.length, 1);
const [, script] = scriptBlocks[0];
const zeroDeclarations = script.match(/^  function zero108\(names\)\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm) ?? [];
const filterDeclarations = script.match(/^  function filterSet108\(\)\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm) ?? [];
assert.equal(zeroDeclarations.length, 1);
assert.equal(filterDeclarations.length, 1);

function setup(state = {}) {
  return runInNewContext(
    `${zeroDeclarations[0]}\n${filterDeclarations[0]}\n({ zero108, filterSet108 });`,
    { state },
  );
}

test('zero108 は人数分の 0 を返し、名前の配列を変更しない', () => {
  const { zero108 } = setup();
  for (const [names, expected] of [
    [['A', 'B'], [0, 0]],
    [['A', 'B', 'C', 'D'], [0, 0, 0, 0]],
  ]) {
    const original = names.slice();
    const result = zero108(names);
    assert.ok(Array.isArray(result));
    assert.deepEqual(Array.from(result), expected);
    assert.deepEqual(names, original);
  }
});

test('zero108 は空配列、undefined、null に対して空配列を返す', () => {
  const { zero108 } = setup();
  for (const names of [[], undefined, null]) {
    const result = zero108(names);
    assert.ok(Array.isArray(result));
    assert.equal(result.length, 0);
  }
});

test('filterSet108 は有効な選択がなければ null を返す', () => {
  for (const state of [
    {},
    { historyFilterPlayers: [] },
    { historyFilterPlayers: ['', null, false, 0, undefined, NaN] },
    { historyFilterPlayers: 'A' },
  ]) {
    assert.equal(setup(state).filterSet108(), null);
  }
});

test('filterSet108 は falsy 値と重複を除き、初出順の Set を返す', () => {
  for (const [historyFilterPlayers, expected] of [
    [['A', 'B'], ['A', 'B']],
    [['A', '', 'B', null, 'A'], ['A', 'B']],
    [['B', false, 'A', 0, undefined, NaN, 'B'], ['B', 'A']],
  ]) {
    const result = setup({ historyFilterPlayers }).filterSet108();
    assert.equal(Object.prototype.toString.call(result), '[object Set]');
    assert.deepEqual([...result], expected);
  }
});
