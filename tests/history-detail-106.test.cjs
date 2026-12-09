'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const scripts = Array.from(html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi), ([, script]) => script);
const matchingScripts = scripts.filter((script) => /^  function detailIndex106\(button\)/m.test(script));
assert.equal(matchingScripts.length, 1, 'expected one script containing detailIndex106');

const declarations = {};
for (const name of ['detailIndex106', 'detailKey106']) {
  const pattern = new RegExp(`^  function ${name}\\(button\\)\\s*\\{\\r?\\n[\\s\\S]*?^  \\}(?=\\r?$)`, 'gm');
  const matches = matchingScripts[0].match(pattern) ?? [];
  assert.equal(matches.length, 1, `expected one ${name} declaration in the shared script`);
  declarations[name] = matches[0];
}

const { detailIndex106, detailKey106 } = runInNewContext(
  `${declarations.detailIndex106}\n${declarations.detailKey106}\n({ detailIndex106, detailKey106 })`,
);

// The button and host are plain object stubs with plain dataset objects.
// closest ignores the selector and returns the host stub or null.
function buttonStub(dataset = {}, host = null) {
  return { dataset, closest: () => host };
}

test('detailIndex106 returns each supported value on its own', () => {
  const cases = {
    v104HistoryDetail: '0',
    v103HistoryDetail: '1',
    v101HistoryDetail: '2',
    v82HistoryDetail: '3',
    v81HistoryDetail: '6',
    v80HistoryDetail: '7',
    v78HistoryDetail: '8',
    v59HistoryDetail: '9',
    historyDetail: '4',
    history: '5',
  };

  for (const [key, value] of Object.entries(cases)) {
    assert.equal(detailIndex106(buttonStub({ [key]: value })), value, key);
  }
});

test('detailIndex106 prefers each key over its immediate fallback', () => {
  const keys = [
    'v104HistoryDetail', 'v103HistoryDetail', 'v101HistoryDetail',
    'v82HistoryDetail', 'v81HistoryDetail', 'v80HistoryDetail',
    'v78HistoryDetail', 'v59HistoryDetail', 'historyDetail', 'history',
  ];
  for (const [index, higher] of keys.slice(0, -1).entries()) {
    const lower = keys[index + 1];
    const button = buttonStub({ [lower]: '7', [higher]: '3' });
    assert.equal(detailIndex106(button), '3', `${higher} takes priority over ${lower}`);
  }
});

test('detailIndex106 skips empty values and defaults to an empty string', () => {
  assert.equal(detailIndex106(buttonStub({ v104HistoryDetail: '', history: '5' })), '5');
  assert.equal(detailIndex106(buttonStub()), '');
});

test('detailKey106 prefers the button dataset before the host dataset', () => {
  assert.equal(detailKey106(buttonStub({ v104HistoryKey: 'K1' })), 'K1');
  const host = { dataset: { v104HistoryKey: 'host' } };
  assert.equal(detailKey106(buttonStub({ v101HistoryKey: 'button' }, host)), 'button');
});

test('detailKey106 applies version priority within each dataset', () => {
  const dataset = { v101HistoryKey: 'K3', v103HistoryKey: 'K2', v104HistoryKey: 'K1' };
  assert.equal(detailKey106(buttonStub(dataset)), 'K1');
  assert.equal(detailKey106(buttonStub({}, { dataset })), 'K1');

  const fallback = { ...dataset, v104HistoryKey: '' };
  assert.equal(detailKey106(buttonStub(fallback)), 'K2');
  assert.equal(detailKey106(buttonStub({}, { dataset: fallback })), 'K2');
  assert.equal(detailKey106(buttonStub({}, { dataset: { v103HistoryKey: 'K2' } })), 'K2');
  assert.equal(detailKey106(buttonStub({}, { dataset: { v101HistoryKey: 'K3' } })), 'K3');
});

test('detailKey106 defaults to an empty string with an empty or missing host', () => {
  assert.equal(detailKey106(buttonStub({}, { dataset: {} })), '');
  assert.equal(detailKey106(buttonStub()), '');
  assert.equal(detailKey106(buttonStub({ v104HistoryKey: '' }, null)), '');
});
