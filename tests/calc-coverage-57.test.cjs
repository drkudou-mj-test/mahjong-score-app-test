'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v80-input-wind-history-delete-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v80 script block');
const matches = block.match(/^  function yakumanLog80\(game\)\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm) ?? [];
assert.equal(matches.length, 1, 'expected one yakumanLog80 declaration in v80');

function loadYakumanLog80(stubs = {}) {
  // escapeHistoryHtml and both optional v59 helpers live outside v80.
  // Stub escaping for the fixture characters and supply v59 stubs only when needed.
  return runInNewContext(matches[0] + '\nyakumanLog80', {
    escapeHistoryHtml: text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;'),
    ...stubs,
  });
}

test('yakumanLog80 prefers v59 records and passes game names to the formatter', () => {
  const game = { names: ['A&B'], yakumanRecords: [{ name: 'ignored' }] };
  const log = loadYakumanLog80({
    v59YakumanRecords: input => input === game ? [{ winner: 0 }] : [],
    v59YakumanText: (record, names) => names[record.winner] + ' 大三元',
  });
  assert.equal(log(game), '<div class="yakuman-log"><div>1. A&amp;B 大三元</div></div>');
});

test('yakumanLog80 supplies an empty names array when names are missing', () => {
  const log = loadYakumanLog80({
    v59YakumanText: (_, names) => Array.isArray(names) && names.length === 0 ? '四暗刻' : 'unexpected',
  });
  assert.equal(log({ yakumanRecords: [{}] }), '<div class="yakuman-log"><div>1. 四暗刻</div></div>');
});

test('yakumanLog80 numbers fallback labels in order and escapes each label', () => {
  const log = loadYakumanLog80();
  const yakumanRecords = [{ yakumanName: '国士&無双', name: 'ignored' }, { name: '<大三元' }, null];
  assert.equal(log({ yakumanRecords }),
    '<div class="yakuman-log"><div>1. 国士&amp;無双</div><div>2. &lt;大三元</div><div>3. 役満</div></div>');
});

test('yakumanLog80 omits the wrapper for missing or empty records', () => {
  const log = loadYakumanLog80();
  assert.equal(log({}), '');
  assert.equal(log({ yakumanRecords: [] }), '');
  const noRecords = loadYakumanLog80({ v59YakumanRecords: () => null });
  assert.equal(noRecords({ yakumanRecords: [{}] }), '');
});

test('yakumanLog80 returns empty text for invalid games or malformed records', () => {
  const log = loadYakumanLog80();
  assert.equal(log(null), '');
  assert.equal(log({ yakumanRecords: 'invalid' }), '');
});

test('yakumanLog80 discards the entire log if formatting a later record throws', () => {
  const log = loadYakumanLog80({
    v59YakumanText(record) {
      if (!record) throw new Error('invalid record');
      return record.name;
    },
  });
  assert.equal(log({ yakumanRecords: [{ name: '四暗刻' }, null] }), '');
});
