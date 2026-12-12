'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');

for (const [name, scriptId] of [
  ['v59YakumanRecords', 'v59-filter-implemented-script'],
  ['v62YakumanRecords', 'v62-yakitori-record-stats-script'],
]) {
  const block = html.match(new RegExp(`<script id="${scriptId}">([\\s\\S]*?)</script>`))?.[1];
  assert.ok(block, `expected the ${scriptId} script block`);

  const declarations = block.match(new RegExp(`^  function ${name}\\([^\\r\\n]+\\}(?=\\r?$)`, 'gm')) ?? [];
  assert.equal(declarations.length, 1, `expected one ${name} declaration`);

  // Array.isArray is provided by the VM. There are no external dependencies to stub.
  const getRecords = runInNewContext(`${declarations[0]}\n${name}`);

  test(`${name} returns the original array of records in order`, () => {
    const records = [{ winner: 0 }, { winner: 2 }];
    assert.equal(getRecords({ yakumanRecords: records }), records);
  });

  test(`${name} returns the original array even when it is empty`, () => {
    const records = [];
    assert.equal(getRecords({ yakumanRecords: records }), records);
  });

  test(`${name} returns an empty array when the game or records are absent`, () => {
    assert.deepEqual(structuredClone(getRecords()), []);
    for (const game of [null, false, 0, '', {}]) {
      assert.deepEqual(structuredClone(getRecords(game)), []);
    }
  });

  test(`${name} returns an empty array for non-array records`, () => {
    for (const records of [undefined, null, '[]', { 0: { winner: 0 }, length: 1 }, 1]) {
      assert.deepEqual(structuredClone(getRecords({ yakumanRecords: records })), []);
    }
  });
}
