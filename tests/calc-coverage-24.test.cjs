'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v53-detail-income-yakuman-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v53 script block');

const declarations = [
  /^  function v53RecordMultiplier\(record\) \{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
  /^  function v53YakumanRecordsForGame\(game\) \{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
].map((pattern) => {
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, `expected one v53 declaration matching ${pattern}`);
  return matches[0];
});

// Both declarations use only JavaScript built-ins, so no external stubs are needed.
const { v53RecordMultiplier, v53YakumanRecordsForGame } = runInNewContext(
  declarations.join('\n') + '\n({ v53RecordMultiplier, v53YakumanRecordsForGame })',
);

test('v53RecordMultiplier gives the explicit multiplier precedence and converts numeric strings', () => {
  assert.equal(v53RecordMultiplier({ multiplier: '3', double: 2 }), 3);
  assert.equal(v53RecordMultiplier({ multiplier: 1.5 }), 1.5);
});

test('v53RecordMultiplier falls back to the legacy double field and then to one', () => {
  assert.equal(v53RecordMultiplier({ double: '2' }), 2);
  assert.equal(v53RecordMultiplier({ multiplier: 0, double: 2 }), 2);
  assert.equal(v53RecordMultiplier({}), 1);
});

test('v53RecordMultiplier clamps selected values below one', () => {
  assert.equal(v53RecordMultiplier({ multiplier: -2, double: 2 }), 1);
  assert.equal(v53RecordMultiplier({ multiplier: '0', double: 2 }), 1);
});

test('v53RecordMultiplier returns NaN for invalid numeric text and throws for absent records', () => {
  assert.equal(v53RecordMultiplier({ multiplier: 'invalid', double: 2 }), NaN);
  assert.throws(() => v53RecordMultiplier(), { name: 'TypeError' });
  assert.throws(() => v53RecordMultiplier(null), { name: 'TypeError' });
});

test('v53YakumanRecordsForGame returns the original array, including an empty one', () => {
  for (const yakumanRecords of [[{ winner: 0 }, { winner: 1 }], []]) {
    assert.equal(v53YakumanRecordsForGame({ yakumanRecords }), yakumanRecords);
  }
});

test('v53YakumanRecordsForGame returns an empty array for absent or invalid records', () => {
  for (const game of [undefined, null, {}, { yakumanRecords: null }, { yakumanRecords: {} },
    { yakumanRecords: 'invalid' }]) {
    // Copy the VM-created array to the test realm before comparing prototypes.
    assert.deepEqual(structuredClone(v53YakumanRecordsForGame(game)), []);
  }
});
