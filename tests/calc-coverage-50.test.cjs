'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v105-history-edit-catch-all-date-lock">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v105 script block');

const declarations = block.match(/^  function datasetKey105\(button\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm) ?? [];
assert.equal(declarations.length, 1, 'expected one datasetKey105 declaration in v105');
const datasetKey105 = runInNewContext(declarations[0] + '\ndatasetKey105');

function stubButton(attributes, ...ancestorAttributes) {
  // Stub the browser DOM dependency: dataset and closest for attribute selectors.
  const elements = [attributes, ...ancestorAttributes].map((attrs) => ({
    attrs,
    dataset: Object.fromEntries(Object.entries(attrs).map(([name, value]) => [
      name.slice(5).replace(/-([a-z])/g, (_, letter) => letter.toUpperCase()),
      value,
    ])),
  }));

  return {
    dataset: elements[0].dataset,
    closest(selector) {
      const names = selector.split(',').map((part) => part.trim().slice(1, -1));
      return elements.find(({ attrs }) => names.some((name) => Object.hasOwn(attrs, name))) ?? null;
    },
  };
}

test('datasetKey105 prefers button keys in v104, v103, v101 order', () => {
  const attributes = {
    'data-v104-history-key': 'button-104',
    'data-v103-history-key': 'button-103',
    'data-v101-history-key': 'button-101',
  };
  const ancestor = { 'data-v104-history-key': 'ancestor-104' };

  assert.equal(datasetKey105(stubButton(attributes, ancestor)), 'button-104');
  attributes['data-v104-history-key'] = '';
  assert.equal(datasetKey105(stubButton(attributes, ancestor)), 'button-103');
  delete attributes['data-v103-history-key'];
  assert.equal(datasetKey105(stubButton(attributes, ancestor)), 'button-101');
});

test('datasetKey105 prefers v104 on the closest keyed ancestor', () => {
  const ancestor = { 'data-v104-history-key': '0', 'data-v103-history-key': 'near-103' };
  assert.equal(datasetKey105(stubButton({}, ancestor)), '0');
});

test('datasetKey105 skips a farther v104 and checks v103 before v101', () => {
  const near = { 'data-v101-history-key': 'near-101' };
  const far = { 'data-v104-history-key': 'far-104', 'data-v103-history-key': 'far-103' };

  assert.equal(datasetKey105(stubButton({}, near, far)), 'far-103');
  assert.equal(datasetKey105(stubButton({}, near)), 'near-101');
});

test('datasetKey105 returns an empty string when a button has no key', () => {
  assert.equal(datasetKey105(stubButton({})), '');
});

test('datasetKey105 ignores empty keys and unrelated attributes', () => {
  const attributes = { 'data-v104-history-key': '', 'data-v108-history-key': 'unrelated' };
  const ancestor = { 'data-v103-history-key': '', 'data-history-key': 'unrelated' };

  assert.equal(datasetKey105(stubButton(attributes, ancestor)), '');
});

test('datasetKey105 throws TypeError for input without a button dataset', () => {
  for (const input of [undefined, null, {}]) {
    assert.throws(() => datasetKey105(input), { name: 'TypeError' });
  }
});
