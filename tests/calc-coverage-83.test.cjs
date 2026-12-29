'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const script = html.match(/<script id="v101-history-edit-target-fix-script">([\s\S]*?)<\/script>/);
assert.ok(script, 'expected the v101 script block');
const matches = script[1].match(/^  function yakumanLog101\(game\)\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm) ?? [];
assert.equal(matches.length, 1, 'expected one yakumanLog101 declaration in v101');

function loadLog(stubs = {}) {
  // escapeHistoryHtml and the optional v59/v58 record and text helpers are
  // external to v101. Stub escaping with a visible marker and supply helpers per test.
  return runInNewContext(matches[0] + '\nyakumanLog101', {
    escapeHistoryHtml: text => '[' + text + ']',
    ...stubs,
  });
}

test('yakumanLog101 prefers v59 for both records and text and forwards player names', () => {
  const log = loadLog({
    v59YakumanRecords: game => game.rows,
    v58YakumanRecords: () => [],
    v59YakumanText: (record, names) => names[record.seat] + '<大三元>',
    v58YakumanText: () => 'v58',
  });
  assert.equal(log({ rows: [{ seat: 1 }], names: ['A', 'B'] }),
    '<div class="yakuman-log"><div>1. [B<大三元>]</div></div>');
});

test('yakumanLog101 uses v58 helpers when v59 is absent and defaults missing names to an empty array', () => {
  const log = loadLog({
    v58YakumanRecords: () => ['国士無双'],
    v58YakumanText: (record, names) => Array.isArray(names) && names.length === 0 ? record : 'unexpected',
  });
  assert.equal(log({}), '<div class="yakuman-log"><div>1. [国士無双]</div></div>');
});

test('yakumanLog101 selects the text helper independently of the records helper', () => {
  const log = loadLog({
    v59YakumanRecords: () => [{ tag: '四暗刻' }],
    v58YakumanText: record => record.tag,
  });
  assert.equal(log({}), '<div class="yakuman-log"><div>1. [四暗刻]</div></div>');
});

test('yakumanLog101 numbers raw records in order and falls back from yakumanName to name to 役満', () => {
  const log = loadLog();
  const yakumanRecords = [{ yakumanName: '大四喜', name: '別名' }, { name: '字一色' }, null];
  assert.equal(log({ yakumanRecords }),
    '<div class="yakuman-log"><div>1. [大四喜]</div><div>2. [字一色]</div><div>3. [役満]</div></div>');
});

test('yakumanLog101 returns empty text for missing, empty or malformed input', () => {
  const log = loadLog();
  for (const game of [null, {}, { yakumanRecords: [] }, { yakumanRecords: 'invalid' }]) {
    assert.equal(log(game), '');
  }
});

test('yakumanLog101 does not retry older records when v59 returns an empty list', () => {
  const log = loadLog({ v59YakumanRecords: () => [], v58YakumanRecords: () => [{}] });
  assert.equal(log({ yakumanRecords: [{}] }), '');
});

test('yakumanLog101 discards the entire log if formatting a later record throws', () => {
  const log = loadLog({
    v59YakumanText(record) {
      if (!record) throw new Error('invalid record');
      return record.name;
    },
  });
  assert.equal(log({ yakumanRecords: [{ name: '天和' }, null] }), '');
});
