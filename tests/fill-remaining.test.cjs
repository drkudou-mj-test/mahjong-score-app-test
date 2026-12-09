'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)]
  .map((match) => match[1])
  .filter((script) => /^    function fillRemaining\(\)/m.test(script));
assert.equal(scripts.length, 1, 'expected one script block with fillRemaining');

const declarations = ['fillRemaining', 'ensurePointDrafts'].map((name) => {
  const pattern = new RegExp('^    function ' + name + '\\(\\) \\{\\r?\\n[\\s\\S]*?^    \\}(?=\\r?$)', 'gm');
  const matches = scripts[0].match(pattern) ?? [];
  assert.equal(matches.length, 1, 'expected one ' + name + ' declaration in the same script');
  return matches[0];
});

function runFillRemaining(overrides) {
  const state = {
    players: ['A', 'B', 'C', 'D'],
    startPoint: 25000,
    inputMode: 'point',
    currentInputIndex: 3,
    inputBuffer: '',
    pointDrafts: [25000, 30000, 25000, null],
    ...overrides,
  };
  const calls = { toastMessages: [], save: 0, renderInputs: 0 };
  runInNewContext(declarations.join('\n') + '\nfillRemaining();', {
    state,
    // The toast stub records messages. The save and renderInputs stubs count calls.
    toast: (message) => { calls.toastMessages.push(message); },
    save: () => { calls.save += 1; },
    renderInputs: () => { calls.renderInputs += 1; },
  });
  return { state, calls };
}

for (const [scenario, overrides, message] of [
  ['editing a round', { inputMode: 'editRound' }, 'pt修正中は残り自動入力を使いません'],
  ['the selected player already has points', { currentInputIndex: 0 }, '未入力のプレイヤーを選んでください'],
  ['two players are missing points', { pointDrafts: [25000, 30000, null, null] }, '残りは最後の1人で使えます'],
  ['all players have points', { pointDrafts: [25000, 30000, 25000, 20000] }, '未入力のプレイヤーを選んでください'],
]) {
  test('fillRemaining leaves drafts unchanged when ' + scenario, () => {
    const originalDrafts = overrides.pointDrafts ?? [25000, 30000, 25000, null];
    const { state, calls } = runFillRemaining({ ...overrides, pointDrafts: [...originalDrafts] });

    assert.deepEqual(state.pointDrafts, originalDrafts);
    assert.equal(state.inputBuffer, '');
    assert.deepEqual(calls, { toastMessages: [message], save: 0, renderInputs: 0 });
  });
}

for (const [scenario, pointDrafts, expectedDrafts, expectedBuffer] of [
  ['positive', [25000, 30000, 25000, null], [25000, 30000, 25000, 20000], '200'],
  ['negative', [40000, 40000, 40000, null], [40000, 40000, 40000, -20000], '-200'],
  ['rounded in the input buffer', [25000, 30000, 24950], [25000, 30000, 24950, 20050], '201'],
]) {
  test('fillRemaining fills the final draft when the remainder is ' + scenario, () => {
    const { state, calls } = runFillRemaining({ pointDrafts });

    assert.deepEqual(structuredClone(state.pointDrafts), expectedDrafts);
    assert.equal(state.inputBuffer, expectedBuffer);
    assert.deepEqual(calls, { toastMessages: [], save: 1, renderInputs: 1 });
  });
}
