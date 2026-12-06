'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');

function readFunction(name, globals) {
  const declaration = html.match(new RegExp(
    `^( {0,2})function ${name}\\([^\\r\\n]*\\r?\\n[\\s\\S]*?^\\1\\}(?=\\r?$)`, 'm',
  ));
  assert.ok(declaration, `expected ${name} declaration`);
  return runInNewContext(`(${declaration[0]})`, globals);
}

const sharedGlobals = html.includes('function historyDateLabelFromText(')
  ? { historyDateLabelFromText: readFunction('historyDateLabelFromText') }
  : {};
const callers = ['v59DateOnly', 'dateOnlyV78', 'dateOnly80', 'dateOnly82', 'dateOnly81'];
const cases = [
  [undefined, '日付なし'],
  [null, '日付なし'],
  ['', '日付なし'],
  [false, '日付なし'],
  [0, '日付なし'],
  [NaN, '日付なし'],
  [true, 'true'],
  [20261206, '20261206'],
  [Symbol('date'), 'Symbol(date)'],
  [[], ''],
  [['2026/12/06 23:59'], '2026/12/06'],
  [{ toString: () => '2026/1/2 01:00' }, '2026/1/2'],
  ['0000/00/00', '0000/00/00'],
  ['9999/99/99suffix', '9999/99/99'],
  ['2026/12/06T23:59', '2026/12/06'],
  ['2026/12/6T23:59', '2026/12/6T23:59'],
  ['2026-12-06 23:59', '2026-12-06'],
  [' 2026/12/06', ''],
  ['2026-12-06\t23:59', '2026-12-06\t23:59'],
];

for (const name of callers) {
  test(`${name} preserves history date labels`, () => {
    const dateOnly = readFunction(name, sharedGlobals);
    for (const [index, [input, expected]] of cases.entries()) {
      assert.equal(dateOnly(input), expected, `case ${index + 1}`);
    }
  });
}

test('history date delegation preserves order and exception handling', () => {
  const failure = new Error('date label failed');
  const fail = () => { throw failure; };
  const first = (value) => `v59 ${value}`;
  const second = (value) => `v58 ${value}`;

  for (const name of callers.slice(1)) {
    const read = (overrides) => readFunction(name, { ...sharedGlobals, ...overrides });
    assert.equal(read({ v59DateOnly: first, v58DateOnly: fail })(undefined), 'v59 日付なし');
    assert.equal(read({ v58DateOnly: second })(42), 'v58 42');

    if (name === 'dateOnlyV78' || name === 'dateOnly80') {
      assert.throws(() => read({ v59DateOnly: fail, v58DateOnly: second })(42), failure);
      assert.throws(() => read({ v58DateOnly: fail })(42), failure);
    } else {
      assert.equal(read({ v59DateOnly: fail, v58DateOnly: second })(42), 'v58 42');
      assert.equal(read({ v59DateOnly: fail, v58DateOnly: fail })(42), '42');
    }
  }
});
