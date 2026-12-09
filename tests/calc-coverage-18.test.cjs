'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)]
  .map((match) => match[1])
  .filter((script) => /^    function commitPoint\(\)/m.test(script));
assert.equal(scripts.length, 1, 'commitPoint を含むスクリプトブロックが1つあること');

const declarations = ['commitPoint', 'ensurePointDrafts', 'bufferToPoint', 'formatPointDraft'].map((name) => {
  const pattern = new RegExp(`^    function ${name}\\([^\\r\\n]*\\) \\{\\r?\\n[\\s\\S]*?^    \\}(?=\\r?$)`, 'gm');
  const matches = scripts[0].match(pattern) ?? [];
  assert.equal(matches.length, 1, `${name} の宣言が同じブロックに1つあること`);
  return matches[0];
});

function runCommitPoint(pointDrafts, currentInputIndex, inputBuffer) {
  const state = { players: ['A', 'B', 'C', 'D'], pointDrafts, currentInputIndex, inputBuffer };
  const calls = { toastMessages: [], save: 0, renderInputs: 0 };
  runInNewContext(`${declarations.join('\n')}\ncommitPoint();`, {
    state,
    // toast スタブはメッセージを記録し、save と renderInputs のスタブは呼び出し回数を記録する。
    toast: (message) => { calls.toastMessages.push(message); },
    save: () => { calls.save += 1; },
    renderInputs: () => { calls.renderInputs += 1; },
  });
  return { state, calls };
}

test('commitPoint は空の入力を通知し、確定・保存・再描画を行わない', () => {
  const { state, calls } = runCommitPoint([25000, null, 30000, null], 1, '');
  assert.deepEqual(state.pointDrafts, [25000, null, 30000, null]);
  assert.equal(state.currentInputIndex, 1);
  assert.equal(state.inputBuffer, '');
  assert.deepEqual(calls, { toastMessages: ['点数を入力してください'], save: 0, renderInputs: 0 });
});

test('commitPoint は点数を確定し、最初の未入力位置に進む', () => {
  const { state, calls } = runCommitPoint([null, null, null, null], 0, '250');
  assert.deepEqual(state.pointDrafts, [25000, null, null, null]);
  assert.equal(state.currentInputIndex, 1);
  assert.equal(state.inputBuffer, '00');
  assert.deepEqual(calls, { toastMessages: [], save: 1, renderInputs: 1 });
});

test('commitPoint は未入力がなくなると次の入力済み位置を表示する', () => {
  const { state, calls } = runCommitPoint([25000, null, 30000, 20000], 1, '230');
  assert.deepEqual(state.pointDrafts, [25000, 23000, 30000, 20000]);
  assert.equal(state.currentInputIndex, 2);
  assert.equal(state.inputBuffer, '300');
  assert.deepEqual(calls, { toastMessages: [], save: 1, renderInputs: 1 });
});

test('commitPoint は末尾で全員入力済みになると末尾に留まる', () => {
  const { state, calls } = runCommitPoint([25000, 15000, 30000, null], 3, '200');
  assert.deepEqual(state.pointDrafts, [25000, 15000, 30000, 20000]);
  assert.equal(state.currentInputIndex, 3);
  assert.equal(state.inputBuffer, '200');
  assert.deepEqual(calls, { toastMessages: [], save: 1, renderInputs: 1 });
});

test('commitPoint は短い下書きを補い、負の点数を確定して手前の未入力位置に戻る', () => {
  const { state, calls } = runCommitPoint([25000, null], 2, '-230');
  assert.deepEqual(state.pointDrafts, [25000, null, -23000, null]);
  assert.equal(state.currentInputIndex, 1);
  assert.equal(state.inputBuffer, '00');
  assert.deepEqual(calls, { toastMessages: [], save: 1, renderInputs: 1 });
});
