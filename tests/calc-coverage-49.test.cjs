'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const block = html.match(/<script id="v84-player-icons-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(block, 'expected the v84 player icons script block');

const declarations = [
  ['TEXT', /^  const TEXT = \{\r?\n[\s\S]*?^  \};(?=\r?$)/gm],
  ['iconGroups', /^  function iconGroups\(choices\)\s*\{\r?\n[\s\S]*?^  \}(?=\r?$)/gm],
].map(([name, pattern]) => {
  const matches = block.match(pattern) ?? [];
  assert.equal(matches.length, 1, `expected one ${name} declaration in v84`);
  return matches[0];
});

// TEXT comes from the same script block. There are no external dependencies to stub.
const iconGroups = runInNewContext(declarations.join('\n') + '\niconGroups');

test('iconGroups keeps teams and their icons in first-seen order', () => {
  const first = { id: 'one', team: '南' };
  const second = { id: 'two', team: '東' };
  const third = { id: 'three', team: '南' };
  const groups = iconGroups([first, second, third]);

  assert.deepEqual(structuredClone(groups), [
    { team: '南', icons: [first, third] },
    { team: '東', icons: [second] },
  ]);
  assert.equal(groups[0].icons[0], first);
});

test('iconGroups puts missing and falsy teams in the existing custom group', () => {
  const missing = { id: 'missing' };
  const empty = { id: 'empty', team: '' };
  const explicit = { id: 'explicit', team: '追加' };
  const unset = { id: 'unset', team: null };
  const other = { id: 'other', team: '東' };

  assert.deepEqual(
    structuredClone(iconGroups([missing, other, empty, explicit, unset])),
    [
      { team: '追加', icons: [missing, empty, explicit, unset] },
      { team: '東', icons: [other] },
    ],
  );
});

test('iconGroups returns one group for a single icon', () => {
  const icon = { id: 'one', team: '元アイコン' };
  assert.deepEqual(structuredClone(iconGroups([icon])), [
    { team: '元アイコン', icons: [icon] },
  ]);
});

test('iconGroups returns no groups for an empty list', () => {
  assert.deepEqual(structuredClone(iconGroups([])), []);
});

test('iconGroups throws a TypeError for invalid choices or a null icon', () => {
  for (const choices of [undefined, null, {}, [null]]) {
    // TypeError comes from the VM realm, so compare its name.
    assert.throws(() => iconGroups(choices), { name: 'TypeError' });
  }
});
