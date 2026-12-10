'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v62-yakitori-record-stats-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v62 script block');

const declarations = [
  /^  function v62BaseRow\(\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm,
  /^  function v62RecordName\(record\)\s*\{[^\r\n]*\}(?=\r?$)/gm,
].map((pattern) => {
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, `expected one v62 declaration matching ${pattern}`);
  return matches[0];
});

// Neither function has external dependencies, so no stubs are needed.
const { v62BaseRow, v62RecordName } = runInNewContext(
  declarations.join('\n') + '\n({ v62BaseRow, v62RecordName })',
);

test('v62BaseRow initializes all totals and four placement counts to zero', () => {
  // Copy the VM-created row to the test realm before comparing prototypes.
  assert.deepEqual(structuredClone(v62BaseRow()), {
    score: 0,
    chip: 0,
    shugi: 0,
    yakitoriIncome: 0,
    yakitoriCount: 0,
    yakitoriPaid: 0,
    games: 0,
    rankSum: 0,
    ranks: [0, 0, 0, 0],
    yakumanWin: 0,
    yakumanDealIn: 0,
    yakumanTypes: {},
  });
});

test('v62BaseRow creates independent rows with independent placement and yakuman counts', () => {
  const first = v62BaseRow();
  const second = v62BaseRow();
  first.games = 1;
  first.ranks[3] = 1;
  first.yakumanTypes['大三元'] = 1;

  assert.equal(second.games, 0);
  assert.deepEqual(structuredClone(second.ranks), [0, 0, 0, 0]);
  assert.deepEqual(structuredClone(second.yakumanTypes), {});
});

test('v62RecordName prefers yakumanName over the legacy name', () => {
  assert.equal(v62RecordName({ yakumanName: '大三元', name: '四暗刻' }), '大三元');
});

test('v62RecordName uses the legacy name when yakumanName is missing or falsy', () => {
  assert.equal(v62RecordName({ name: '四暗刻' }), '四暗刻');
  for (const yakumanName of ['', null, false, 0, NaN]) {
    assert.equal(v62RecordName({ yakumanName, name: '四暗刻' }), '四暗刻');
  }
});

test('v62RecordName defaults to 役満 for empty or malformed records without a truthy name', () => {
  assert.equal(v62RecordName(), '役満');
  for (const record of [null, '', {}, '大三元', 1, { yakumanName: '', name: 0 }]) {
    assert.equal(v62RecordName(record), '役満');
  }
});

test('v62RecordName preserves truthy names without trimming or coercing them', () => {
  assert.equal(v62RecordName({ yakumanName: ' ', name: '四暗刻' }), ' ');
  assert.equal(v62RecordName({ name: 123 }), 123);
});
