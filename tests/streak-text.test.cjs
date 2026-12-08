'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const scripts = html.match(/<script\b[^>]*>[\s\S]*?<\/script>/gi) ?? [];
const streakScripts = scripts.filter((script) => /^  function streakText\(/m.test(script));
assert.equal(streakScripts.length, 1);

function extractDeclaration(prefix, name) {
  const pattern = new RegExp(`^  ${prefix} ${name}${prefix === 'const' ? ' =' : '\\('}[^\\r\\n]*`, 'gm');
  const declarations = streakScripts[0].match(pattern) ?? [];
  assert.equal(declarations.length, 1, name);
  return declarations[0];
}

const declarations = [
  ...['players', 'fmt68', 'money68'].map((name) => extractDeclaration('const', name)),
  ...['normalizeStreakCount', 'streakRate', 'normalizeStreak', 'streakText']
    .map((name) => extractDeclaration('function', name)),
];
const names = ['東', '南', '西', '北'];
const streakText = runInNewContext(`${declarations.join('\n')}\nstreakText`, {
  state: { players: names },
});

test('3・4連勝は300円、5・6連勝は500円と表示する', () => {
  assert.equal(streakText({ count: 3, winner: 0 }, names), '東 3連勝（300円オール）');
  assert.equal(streakText({ count: 4, winner: 1 }, names), '南 4連勝（300円オール）');
  assert.equal(streakText({ count: 5, winner: 2 }, names), '西 5連勝（500円オール）');
  assert.equal(streakText({ count: 6, winner: 3 }, names), '北 6連勝（500円オール）');
});

test('連勝数が3未満または未指定なら3連勝と表示する', () => {
  assert.equal(streakText({ count: 2, winner: 1 }, names), '南 3連勝（300円オール）');
  assert.equal(streakText({ winner: 1 }, names), '南 3連勝（300円オール）');
});

test('勝者が空文字・null・未指定・範囲外なら名前をハイフンで表示する', () => {
  assert.equal(streakText({ count: 3, winner: '' }, names), '- 3連勝（300円オール）');
  assert.equal(streakText({ count: 3, winner: null }, names), '- 3連勝（300円オール）');
  assert.equal(streakText({ count: 3 }, names), '- 3連勝（300円オール）');
  assert.equal(streakText({ count: 3, winner: 4 }, names), '- 3連勝（300円オール）');
});

test('文字列の勝者番号を数値化し、名前の指定がなければ state の名前を使う', () => {
  assert.equal(streakText({ count: 5, winner: '02' }, names), '西 5連勝（500円オール）');
  assert.equal(streakText({ count: 3, winner: 0 }), '東 3連勝（300円オール）');
});
