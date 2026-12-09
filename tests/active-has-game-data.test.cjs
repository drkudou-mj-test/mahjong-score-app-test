'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const script = html.match(/<script id="v67-separate-live-history-draft-script">([\s\S]*?)<\/script>/);
assert.ok(script, 'expected the v67 script block');

const declarations = script[1].match(/^  function activeHasGameData\(\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm) ?? [];
assert.equal(declarations.length, 1, 'expected one activeHasGameData declaration in v67');

function loadActiveHasGameData(sandbox) {
  return runInNewContext(declarations[0] + '\nactiveHasGameData', sandbox);
}

test('activeHasGameData uses rounds when hasPendingGame is absent', () => {
  assert.equal(loadActiveHasGameData({ state: { rounds: [[25000, 15000]] } })(), true);
  assert.equal(loadActiveHasGameData({ state: { rounds: [] } })(), false);
  assert.equal(loadActiveHasGameData({ state: {} })(), false);
});

test('activeHasGameData returns the hasPendingGame result regardless of rounds', () => {
  // Fixed-value stubs return the opposite of what rounds would yield.
  const pendingGame = loadActiveHasGameData({ state: { rounds: [] }, hasPendingGame: () => true });
  const noPendingGame = loadActiveHasGameData({ state: { rounds: [[25000, 15000]] }, hasPendingGame: () => false });

  assert.equal(pendingGame(), true);
  assert.equal(noPendingGame(), false);
});

test('activeHasGameData falls back to rounds when hasPendingGame throws', () => {
  // This stub throws to exercise the catch fallback.
  const hasPendingGame = () => {
    throw new Error('hasPendingGame failed');
  };
  const withRounds = loadActiveHasGameData({ state: { rounds: [[25000, 15000]] }, hasPendingGame });
  const withoutRounds = loadActiveHasGameData({ state: { rounds: [] }, hasPendingGame });

  assert.equal(withRounds(), true);
  assert.equal(withoutRounds(), false);
});
