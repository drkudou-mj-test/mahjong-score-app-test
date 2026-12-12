'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');

for (const [name, scriptId] of [
  ['v57YakumanRecordsForGame', 'v57-detail-history-compact-fix-script'],
  ['v58YakumanRecords', 'v58-landscape-yakuman-history-script'],
]) {
  const block = html.match(new RegExp(`<script id="${scriptId}">([\\s\\S]*?)</script>`))?.[1];
  assert.ok(block, `expected the ${scriptId} script block`);

  const declarations = block.match(new RegExp(`^  function ${name}\\(game\\)\\s*\\{[^\\r\\n]*\\}(?=\\r?$)`, 'gm')) ?? [];
  assert.equal(declarations.length, 1, `expected one ${name} declaration`);

  // These accessors only use the game argument and the VM's built-in Array, so no external stubs are needed.
  const getRecords = runInNewContext(`${declarations[0]}\n${name}`);

  test(`${name} returns the stored records in their original array`, () => {
    const yakumanRecords = Object.freeze([
      Object.freeze({ type: 'ron', winner: 0, from: 1 }),
      Object.freeze({ type: 'tsumo', winner: 2 }),
    ]);
    assert.equal(getRecords({ yakumanRecords }), yakumanRecords);
  });

  test(`${name} preserves a stored empty array`, () => {
    const yakumanRecords = [];
    assert.equal(getRecords({ yakumanRecords }), yakumanRecords);
  });

  test(`${name} returns an empty array for missing or invalid games`, () => {
    assert.deepEqual(structuredClone(getRecords()), []);
    for (const game of [null, {}, false, 0, 'invalid']) {
      assert.deepEqual(structuredClone(getRecords(game)), []);
    }
  });

  test(`${name} returns an empty array for non-array records`, () => {
    for (const yakumanRecords of [null, 'invalid', 0, { 0: {}, length: 1 }]) {
      assert.deepEqual(structuredClone(getRecords({ yakumanRecords })), []);
    }
  });
}
