'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v107-history-edit-button-direct-open">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v107 script block');

const declarations = ['row107', 'historyKey107', 'rowKey107'].map((name) => {
  const pattern = new RegExp(`^  function ${name}\\(\\w+\\)\\s*\\{\\r?\\n[\\s\\S]*?^  \\}(?=\\r?$)`, 'gm');
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, `expected one v107 ${name} declaration`);
  return matches[0];
});
const { historyKey107, rowKey107 } = runInNewContext(
  declarations.join('\n') + '\n({ historyKey107, rowKey107 })',
);

// Stub the browser DOM dependency with dataset objects and a closest() result.
function buttonWith(dataset, row = null) {
  return { dataset, closest: () => row };
}

test('historyKey107 prefers v104 over v103 and v101', () => {
  assert.equal(historyKey107({
    dataset: { v104HistoryKey: 'key-104', v103HistoryKey: 'key-103', v101HistoryKey: 'key-101' },
  }), 'key-104');
});

test('historyKey107 skips empty newer keys and keeps the string zero', () => {
  assert.equal(historyKey107({
    dataset: { v104HistoryKey: '', v103HistoryKey: '0', v101HistoryKey: 'key-101' },
  }), '0');
  assert.equal(historyKey107({
    dataset: { v104HistoryKey: '', v103HistoryKey: '', v101HistoryKey: 'key-101' },
  }), 'key-101');
});

test('historyKey107 returns the final attribute as-is when newer keys are absent', () => {
  assert.equal(historyKey107({ dataset: {} }), undefined);
  assert.equal(historyKey107({ dataset: { v101HistoryKey: '' } }), '');
});

test('rowKey107 prefers a button key even when the row has a newer key', () => {
  const row = { dataset: { v104HistoryKey: 'row-key' } };
  assert.equal(rowKey107(buttonWith({ v101HistoryKey: 'button-key' }, row)), 'button-key');
});

test('rowKey107 falls back to the row key when the button key is empty', () => {
  const row = { dataset: { v103HistoryKey: 'row-key', v101HistoryKey: 'older-row-key' } };
  assert.equal(rowKey107(buttonWith({ v104HistoryKey: '' }, row)), 'row-key');
});

test('rowKey107 returns an empty string when neither the button nor the row has a supported key', () => {
  assert.equal(rowKey107(buttonWith({})), '');
  assert.equal(rowKey107(buttonWith({ v108HistoryKey: 'unsupported-key' }, {
    dataset: { v101HistoryKey: '' },
  })), '');
});
