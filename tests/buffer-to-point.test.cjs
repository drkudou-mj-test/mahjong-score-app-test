'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
const script = scripts.find(([, source]) => /^[ \t]*function bufferToPoint\(/m.test(source));
assert.ok(script, 'bufferToPoint のスクリプトブロックが見つかること');

const declarations = ['bufferToPoint', 'formatPointDraft'].map((name) => {
  const pattern = new RegExp(
    `^([ \\t]*)function ${name}\\([^\\r\\n]*?\\)[ \\t]*\\{(?:[^\\r\\n]*\\}|[\\s\\S]*?^\\1\\})(?=[ \\t]*\\r?$)`,
    'gm',
  );
  const matches = script[1].match(pattern) ?? [];
  assert.equal(matches.length, 1, `${name} の宣言が同じブロックに1つあること`);
  return matches[0];
});

const state = { inputBuffer: '' };
const { bufferToPoint, formatPointDraft } = runInNewContext(
  `${declarations.join('\n')}\n({ bufferToPoint, formatPointDraft })`,
  { state },
);

test('bufferToPoint は未入力・入力途中・数値化できない文字列を null にする', () => {
  for (const input of ['', '-', '00', '-00', 'abc', ' \t\n', ' -00 ']) {
    state.inputBuffer = input;
    assert.equal(bufferToPoint(), null, JSON.stringify(input));
  }
});

test('bufferToPoint は前後の空白を除き、絶対値が1000未満なら100倍する', () => {
  for (const [input, expected] of [
    ['250', 25000],
    ['-230', -23000],
    ['999', 99900],
    ['-999', -99900],
    [' \t250\n', 25000],
    [250, 25000],
    ['0', 0],
  ]) {
    state.inputBuffer = input;
    assert.equal(bufferToPoint(), expected, JSON.stringify(input));
  }
});

test('bufferToPoint は絶対値が1000以上なら入力値を点数として返す', () => {
  for (const [input, expected] of [
    ['1000', 1000],
    ['-1000', -1000],
    ['25000', 25000],
  ]) {
    state.inputBuffer = input;
    assert.equal(bufferToPoint(), expected, JSON.stringify(input));
  }
});

test('formatPointDraft は null と undefined を "00" にする', () => {
  assert.equal(formatPointDraft(null), '00');
  assert.equal(formatPointDraft(undefined), '00');
});

test('formatPointDraft は点数を100で割って整数に丸め、文字列にする', () => {
  for (const [value, expected] of [
    [25000, '250'],
    [-23000, '-230'],
    [0, '0'],
    [25500, '255'],
    [25549, '255'],
    [25550, '256'],
    [-25551, '-256'],
  ]) {
    assert.equal(formatPointDraft(value), expected, String(value));
  }
});
