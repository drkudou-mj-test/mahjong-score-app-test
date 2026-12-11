'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const scripts = [
  ['zero101', 'v101-history-edit-target-fix-script'],
  ['zero104', 'v104-history-edit-last-wins-script'],
];

for (const [name, scriptId] of scripts) {
  const block = html.match(new RegExp(`<script id="${scriptId}">([\\s\\S]*?)</script>`))?.[1];
  assert.ok(block, `expected the ${scriptId} script block`);

  const pattern = new RegExp(`^  function ${name}\\(names\\)\\s*\\{\\r?\\n[\\s\\S]*?^  \\}(?=\\r?$)`, 'gm');
  const declarations = block.match(pattern) ?? [];
  assert.equal(declarations.length, 1, `expected one ${name} declaration in ${scriptId}`);

  // These functions use only VM built-ins, so no external dependency stubs are needed.
  const { zero, RangeError: VmRangeError } = runInNewContext(
    declarations[0] + `\n({ zero: ${name}, RangeError })`,
  );

  test(`${name} returns a fresh array of zeros for four players`, () => {
    const names = Object.freeze(['A', 'B', 'C', 'D']);
    const result = zero(names);
    // Copy the result to the test realm before comparing array prototypes.
    assert.deepEqual(structuredClone(result), [0, 0, 0, 0]);
    result[0] = 9;
    assert.deepEqual(structuredClone(zero(names)), [0, 0, 0, 0]);
  });

  test(`${name} handles zero and one player`, () => {
    assert.deepEqual(structuredClone(zero([])), []);
    assert.deepEqual(structuredClone(zero(['A'])), [0]);
  });

  test(`${name} returns an empty array for omitted, null and negative lengths`, () => {
    assert.deepEqual(structuredClone(zero()), []);
    assert.deepEqual(structuredClone(zero(null)), []);
    assert.deepEqual(structuredClone(zero({ length: -1 })), []);
  });

  test(`${name} rejects missing and fractional lengths on truthy inputs`, () => {
    assert.throws(() => zero({}), VmRangeError);
    assert.throws(() => zero({ length: 1.5 }), VmRangeError);
  });
}
