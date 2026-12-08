'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');

function extractFunction(name) {
  const pattern = new RegExp(String.raw`^([ \t]*)function ${name}\([^\r\n]*\)[ \t]*\{\r?\n[\s\S]*?^\1\}(?=[ \t]*\r?$)`, 'gm');
  const declarations = html.match(pattern) ?? [];
  assert.equal(declarations.length, 1, `${name} の宣言は1か所にあること`);
  return runInNewContext(`(${declarations[0]})`);
}

const isCustomIconId = extractFunction('isCustomIconId');
const isDeletableIconId = extractFunction('isDeletableIconId');

test('アイコンの種類とハイフン直後が空の場合を判定する', () => {
  for (const id of ['custom-1', 'custom-']) {
    assert.equal(isCustomIconId(id), true, id);
    assert.equal(isDeletableIconId(id), true, id);
  }
  for (const id of ['builtin-3', 'builtin-', 'original-2', 'original-']) {
    assert.equal(isCustomIconId(id), false, id);
    assert.equal(isDeletableIconId(id), true, id);
  }
});

test('ハイフンの省略、先頭以外の接頭辞、大文字を認めない', () => {
  for (const id of ['custom', 'builtin', 'original', 'xcustom-1', 'xbuiltin-3', 'xoriginal-2', 'CUSTOM-1', 'BUILTIN-3', 'ORIGINAL-2']) {
    assert.equal(isCustomIconId(id), false, id);
    assert.equal(isDeletableIconId(id), false, id);
  }
});

test('空文字・null・引数なし・数値を認めない', () => {
  for (const check of [isCustomIconId, isDeletableIconId]) {
    assert.equal(check(''), false);
    assert.equal(check(null), false);
    assert.equal(check(), false);
    assert.equal(check(123), false);
  }
});

test('文字列化した値の接頭辞で判定する', () => {
  const customId = { toString: () => 'custom-1' };
  const builtinId = { toString: () => 'builtin-3' };

  assert.equal(isCustomIconId(customId), true);
  assert.equal(isDeletableIconId(customId), true);
  assert.equal(isCustomIconId(builtinId), false);
  assert.equal(isDeletableIconId(builtinId), true);
});
