'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v61-yakitori-settlement-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v61 yakitori settlement script block');

const declarations = block.match(/^  function v61YakitoriIncomeFromSelected\(selected, names\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm) ?? [];
assert.equal(declarations.length, 1, 'expected one v61YakitoriIncomeFromSelected declaration');
const source = declarations[0] + '\nv61YakitoriIncomeFromSelected';
const players = ['A', 'B', 'C', 'D'];

function loadIncome(state = { players }) {
  // Stub the external app state with only the player list used by this function.
  return runInNewContext(source, { state });
}

test('one selected player pays 200 yen to each of the other three players', () => {
  const income = loadIncome();
  assert.deepEqual(income([false, true, false, false]), [200, -600, 200, 200]);
});

test('one non-selected player receives 200 yen from each of the other three players', () => {
  const income = loadIncome();
  assert.deepEqual(income([true, false, true, true]), [-200, 600, -200, -200]);
});

test('no payments are made when nobody or everybody is selected', () => {
  const income = loadIncome();
  assert.deepEqual(income([]), [0, 0, 0, 0]);
  assert.deepEqual(income([true, true, true, true]), [0, 0, 0, 0]);
});

test('explicit names determine the player count and extra selections are ignored', () => {
  const income = loadIncome();
  assert.deepEqual(income([true, false, true], ['A', 'B']), [-200, 200]);
  assert.deepEqual(income([true], []), []);
});

test('missing state player list produces an empty result', () => {
  const income = loadIncome({});
  // Normalize the array created in the VM before comparing prototypes.
  assert.deepEqual(Array.from(income([])), []);
});

test('selection entries use truthiness and omitted entries count as unselected', () => {
  const income = loadIncome();
  assert.deepEqual(income([0, 'selected', null]), [200, -600, 200, 200]);
});

test('null and undefined selections throw when there are players', () => {
  const income = loadIncome();
  for (const selection of [null, undefined]) {
    assert.throws(() => income(selection), { name: 'TypeError' });
  }
});
