'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');

function loadFunctions(scriptId, names) {
  const block = html.match(new RegExp(`<script id="${scriptId}">([\\s\\S]*?)</script>`))?.[1];
  assert.ok(block, `expected the ${scriptId} script block`);

  const declarations = names.map((name) => {
    const pattern = new RegExp(`^  function ${name}\\([^\\r\\n]*\\)\\s*\\{\\r?\\n[\\s\\S]*?^  \\}(?=\\r?$)`, 'gm');
    const matches = block.match(pattern) ?? [];
    assert.equal(matches.length, 1, `expected one ${name} declaration in ${scriptId}`);
    return matches[0];
  });

  // The declarations use only VM built-ins and the extracted helper. No external stubs are needed.
  return runInNewContext(declarations.join('\n') + `\n({ ${names.join(', ')} })`);
}

const { builtinIconPath, builtinIcon } = loadFunctions('v93-analysis-player-picker-script', [
  'builtinIconPath',
  'builtinIcon',
]);
const { normalizeName } = loadFunctions('v97-roster-player-delete-script', ['normalizeName']);

test('builtinIconPath pads single digits and preserves longer values', () => {
  assert.equal(builtinIconPath(1), 'player-icons/icon-01.png');
  assert.equal(builtinIconPath(9), 'player-icons/icon-09.png');
  assert.equal(builtinIconPath(10), 'player-icons/icon-10.png');
  assert.equal(builtinIconPath(123), 'player-icons/icon-123.png');
});

test('builtinIconPath formats empty and missing input as strings', () => {
  assert.equal(builtinIconPath(''), 'player-icons/icon-00.png');
  assert.equal(builtinIconPath(), 'player-icons/icon-undefined.png');
});

test('builtinIcon wraps zero-based indices at the end of each 52-icon cycle', () => {
  assert.equal(builtinIcon(0), 'player-icons/icon-01.png');
  assert.equal(builtinIcon(51), 'player-icons/icon-52.png');
  assert.equal(builtinIcon(52), 'player-icons/icon-01.png');
  assert.equal(builtinIcon(53), 'player-icons/icon-02.png');
  assert.equal(builtinIcon(104), 'player-icons/icon-01.png');
});

test('builtinIcon follows numeric coercion and signed remainder for unusual indices', () => {
  assert.equal(builtinIcon(''), 'player-icons/icon-01.png');
  assert.equal(builtinIcon(-2), 'player-icons/icon--1.png');
  assert.equal(builtinIcon('invalid'), 'player-icons/icon-NaN.png');
  assert.equal(builtinIcon(), 'player-icons/icon-NaN.png');
});

test('normalizeName trims surrounding whitespace and preserves internal whitespace', () => {
  assert.equal(normalizeName('\t\u3000Ａ  B\n'), 'Ａ  B');
  assert.equal(normalizeName('\t\u3000\n'), '');
});

test('normalizeName returns an empty string for falsy input', () => {
  for (const input of [undefined, null, false, 0, NaN, '']) {
    assert.equal(normalizeName(input), '');
  }
});

test('normalizeName converts truthy non-string input to text', () => {
  assert.equal(normalizeName(42), '42');
  assert.equal(normalizeName(true), 'true');
});
