'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');

for (const [name, scriptId] of [
  ['isElementButton', 'v65-bonus-delete-rows-script'],
  ['isButton', 'v76-safe-topbar-all-pages-script'],
]) {
  const block = html.match(new RegExp(`<script id="${scriptId}">([\\s\\S]*?)</script>`))?.[1];
  assert.ok(block, `expected the ${scriptId} script block`);

  const pattern = new RegExp(`^  function ${name}\\([^\\r\\n]*\\} *\\r?$`, 'gm');
  const declarations = block.match(pattern) ?? [];
  assert.equal(declarations.length, 1, `expected one ${name} declaration in ${scriptId}`);

  // There are no external dependencies to inject. Plain objects stand in for DOM elements.
  const isButtonTag = runInNewContext(declarations[0] + '\n' + name);

  test(`${name} accepts button tag names regardless of case`, () => {
    for (const tagName of ['BUTTON', 'button', 'BuTtOn']) {
      assert.equal(isButtonTag({ tagName }), true, tagName);
    }
  });

  test(`${name} rejects other tags and non-exact button names`, () => {
    assert.equal(isButtonTag({ tagName: 'INPUT', type: 'button' }), false);
    assert.equal(isButtonTag({ tagName: 'DIV', role: 'button' }), false);
    for (const tagName of ['button-group', ' button', 'button ']) {
      assert.equal(isButtonTag({ tagName }), false, JSON.stringify(tagName));
    }
  });

  test(`${name} preserves falsy inputs and falsy tag names`, () => {
    assert.equal(isButtonTag(), undefined);
    assert.equal(isButtonTag({}), undefined);
    for (const value of [null, false, 0, '']) {
      assert.equal(isButtonTag(value), value);
      assert.equal(isButtonTag({ tagName: value }), value);
    }
  });

  test(`${name} throws for a truthy tag name without a lowercase method`, () => {
    // Errors from the VM have a different prototype from errors in this test.
    assert.throws(() => isButtonTag({ tagName: 1 }), { name: 'TypeError' });
  });
}
