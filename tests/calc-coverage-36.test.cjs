'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const multiplierFunctions = [
  ['v55RecordMultiplier', 'v55-yakuman-add-script',
    /^  function v55RecordMultiplier\(record\) \{\r?\n[\s\S]*?^  \}(?=\r?$)/gm],
  ['v56Multiplier', 'v56-mobile-bonus-compact-script',
    /^  function v56Multiplier\(record\)\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm],
].map(([name, id, pattern]) => {
  const script = html.match(new RegExp(`<script id="${id}">([\\s\\S]*?)</script>`));
  assert.ok(script, `expected the ${id} script block`);
  const matches = script[1].match(pattern) ?? [];
  assert.equal(matches.length, 1, `expected one ${name} declaration in ${id}`);

  // Both functions use only VM-provided JavaScript built-ins. No external stubs are needed.
  return [name, runInNewContext(matches[0] + '\n' + name)];
});

for (const [name, multiplier] of multiplierFunctions) {
  test(`${name} prefers the explicit multiplier and converts numeric strings`, () => {
    assert.equal(multiplier({ multiplier: 2, double: 3 }), 2);
    assert.equal(multiplier({ multiplier: '2.5', double: 3 }), 2.5);
  });

  test(`${name} falls back to the legacy double field for a falsy multiplier`, () => {
    assert.equal(multiplier({ double: '2' }), 2);
    assert.equal(multiplier({ multiplier: 0, double: 2 }), 2);
    assert.equal(multiplier({ multiplier: '', double: 2 }), 2);
  });

  test(`${name} defaults to one for empty records and fields`, () => {
    assert.equal(multiplier(), 1);
    assert.equal(multiplier(null), 1);
    assert.equal(multiplier({}), 1);
    assert.equal(multiplier({ multiplier: '', double: 0 }), 1);
  });

  test(`${name} enforces a minimum of one after selecting the field`, () => {
    assert.equal(multiplier({ multiplier: 1, double: 2 }), 1);
    assert.equal(multiplier({ multiplier: -2, double: 2 }), 1);
    assert.equal(multiplier({ multiplier: '0', double: 2 }), 1);
    assert.equal(multiplier({ double: 0.5 }), 1);
  });

  test(`${name} returns NaN for a selected non-numeric string`, () => {
    assert.equal(multiplier({ multiplier: 'invalid', double: 2 }), NaN);
    assert.equal(multiplier({ double: 'invalid' }), NaN);
  });
}
