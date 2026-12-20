'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v82-history-delete-persist-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v82 script block');
const declarations = block.match(/^  function yakumanLog82\(game\)\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm) ?? [];
assert.equal(declarations.length, 1, 'expected one yakumanLog82 declaration in v82');

function loadYakumanLog82(stubs = {}) {
  // escapeHistoryHtml and the optional v58/v59 record and text helpers are
  // external to v82. Stub only the helpers available in each scenario.
  return runInNewContext(declarations[0] + '\nyakumanLog82', {
    escapeHistoryHtml: text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;'),
    ...stubs,
  });
}

test('yakumanLog82 prefers v59 helpers and numbers escaped entries in order', () => {
  const game = { names: ['A&B', '<B>'] };
  const log = loadYakumanLog82({
    v59YakumanRecords: input => input === game ? [{ winner: 1 }, { winner: 0 }] : [],
    v59YakumanText: (record, names) => names[record.winner],
    v58YakumanRecords: () => [],
    v58YakumanText: () => 'v58',
  });
  assert.equal(log(game), '<div class="yakuman-log"><div>1. &lt;B&gt;</div><div>2. A&amp;B</div></div>');
});

test('yakumanLog82 falls back to v58 and supplies an empty names array', () => {
  const log = loadYakumanLog82({
    v58YakumanRecords: () => [{ name: '大三元' }],
    v58YakumanText: (record, names) => Array.isArray(names) && names.length === 0 ? 'v58 ' + record.name : 'unexpected',
  });
  assert.equal(log({}), '<div class="yakuman-log"><div>1. v58 大三元</div></div>');
});

test('yakumanLog82 uses raw records and falls back from yakumanName to name to 役満', () => {
  const log = loadYakumanLog82();
  const yakumanRecords = [{ yakumanName: '国士無双', name: '別名' }, { name: '四暗刻' }, null];
  assert.equal(log({ yakumanRecords }),
    '<div class="yakuman-log"><div>1. 国士無双</div><div>2. 四暗刻</div><div>3. 役満</div></div>');
});

test('yakumanLog82 omits the wrapper for missing, empty or malformed input', () => {
  const log = loadYakumanLog82();
  for (const game of [null, {}, { yakumanRecords: [] }, { yakumanRecords: 'invalid' }]) {
    assert.equal(log(game), '');
  }
});

test('yakumanLog82 discards the entire log if formatting a later record fails', () => {
  const log = loadYakumanLog82({
    v59YakumanText: record => {
      if (!record) throw new Error('invalid record');
      return record.name;
    },
  });
  assert.equal(log({ yakumanRecords: [{ name: '大三元' }, null] }), '');
});
