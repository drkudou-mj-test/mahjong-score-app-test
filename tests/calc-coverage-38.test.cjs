'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v58-landscape-yakuman-history-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v58 script block');

const declarations = block.match(/^  function v58Money\(value\)\s*\{[^\r\n]*\}(?=\r?$)/gm) ?? [];
assert.equal(declarations.length, 1, 'expected one v58Money declaration in v58');

function loadV58Money(sandbox = {}) {
  // Both fmt and formatRoundedMoney are external to this block. Tests stub them through the sandbox.
  return runInNewContext(declarations[0] + '\nv58Money', sandbox);
}

test('v58Money delegates the original value when fmt is a function', () => {
  const v58Money = loadV58Money({
    fmt() {
      assert.fail('v58Money should only check the type of fmt');
    },
    formatRoundedMoney(value) {
      assert.equal(value, '1234.5');
      return '1,235';
    },
  });

  assert.equal(v58Money('1234.5'), '1,235');
});

test('v58Money rounds to an ungrouped string when fmt is absent', () => {
  const v58Money = loadV58Money();

  assert.equal(v58Money(1234.49), '1234');
  assert.equal(v58Money('1234.5'), '1235');
  assert.equal(v58Money(-1234.5), '-1234');
  assert.equal(v58Money(-1234.51), '-1235');
});

test('v58Money returns zero for empty inputs in the fallback', () => {
  const v58Money = loadV58Money();

  assert.equal(v58Money(), '0');
  assert.equal(v58Money(null), '0');
  assert.equal(v58Money(''), '0');
});

test('v58Money returns NaN for invalid text when fmt is not callable', () => {
  const v58Money = loadV58Money({
    fmt: true,
    formatRoundedMoney() {
      assert.fail('formatRoundedMoney should only be called when fmt is a function');
    },
  });

  assert.equal(v58Money('invalid'), 'NaN');
});
