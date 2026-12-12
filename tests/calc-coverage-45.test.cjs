'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
for (const [name, scriptId] of [
  ['v63YakumanRecords', 'v63-streak-settlement-script'],
  ['v64YakumanRecords', 'v64-ux-confirm-bonus-script'],
]) {
  const script = html.match(new RegExp('<script id="' + scriptId + '">([\\s\\S]*?)</script>'));
  assert.ok(script, 'expected the ' + scriptId + ' script block');
  const pattern = new RegExp('^  function ' + name + '\\([^\\r\\n]+(?=\\r?$)', 'gm');
  const declarations = script[1].match(pattern) ?? [];
  assert.equal(declarations.length, 1, 'expected one ' + name + ' declaration');

  // These functions use only the VM's built-in Array and need no external stubs.
  const getRecords = runInNewContext(declarations[0] + '\n' + name);

  test(name + ' returns the original array without filtering entries', () => {
    const records = [{ winner: 0 }, null, { winner: 2 }];
    assert.equal(getRecords({ yakumanRecords: records }), records);
    assert.deepEqual(records, [{ winner: 0 }, null, { winner: 2 }]);
  });

  test(name + ' returns the original array even when it is empty', () => {
    const records = [];
    assert.equal(getRecords({ yakumanRecords: records }), records);
  });

  test(name + ' returns an empty array when the game or records are missing', () => {
    const results = [getRecords(), getRecords(null), getRecords({}), getRecords(false)];
    for (const result of results) {
      // Compare VM-created arrays in the test realm for strict equality checks.
      assert.deepEqual(structuredClone(result), []);
    }
  });

  test(name + ' returns an empty array for non-array record values', () => {
    for (const value of [null, { 0: { winner: 0 }, length: 1 }, '[]', 0, false]) {
      assert.deepEqual(structuredClone(getRecords({ yakumanRecords: value })), []);
    }
  });
}
