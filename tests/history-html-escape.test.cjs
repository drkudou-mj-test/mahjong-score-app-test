'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');

function declaration(name) {
  const match = html.match(new RegExp('^ *function ' + name + '\\(value\\) \\{\\r?\\n[\\s\\S]*?^ *\\}(?=\\r?$)', 'm'));
  assert.ok(match, name);
  return match[0];
}

const cases = [
  [undefined, ''],
  [null, ''],
  ['', ''],
  [0, '0'],
  [false, 'false'],
  [NaN, 'NaN'],
  [Infinity, 'Infinity'],
  [Symbol('A&B'), 'Symbol(A&amp;B)'],
  [['<&', 0, null], '&lt;&amp;,0,'],
  [{ toString: () => 'A&B' }, 'A&amp;B'],
  [' \u65e5\u672c\u8a9e\n ', ' \u65e5\u672c\u8a9e\n '],
  ['&amp;<>\x22', '&amp;amp;&lt;&gt;&quot;'],
  ['\x27\x60\x60', '&#39;``'],
];

for (const [mode, sharedEscape] of [
  ['with escapeHtml', declaration('escapeHtml')],
  ['without escapeHtml', ''],
]) {
  test('history text and attribute escaping ' + mode, () => {
    const { escapeHistoryHtml, escapeHistoryAttribute } = runInNewContext(
      [sharedEscape, declaration('escapeHistoryHtml'), declaration('escapeHistoryAttribute'),
        '({ escapeHistoryHtml, escapeHistoryAttribute })'].join('\n'),
    );

    for (const [input, fallback] of cases) {
      const expected = sharedEscape ? fallback.replaceAll('&#39;', '&#039;') : fallback;
      assert.equal(escapeHistoryHtml(input), expected);
      assert.equal(escapeHistoryAttribute(input), expected.replaceAll('\x60', '&#96;'));
    }
    assert.equal(escapeHistoryHtml(), '');
    assert.equal(escapeHistoryAttribute(), '');
  });
}
