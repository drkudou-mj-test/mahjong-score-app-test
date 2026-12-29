'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const script = html.match(/<script id="v55-yakuman-add-script">([\s\S]*?)<\/script>/);
assert.ok(script, 'expected the v55 script block');

const declarations = [
  ['V55_YAKUMAN_NAMES', /^  const V55_YAKUMAN_NAMES = \[\r?\n[\s\S]*?^  \];(?=\r?$)/gm],
  ['v55YakumanOptions', /^  function v55YakumanOptions\(selected\) \{\r?\n[\s\S]*?^  \}(?=\r?$)/gm],
].map(([name, pattern]) => {
  const matches = script[1].match(pattern) ?? [];
  assert.equal(matches.length, 1, 'expected one ' + name + ' declaration in v55');
  return matches[0];
});

// Stub the external escapeHtml helper. A visible prefix distinguishes its output from raw names.
const options = runInNewContext(declarations.join('\n') + '\nv55YakumanOptions', {
  escapeHtml: name => 'escaped-' + name,
});

function selectedValues(markup) {
  return Array.from(markup.matchAll(/<option value="([^"]+)" selected>/g), match => match[1]);
}

test('v55YakumanOptions renders all names in order with escaped values and labels', () => {
  const markup = options('大三元（ダイサンゲン）');
  const items = [...markup.matchAll(/<option value="escaped-([^"]+)"(?: selected)?\s*>escaped-\1<\/option>/g)];
  assert.equal(items.map(item => item[0]).join(''), markup);
  assert.deepEqual(items.map(item => item[1]), [
    '四暗刻（スーアンコウ）', '四暗刻単騎（スーアンコウ）',
    '国士無双（コクシムソウ）', '国士無双十三面待ち（コクシムソウジュウサンメンマチ）',
    '大三元（ダイサンゲン）', '字一色（ツーイーソー）', '緑一色（リューイーソー）',
    '清老頭（チンロウトウ）', '小四喜（ショウスーシー）', '大四喜（ダイスーシー）',
    '九蓮宝燈（チュウレンポウトウ）', '純正九蓮宝燈（ジュンセイチュウレンポウトウ）',
    '地和（チーホー）', '天和（テンホー）', '四槓子（スーカンツ）', '数え役満（かぞえやくまん）',
  ]);
  assert.deepEqual(selectedValues(markup), ['escaped-大三元（ダイサンゲン）']);
});

test('v55YakumanOptions defaults to the first name for missing or falsy input', () => {
  for (const markup of [options(), options(''), options(null), options(false), options(0)]) {
    assert.deepEqual(selectedValues(markup), ['escaped-四暗刻（スーアンコウ）']);
  }
});

test('v55YakumanOptions selects the last name when requested', () => {
  assert.deepEqual(selectedValues(options('数え役満（かぞえやくまん）')), ['escaped-数え役満（かぞえやくまん）']);
});

test('v55YakumanOptions leaves all options unselected for truthy non-matches', () => {
  for (const input of ['四暗刻', '<unknown>', ['天和（テンホー）']]) {
    const markup = options(input);
    assert.equal(markup.match(/<option /g)?.length, 16);
    assert.doesNotMatch(markup, /selected|<unknown>/);
  }
});
