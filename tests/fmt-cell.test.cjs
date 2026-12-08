'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const scripts = Array.from(html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi), ([, script]) => script);
const declarationPattern = /^([ \t]*)function fmtCell\([^\r\n]*?\)[ \t]*\{(?:[^\r\n]*\}|[\s\S]*?^\1\})(?=[ \t]*\r?$)/gm;
const declarations = scripts.flatMap((script) => script.match(declarationPattern) ?? []);
assert.equal(declarations.length, 1, 'fmtCell の宣言は1つだけある');
const [declaration] = declarations;

// スタブは委譲先と引数の型・値を識別できる文字列を返す。
function stub(name) {
  return (value) => `${name}:${typeof value}:${JSON.stringify(value)}`;
}

function loadFmtCell(globals = {}) {
  return runInNewContext(`${declaration}\nfmtCell`, {
    fmt68: stub('fmt68'),
    esc68: stub('esc68'),
    ...globals,
  });
}

test('fmtText が関数なら文字列・数値・null を渡し、戻り値をそのまま返す', () => {
  const fmtCell = loadFmtCell({ fmtText: stub('fmtText') });
  assert.equal(fmtCell('<東>'), 'fmtText:string:"<東>"');
  assert.equal(fmtCell(-12.5), 'fmtText:number:-12.5');
  assert.equal(fmtCell(null), 'fmtText:object:null');
});

test('fmtText が未定義なら数値を fmt68 に渡す', () => {
  const fmtCell = loadFmtCell();
  assert.equal(fmtCell(-12.5), 'fmt68:number:-12.5');
  assert.equal(fmtCell(0), 'fmt68:number:0');
});

test('fmtText が未定義なら数値以外を esc68 に渡す', () => {
  const fmtCell = loadFmtCell();
  assert.equal(fmtCell('12.5'), 'esc68:string:"12.5"');
  assert.equal(fmtCell(null), 'esc68:object:null');
  assert.equal(fmtCell(true), 'esc68:boolean:true');
  assert.equal(fmtCell(false), 'esc68:boolean:false');
  assert.equal(fmtCell({ score: 12.5 }), 'esc68:object:{"score":12.5}');
});

test('fmtText が関数以外の値なら引数の型に応じて委譲する', () => {
  const fmtCell = loadFmtCell({ fmtText: 'formatter' });
  assert.equal(fmtCell(12.5), 'fmt68:number:12.5');
  assert.equal(fmtCell('<東>'), 'esc68:string:"<東>"');
});
