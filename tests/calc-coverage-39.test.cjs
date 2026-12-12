'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const script = html.match(/<script id="v77-stats-sticky-detail-rule-script">([\s\S]*?)<\/script>/);
assert.ok(script, 'expected the v77 script block');

const declarations = script[1].match(/^  function numberValue\(id, fallback\)\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm) ?? [];
assert.equal(declarations.length, 1, 'expected one numberValue declaration in v77');

function loadNumberValue(inputs) {
  return runInNewContext(declarations[0] + '\nnumberValue', {
    // Stub the browser DOM lookup with input elements keyed by ID.
    document: { getElementById: (id) => inputs.get(id) ?? null },
  });
}

test('numberValue converts finite numeric input', () => {
  const numberValue = loadNumberValue(new Map([
    ['rate', { value: '30' }],
    ['uma', { value: '-12.5' }],
  ]));
  assert.equal(numberValue('rate', 99), 30);
  assert.equal(numberValue('uma', 99), -12.5);
});

test('numberValue accepts the largest finite number', () => {
  const numberValue = loadNumberValue(new Map([['rate', { value: '1.7976931348623157e308' }]]));
  assert.equal(numberValue('rate', 99), Number.MAX_VALUE);
});

test('numberValue returns zero for zero, empty, and whitespace input', () => {
  for (const value of ['0', '', '  ']) {
    const numberValue = loadNumberValue(new Map([['rate', { value }]]));
    assert.equal(numberValue('rate', 99), 0);
  }
});

test('numberValue returns the fallback for invalid or non-finite input', () => {
  for (const value of ['12x', 'Infinity', '-Infinity', '1e309']) {
    const numberValue = loadNumberValue(new Map([['rate', { value }]]));
    assert.equal(numberValue('rate', 99), 99);
  }
});

test('numberValue returns the fallback when the input element is missing', () => {
  const numberValue = loadNumberValue(new Map([['other', { value: '30' }]]));
  assert.equal(numberValue('rate', 99), 99);
});
