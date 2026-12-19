'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v81-last-history-delete-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v81 script block');
const declarations = block.match(/^  function yakumanLog81\(game\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm) ?? [];
assert.equal(declarations.length, 1, 'expected one v81 yakumanLog81 declaration');
const source = declarations[0] + '\nyakumanLog81';

// v81 ブロック外の escapeHistoryHtml と v59/v58 の記録取得・表示関数は
// スタブで与える。省略した取得・表示関数は未定義のままにする。
function loadFunction(stubs = {}) {
  return runInNewContext(source, { escapeHistoryHtml: (text) => text.replaceAll('<', '&lt;'), ...stubs });
}

test('yakumanLog81 prefers v59 for both records and text and escapes the formatted result', () => {
  const game = { names: ['A'], yakumanRecords: [{ name: '四暗刻' }] };
  const yakumanLog81 = loadFunction({
    v59YakumanRecords: (input) => input === game ? [{ id: 0 }] : [],
    v58YakumanRecords: () => [],
    v59YakumanText: (record, names) => names === game.names ? '<' + names[record.id] : 'unexpected',
    v58YakumanText: () => 'v58',
  });
  assert.equal(yakumanLog81(game), '<div class="yakuman-log"><div>1. &lt;A</div></div>');
});

test('yakumanLog81 uses v58 and supplies an empty names array when names are missing', () => {
  const yakumanLog81 = loadFunction({
    v58YakumanRecords: () => [{ label: '大三元' }],
    v58YakumanText: (record, names) => Array.isArray(names) && names.length === 0 ? record.label : 'unexpected',
  });
  assert.equal(yakumanLog81({}), '<div class="yakuman-log"><div>1. 大三元</div></div>');
});

test('yakumanLog81 selects the formatter independently of the record source', () => {
  const yakumanLog81 = loadFunction({
    v59YakumanRecords: () => [{ name: '国士無双' }],
    v58YakumanText: (record) => '東家 ' + record.name,
  });
  assert.equal(yakumanLog81({}), '<div class="yakuman-log"><div>1. 東家 国士無双</div></div>');
});

test('yakumanLog81 numbers raw records in order and falls back from yakumanName to name to 役満', () => {
  const yakumanLog81 = loadFunction();
  const yakumanRecords = [{ yakumanName: '大四喜', name: 'A' }, { yakumanName: '', name: '小四喜' }, null];
  assert.equal(yakumanLog81({ yakumanRecords }),
    '<div class="yakuman-log"><div>1. 大四喜</div><div>2. 小四喜</div><div>3. 役満</div></div>');
});

test('yakumanLog81 returns no markup for missing or empty records, including an empty v59 result', () => {
  const yakumanLog81 = loadFunction();
  assert.equal(yakumanLog81({}), '');
  assert.equal(yakumanLog81({ yakumanRecords: [] }), '');
  const empty = loadFunction({ v59YakumanRecords: () => [], v58YakumanRecords: () => [{}] });
  assert.equal(empty({ yakumanRecords: [{}] }), '');
});

test('yakumanLog81 tolerates invalid games and non-array records', () => {
  const yakumanLog81 = loadFunction();
  assert.equal(yakumanLog81(null), '');
  assert.equal(yakumanLog81({ yakumanRecords: 'invalid' }), '');
});

test('yakumanLog81 discards the entire log if formatting a later record fails', () => {
  const yakumanLog81 = loadFunction({
    v59YakumanText(record) {
      if (!record) throw new Error('invalid record');
      return record.name;
    },
  });
  assert.equal(yakumanLog81({ yakumanRecords: [{ name: '緑一色' }, null] }), '');
});
