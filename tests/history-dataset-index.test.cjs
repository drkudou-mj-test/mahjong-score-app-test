'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const declarations = html.match(/^  function datasetIndex105\(button\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm) ?? [];
assert.equal(declarations.length, 1, 'expected one datasetIndex105 declaration');

const datasetIndex105 = runInNewContext(`(${declarations[0]})`);

test('returns the value of the highest-priority key on its own', () => {
  assert.equal(datasetIndex105({ dataset: { v104HistoryDetail: '0' } }), '0');
});

test('prefers the higher-priority key when multiple keys have values', () => {
  const keys = [
    'v104HistoryDetail',
    'v103HistoryDetail',
    'v101HistoryDetail',
    'v82HistoryDetail',
    'v81HistoryDetail',
    'v80HistoryDetail',
    'v78HistoryDetail',
    'v59HistoryDetail',
    'historyDetail',
    'history',
  ];

  for (const [index, higher] of keys.slice(0, -1).entries()) {
    const lower = keys[index + 1];
    const dataset = { [lower]: '7', [higher]: '3' };
    assert.equal(datasetIndex105({ dataset }), '3', `${higher} takes priority over ${lower}`);
  }

  const dataset = { v101HistoryDetail: '7', v104HistoryDetail: '3' };
  assert.equal(datasetIndex105({ dataset }), '3');
});

test('supports each legacy key on its own', () => {
  assert.equal(datasetIndex105({ dataset: { historyDetail: '4' } }), '4');
  assert.equal(datasetIndex105({ dataset: { history: '5' } }), '5');
});

test('returns an empty string for an empty dataset', () => {
  assert.equal(datasetIndex105({ dataset: {} }), '');
});

test('skips empty values and returns the next nonempty value', () => {
  const dataset = { v104HistoryDetail: '', v101HistoryDetail: '', history: '6' };
  assert.equal(datasetIndex105({ dataset }), '6');
});
