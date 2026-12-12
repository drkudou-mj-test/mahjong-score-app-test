'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v90-analysis-yakuman-compact-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v90 yakuman script block');

const declarations = block.match(/^  function splitItem\(item\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm) ?? [];
assert.equal(declarations.length, 1, 'expected one splitItem declaration in v90');

// splitItem uses only standard JavaScript built-ins and needs no external stubs.
const splitItem = runInNewContext(declarations[0] + '\nsplitItem');

const cases = [
  ['splits a name and its count', '国士無双2回', { name: '国士無双', count: '2回' }],
  ['trims whitespace and preserves leading zeroes', '  四暗刻  012 \t回  ', { name: '四暗刻', count: '012回' }],
  ['accepts a zero count with an empty name', '0回', { name: '', count: '0回' }],
  ['preserves digits within the name', '国士13面待ち2回', { name: '国士13面待ち', count: '2回' }],
  ['accepts a name without a count', '  大三元  ', { name: '大三元', count: '' }],
  ['handles an empty string', '', { name: '', count: '' }],
  ['handles whitespace-only input', ' \t\n ', { name: '', count: '' }],
  ['handles null input', null, { name: '', count: '' }],
  ['converts a truthy non-string input to text', 12, { name: '12', count: '' }],
  ['leaves a nonterminal count in the name', '  大三元2回（参考）  ', { name: '大三元2回（参考）', count: '' }],
  ['leaves fullwidth digits in the name', '大三元２回', { name: '大三元２回', count: '' }],
];

for (const [description, input, expected] of cases) {
  test(`splitItem ${description}`, () => {
    // Copy the VM result to the test realm before comparing prototypes.
    assert.deepEqual(structuredClone(splitItem(input)), expected);
  });
}
