'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');

for (const [name, scriptId, pattern] of [
  ['v63StreakRecords', 'v63-streak-settlement-script', /^  function v63StreakRecords\(game\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm],
  ['v64StreakRecords', 'v64-ux-confirm-bonus-script', /^  function v64StreakRecords\(game\)[^\r\n]+(?=\r?$)/gm],
]) {
  const block = html.match(new RegExp(`<script id="${scriptId}">([\\s\\S]*?)</script>`))?.[1];
  assert.ok(block, `expected the ${scriptId} script block`);

  const declarations = block.match(pattern) ?? [];
  assert.equal(declarations.length, 1, `expected one ${name} declaration`);

  // The accessor only uses the built-in Array API, so no external stubs are needed.
  const streakRecords = runInNewContext(`${declarations[0]}\n${name}`);

  test(`${name} returns the stored records in order without normalizing entries`, () => {
    const records = [{ winner: 3, count: 5 }, null, { winner: 0, count: '3' }];
    const game = { streakRecords: records };

    assert.equal(streakRecords(game), records);
    assert.deepEqual(records, [{ winner: 3, count: 5 }, null, { winner: 0, count: '3' }]);
  });

  test(`${name} returns the original empty records array`, () => {
    const records = [];
    assert.equal(streakRecords({ streakRecords: records }), records);
  });

  test(`${name} returns an empty array for missing input or missing records`, () => {
    for (const game of [undefined, null, {}]) {
      assert.deepEqual(structuredClone(streakRecords(game)), []);
    }
  });

  test(`${name} returns an empty array for non-array records`, () => {
    for (const records of [null, false, 0, '[]', { 0: { winner: 0, count: 3 }, length: 1 }]) {
      assert.deepEqual(structuredClone(streakRecords({ streakRecords: records })), []);
    }
  });
}
