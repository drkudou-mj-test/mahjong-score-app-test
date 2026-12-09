'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)]
  .map((match) => match[1])
  .filter((script) => /^    function beginPointInput\(\)/m.test(script));
assert.equal(scripts.length, 1, 'beginPointInput を含むスクリプトブロックが1つあること');

const names = ['beginPointInput', 'selectInputPlayer', 'clearKeypad', 'ensurePointDrafts', 'formatPointDraft'];
const declarations = names.map((name) => {
  const pattern = new RegExp(`^    function ${name}\\([^\\r\\n]*\\) \\{\\r?\\n[\\s\\S]*?^    \\}(?=\\r?$)`, 'gm');
  const matches = scripts[0].match(pattern) ?? [];
  assert.equal(matches.length, 1, `${name} の宣言が同じブロックに1つあること`);
  return matches[0];
});

function loadPointInput(state) {
  const calls = { save: 0, renderInputs: 0 };
  const input = runInNewContext(`${declarations.join('\n')}\n({ beginPointInput, selectInputPlayer, clearKeypad });`, {
    state,
    // save と renderInputs は、呼び出し回数を記録するスタブ。
    save: () => { calls.save += 1; },
    renderInputs: () => { calls.renderInputs += 1; },
  });
  return { input, calls };
}

test('beginPointInput は点数入力に切り替え、下書きを初期化してボーナス欄を表示する', () => {
  const state = {
    inputMode: 'editRound',
    editingRoundIndex: 2,
    players: ['A', 'B', 'C', 'D'],
    pointDrafts: undefined,
    showBonusPanel: 1,
  };
  const { input } = loadPointInput(state);

  input.beginPointInput();

  assert.equal(state.inputMode, 'point');
  assert.equal(state.editingRoundIndex, null);
  assert.deepEqual(state.pointDrafts, [null, null, null, null]);
  assert.equal(state.showBonusPanel, true);
});

test('beginPointInput はボーナス欄の表示状態が 0 なら false に変換する', () => {
  const state = { players: ['A', 'B', 'C', 'D'], showBonusPanel: 0 };
  const { input } = loadPointInput(state);

  input.beginPointInput();

  assert.equal(state.showBonusPanel, false);
});

test('selectInputPlayer は未入力と負の下書きを整形し、選択のたびに保存と再描画を行う', () => {
  const state = {
    players: ['A', 'B', 'C', 'D'],
    pointDrafts: [25000, -23000, null, 10000],
    currentInputIndex: 0,
    inputBuffer: '250',
  };
  const { input, calls } = loadPointInput(state);

  input.selectInputPlayer(2);
  assert.equal(state.currentInputIndex, 2);
  assert.equal(state.inputBuffer, '00');
  assert.deepEqual(calls, { save: 1, renderInputs: 1 });

  input.selectInputPlayer(1);
  assert.equal(state.currentInputIndex, 1);
  assert.equal(state.inputBuffer, '-230');
  assert.deepEqual(calls, { save: 2, renderInputs: 2 });
});

test('selectInputPlayer は下書きが未初期化でも選択できる', () => {
  const state = { players: ['A', 'B', 'C', 'D'] };
  const { input } = loadPointInput(state);

  input.selectInputPlayer(2);

  assert.deepEqual(state.pointDrafts, [null, null, null, null]);
  assert.equal(state.currentInputIndex, 2);
  assert.equal(state.inputBuffer, '00');
});

test('clearKeypad は入力欄と選択中の下書きを消し、保存と再描画を1回ずつ行う', () => {
  const state = { pointDrafts: [25000, 15000], currentInputIndex: 1, inputBuffer: '150' };
  const { input, calls } = loadPointInput(state);

  input.clearKeypad();

  assert.equal(state.inputBuffer, '00');
  assert.deepEqual(state.pointDrafts, [25000, null]);
  assert.deepEqual(calls, { save: 1, renderInputs: 1 });
});
