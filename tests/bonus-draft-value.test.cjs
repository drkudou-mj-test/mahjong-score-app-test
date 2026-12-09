'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
const script = scripts.find(([, source]) => /^[ \t]*function bonusDraftValue\(/m.test(source));
assert.ok(script, 'bonusDraftValue のスクリプトブロックが見つかること');

const declarations = ['bonusDraftValue', 'displayInputValue'].map((name) => {
  const pattern = new RegExp(
    '^([ \\t]*)function ' + name + '\\([^\\r\\n]*?\\)[ \\t]*\\{(?:[^\\r\\n]*\\}|[\\s\\S]*?^\\1\\})(?=[ \\t]*\\r?$)',
    'gm',
  );
  const matches = script[1].match(pattern) ?? [];
  assert.equal(matches.length, 1, name + ' の宣言が同じブロックに1つあること');
  return matches[0];
});

function loadFunctions(state) {
  // index.html の別の場所で定義される formatPointDraft はここでスタブを渡す。
  const formatPointDraft = (v) => v == null ? '00' : String(Math.round(v / 100));
  return runInNewContext(
    declarations.join('\n') + '\n({ bonusDraftValue, displayInputValue })',
    { state, formatPointDraft },
  );
}

test('bonusDraftValue は指定位置の要素を数値で返す', () => {
  const { bonusDraftValue } = loadFunctions({ bonusDrafts: { yakitori: [1, 0, 2, '5', null] } });
  assert.equal(bonusDraftValue('yakitori', 2), 2);
  assert.equal(bonusDraftValue('yakitori', 1), 0);
  assert.equal(bonusDraftValue('yakitori', 3), 5);
  assert.equal(bonusDraftValue('yakitori', 4), 0);
});

test('bonusDraftValue は指定位置の要素がない場合や種別の値が配列でない場合に 0 を返す', () => {
  const state = { bonusDrafts: { yakitori: [1, 0, 2], invalid: '5' } };
  const { bonusDraftValue } = loadFunctions(state);
  assert.equal(bonusDraftValue('yakitori', 5), 0);
  assert.equal(bonusDraftValue('streak', 0), 0);
  assert.equal(bonusDraftValue('invalid', 0), 0);
  delete state.bonusDrafts;
  assert.equal(bonusDraftValue('yakitori', 0), 0);
});

test('displayInputValue は入力バッファを優先する', () => {
  const { displayInputValue } = loadFunctions({
    inputBuffer: '250', pointDrafts: [31000], currentInputIndex: 0,
  });
  assert.equal(displayInputValue(), '250');
});

test('displayInputValue は入力バッファが空なら選択位置の下書きを変換する', () => {
  const state = { inputBuffer: '', pointDrafts: [25000, -23000, null], currentInputIndex: 0 };
  const { displayInputValue } = loadFunctions(state);
  assert.equal(displayInputValue(), '250');
  state.currentInputIndex = 1;
  assert.equal(displayInputValue(), '-230');
  state.currentInputIndex = 2;
  assert.equal(displayInputValue(), '00');
  delete state.pointDrafts;
  assert.equal(displayInputValue(), '00');
});
