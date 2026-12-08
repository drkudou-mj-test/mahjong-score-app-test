'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { types } = require('node:util');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const scripts = Array.from(html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi), ([, script]) => script);
const matchingScripts = scripts.filter((script) => /^[ \t]*function filterSet\(/m.test(script));
assert.equal(matchingScripts.length, 1, 'filterSet を宣言するスクリプトは1つだけ');
const [script] = matchingScripts;

const declarations = ['allNames', 'filterSet'].map((name) => {
  const pattern = new RegExp(
    `^([ \\t]*)function ${name}\\([^\\r\\n]*?\\)[ \\t]*\\{(?:[^\\r\\n]*\\}|[\\s\\S]*?^\\1\\})(?=[ \\t]*\\r?$)`,
    'gm',
  );
  const matches = script.match(pattern) ?? [];
  assert.equal(matches.length, 1, `同じスクリプト内に ${name} の宣言が1つある`);
  return matches[0];
});

function loadFunctions(state) {
  // 抽出環境では ARCHIVE_PLAYERS は未定義なので、アーカイブ由来の名前は検証対象外。
  return runInNewContext(`${declarations.join('\n')}\n({ allNames, filterSet })`, { state });
}

const roster = ['A', 'B', 'C', 'D'];

test('allNames は空や falsy の名前を除き、重複をまとめて初出順に返す', () => {
  const { allNames } = loadFunctions({
    roster: ['B', '', 'A', 'B', null],
    players: ['C', 'A', undefined, false],
    history: [{ names: ['D', 'B', 0] }, {}, { names: ['C', 'E', 'D', ''] }],
  });
  assert.deepEqual(Array.from(allNames()), ['B', 'A', 'C', 'D', 'E']);
});

test('filterSet は選択が未指定または空配列なら null を返す', () => {
  assert.equal(loadFunctions({ roster }).filterSet(), null);
  assert.equal(loadFunctions({ roster, historyFilterPlayers: [] }).filterSet(), null);
});

test('filterSet は有効な選択が全員分なら null を返す', () => {
  const { filterSet } = loadFunctions({ roster, historyFilterPlayers: ['D', 'B', 'Z', 'A', 'C'] });
  assert.equal(filterSet(), null);
});

test('filterSet は一部の選択を指定順の Set で返し、重複や未知の名前を含めない', () => {
  const { filterSet } = loadFunctions({ roster, historyFilterPlayers: ['C', 'Z', 'A', 'C'] });
  const result = filterSet();
  assert.ok(types.isSet(result));
  assert.deepEqual(Array.from(result), ['C', 'A']);
});

test('filterSet は未知の名前を除いて選択が0件になれば null を返す', () => {
  const { filterSet } = loadFunctions({ roster, historyFilterPlayers: ['Z'] });
  assert.equal(filterSet(), null);
});
