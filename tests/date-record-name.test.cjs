'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const declarations = [
  [
    'v57-detail-history-compact-fix-script',
    /^  function v57DateOnly\(date\)\s*\{[^\r\n]*\}(?=\r?$)/gm,
  ],
  [
    'v58-landscape-yakuman-history-script',
    /^  function v58RecordName\(record\)\s*\{[^\r\n]*\}(?=\r?$)/gm,
  ],
].map(([id, pattern]) => {
  const block = html.match(new RegExp(`<script id="${id}">([\\s\\S]*?)</script>`))?.[1];
  assert.ok(block, `expected the ${id} script block`);
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, `expected one declaration matching ${pattern} in ${id}`);
  return matches[0];
});

// Both declarations use only standard JavaScript built-ins, so no stubs are needed.
const { v57DateOnly, v58RecordName } = runInNewContext(
  declarations.join('\n') + '\n({ v57DateOnly, v58RecordName })',
);

test('v57DateOnly extracts the date before a space or uppercase T', () => {
  assert.equal(v57DateOnly('2026/01/02 03:04:05'), '2026/01/02');
  assert.equal(v57DateOnly('2026-01-02T03:04:05Z'), '2026-01-02');
  assert.equal(v57DateOnly('2026-01-02'), '2026-01-02');
});

test('v57DateOnly returns an empty string for falsy inputs', () => {
  for (const input of [undefined, null, '', false, 0, NaN]) {
    assert.equal(v57DateOnly(input), '', `input ${String(input)}`);
  }
});

test('v57DateOnly preserves input that starts with a separator', () => {
  assert.equal(v57DateOnly(' 2026-01-02'), ' 2026-01-02');
  assert.equal(v57DateOnly('T03:04:05'), 'T03:04:05');
});

test('v57DateOnly extracts tokens without calendar validation', () => {
  assert.equal(v57DateOnly('2026-02-30 03:04:05'), '2026-02-30');
  assert.equal(v57DateOnly(20260102), '20260102');
});

test('v58RecordName returns the supplied yakuman name as a string', () => {
  assert.equal(v58RecordName({ yakumanName: '国士無双' }), '国士無双');
  assert.equal(v58RecordName({ yakumanName: 123 }), '123');
});

test('v58RecordName defaults to 役満 when the record or its name is missing', () => {
  assert.equal(v58RecordName(), '役満');
  assert.equal(v58RecordName(null), '役満');
  assert.equal(v58RecordName({}), '役満');
  assert.equal(v58RecordName('国士無双'), '役満');
});

test('v58RecordName defaults to 役満 for falsy names and preserves whitespace', () => {
  for (const yakumanName of ['', null, false, 0, NaN]) {
    assert.equal(v58RecordName({ yakumanName }), '役満', `name ${String(yakumanName)}`);
  }
  assert.equal(v58RecordName({ yakumanName: ' ' }), ' ');
});
