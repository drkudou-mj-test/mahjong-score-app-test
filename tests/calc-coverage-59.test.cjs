'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v103-history-edit-final-lock-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v103 script block');

const matches = block.match(/^  function yakumanLog103\(game\)\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm) ?? [];
assert.equal(matches.length, 1, 'expected one yakumanLog103 declaration in v103');

function loadYakumanLog103(stubs = {}) {
  // escapeHistoryHtml and the optional v58/v59 record and text helpers are
  // external to v103. Stub them here or omit optional helpers to test fallback.
  return runInNewContext(matches[0] + '\nyakumanLog103', {
    escapeHistoryHtml: text => text.replaceAll('&', '&amp;'),
    ...stubs,
  });
}

test('yakumanLog103 prefers v59 helpers and numbers escaped entries in order', () => {
  const game = { names: ['A', 'B'], yakumanRecords: [] };
  const log = loadYakumanLog103({
    v59YakumanRecords: input => input === game ? [1, 0] : [],
    v59YakumanText: (index, names) => names[index] + '&大三元',
    v58YakumanRecords: () => [],
    v58YakumanText: () => 'v58',
  });
  assert.equal(log(game),
    '<div class="yakuman-log"><div>1. B&amp;大三元</div><div>2. A&amp;大三元</div></div>');
});

test('yakumanLog103 falls back to v58 and supplies an empty names array', () => {
  const log = loadYakumanLog103({
    v58YakumanRecords: () => ['国士無双'],
    v58YakumanText: (record, names) => {
      assert.ok(Array.isArray(names));
      assert.equal(names.length, 0);
      return record;
    },
  });
  assert.equal(log({}), '<div class="yakuman-log"><div>1. 国士無双</div></div>');
});

test('yakumanLog103 uses yakumanName, name, then the default label without helpers', () => {
  const log = loadYakumanLog103();
  const yakumanRecords = [{ yakumanName: '四暗刻', name: 'A' }, { name: '字一色' }, null];
  assert.equal(log({ yakumanRecords }),
    '<div class="yakuman-log"><div>1. 四暗刻</div><div>2. 字一色</div><div>3. 役満</div></div>');
});

test('yakumanLog103 omits the log for absent or empty records', () => {
  const log = loadYakumanLog103();
  assert.equal(log({}), '');
  assert.equal(log({ yakumanRecords: [] }), '');
});

test('yakumanLog103 returns empty text for invalid input or a failing formatter', () => {
  const log = loadYakumanLog103();
  assert.equal(log(null), '');
  assert.equal(log({ yakumanRecords: 'invalid' }), '');
  const failingLog = loadYakumanLog103({
    v59YakumanText: () => { throw new Error('invalid record'); },
  });
  assert.equal(failingLog({ yakumanRecords: [{}] }), '');
});
