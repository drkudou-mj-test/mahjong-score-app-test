'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const declarations = [
  ['v63-streak-settlement-script', /^  function v63RecordName\(record\)\s*\{[^\r\n]*\}(?=\r?$)/gm],
  ['v64-ux-confirm-bonus-script', /^  function v64RecordName\(record\)\s*\{[^\r\n]*\}(?=\r?$)/gm],
].map(([id, pattern]) => {
  const block = html.match(new RegExp(`<script id="${id}">([\\s\\S]*?)</script>`))?.[1];
  assert.ok(block, `expected the ${id} script block`);
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, `expected one declaration matching ${pattern} in ${id}`);
  return matches[0];
});

// Both functions read only the supplied record, so no external stubs are needed.
const recordNames = runInNewContext(
  declarations.join('\n') + '\n({ v63RecordName, v64RecordName })',
);

for (const [name, recordName] of Object.entries(recordNames)) {
  test(`${name} prefers yakumanName when both name fields are present`, () => {
    assert.equal(recordName({ yakumanName: '国士無双', name: '四暗刻' }), '国士無双');
  });

  test(`${name} falls back to name when yakumanName is missing or falsy`, () => {
    assert.equal(recordName({ name: '大三元' }), '大三元');
    assert.equal(recordName({ yakumanName: '', name: '大三元' }), '大三元');
    assert.equal(recordName({ yakumanName: 0, name: '大三元' }), '大三元');
  });

  test(`${name} returns the default for absent records and empty name fields`, () => {
    assert.equal(recordName(), '役満');
    assert.equal(recordName(null), '役満');
    assert.equal(recordName({}), '役満');
    assert.equal(recordName({ yakumanName: '', name: '' }), '役満');
  });

  test(`${name} returns the default for non-record inputs`, () => {
    for (const input of ['国士無双', 42, false, []]) {
      assert.equal(recordName(input), '役満');
    }
  });

  test(`${name} returns truthy field values without trimming or coercion`, () => {
    assert.equal(recordName({ yakumanName: ' ', name: '大三元' }), ' ');
    assert.equal(recordName({ name: 42 }), 42);
  });
}
