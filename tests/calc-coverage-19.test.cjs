'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const scriptBlocks = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
const declarationPattern = /^    function toggleSign\(\) \{\r?\n[\s\S]*?^    \}(?=\r?$)/gm;
const declarations = scriptBlocks.flatMap(([, script]) => script.match(declarationPattern) ?? []);
assert.equal(declarations.length, 1, 'toggleSign の宣言が1つあること');

function setupToggleSign(inputBuffer) {
  const state = { inputBuffer };
  const calls = { renderInputs: 0 };
  const toggleSign = runInNewContext(`${declarations[0]}\ntoggleSign;`, {
    state,
    // renderInputs のスタブで呼び出し回数を記録する。
    renderInputs: () => { calls.renderInputs += 1; },
  });
  return { state, calls, toggleSign };
}

test('toggleSign は "00" と未入力の値を "-" にする', () => {
  for (const inputBuffer of ['00', '', undefined]) {
    const { state, calls, toggleSign } = setupToggleSign(inputBuffer);
    toggleSign();
    assert.equal(state.inputBuffer, '-', `入力値 ${JSON.stringify(inputBuffer)}`);
    assert.equal(calls.renderInputs, 1);
  }
});

test('toggleSign は数値を文字列に変換して符号を切り替える', () => {
  const { state, calls, toggleSign } = setupToggleSign(-250);
  toggleSign();
  assert.equal(state.inputBuffer, '250');
  assert.equal(calls.renderInputs, 1);
});

test('toggleSign は "-" だけの入力を空文字にする', () => {
  const { state, calls, toggleSign } = setupToggleSign('-');
  toggleSign();
  assert.equal(state.inputBuffer, '');
  assert.equal(calls.renderInputs, 1);
});

test('toggleSign は2回の呼び出しで正の入力を元に戻し、毎回1回描画する', () => {
  const { state, calls, toggleSign } = setupToggleSign('250');
  toggleSign();
  assert.equal(state.inputBuffer, '-250');
  assert.equal(calls.renderInputs, 1);

  toggleSign();
  assert.equal(state.inputBuffer, '250');
  assert.equal(calls.renderInputs, 2);
});
